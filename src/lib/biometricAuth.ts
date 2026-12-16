// Hardware-backed WebAuthn Platform Biometric Lock (Fingerprint / Face ID / Windows Hello).
// Stores ONLY non-secret credential metadata (credentialId) per user ID — never passwords or session tokens.

const BIOMETRIC_STORAGE_KEY = 'control_s_biometric_v1';

interface StoredBiometricRecord {
  credentialId: string; // Base64URL encoded WebAuthn rawId
  enabled: boolean;
  label: string;
  registeredAt: number;
}

type BiometricMap = Record<string, StoredBiometricRecord>;

function toBase64Url(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function fromBase64Url(base64url: string): Uint8Array<ArrayBuffer> {
  const padded = base64url.replace(/-/g, '+').replace(/_/g, '/');
  const padLen = (4 - (padded.length % 4)) % 4;
  const binary = atob(padded + '='.repeat(padLen));
  const buffer = new ArrayBuffer(binary.length);
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function loadBiometricMap(): BiometricMap {
  try {
    const raw = localStorage.getItem(BIOMETRIC_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return {};
    return parsed as BiometricMap;
  } catch {
    return {};
  }
}

function saveBiometricMap(map: BiometricMap): void {
  try {
    localStorage.setItem(BIOMETRIC_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
}

export async function isBiometricSupported(): Promise<boolean> {
  if (typeof window === 'undefined') return false;
  if (!window.isSecureContext) return false;
  if (typeof window.PublicKeyCredential === 'undefined') return false;
  if (typeof navigator === 'undefined' || !navigator.credentials) return false;
  try {
    return await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
  } catch {
    return false;
  }
}

export function getBiometricStatusForUser(uid: string): StoredBiometricRecord | null {
  if (!uid) return null;
  const map = loadBiometricMap();
  const rec = map[uid];
  if (!rec || !rec.enabled || !rec.credentialId) return null;
  return rec;
}

export function disableBiometricForUser(uid: string): void {
  if (!uid) return;
  const map = loadBiometricMap();
  delete map[uid];
  saveBiometricMap(map);
}

export async function registerBiometricForUser(params: {
  uid: string;
  email: string;
  displayName?: string | null;
}): Promise<{ ok: true } | { ok: false; error: string }> {
  const supported = await isBiometricSupported();
  if (!supported) {
    return {
      ok: false,
      error: 'Este aparelho ou navegador não possui biometria (digital/Face ID) disponível.',
    };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const userIdBytes = new TextEncoder().encode(params.uid.slice(0, 64));
    const rpId = window.location.hostname;

    const credential = (await navigator.credentials.create({
      publicKey: {
        challenge,
        rp: {
          name: 'Control-S — Controle de Gastos',
          id: rpId,
        },
        user: {
          id: userIdBytes,
          name: params.email || params.uid,
          displayName: params.displayName || params.email || 'Usuário Control-S',
        },
        pubKeyCredParams: [
          { type: 'public-key', alg: -7 }, // ES256
          { type: 'public-key', alg: -257 }, // RS256
        ],
        authenticatorSelection: {
          authenticatorAttachment: 'platform',
          userVerification: 'required',
          residentKey: 'preferred',
        },
        timeout: 60000,
        attestation: 'none',
      },
    })) as PublicKeyCredential | null;

    if (!credential || !credential.rawId) {
      return { ok: false, error: 'Cadastro da biometria cancelado.' };
    }

    const map = loadBiometricMap();
    map[params.uid] = {
      credentialId: toBase64Url(credential.rawId),
      enabled: true,
      label: /iphone|ipad|mac/i.test(navigator.userAgent)
        ? 'Face ID / Touch ID'
        : 'Biometria do aparelho',
      registeredAt: Date.now(),
    };
    saveBiometricMap(map);
    return { ok: true };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'NotAllowedError') {
      return {
        ok: false,
        error: 'Verificação biométrica cancelada ou não autorizada neste aparelho.',
      };
    }
    if (name === 'SecurityError') {
      return {
        ok: false,
        error:
          'A biometria exige abrir o Control-S diretamente pelo navegador ou app instalado (fora de janelas embutidas).',
      };
    }
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : 'Não foi possível ativar a biometria neste dispositivo.',
    };
  }
}

export async function verifyBiometricForUser(
  uid: string
): Promise<{ ok: true } | { ok: false; error: string }> {
  const rec = getBiometricStatusForUser(uid);
  if (!rec) {
    return { ok: false, error: 'Biometria não configurada para esta conta neste aparelho.' };
  }

  const supported = await isBiometricSupported();
  if (!supported) {
    return {
      ok: false,
      error: 'Biometria indisponível neste aparelho. Use sua senha ou conta Google.',
    };
  }

  try {
    const challenge = crypto.getRandomValues(new Uint8Array(32));
    const credentialIdBytes = fromBase64Url(rec.credentialId);

    const assertion = (await navigator.credentials.get({
      publicKey: {
        challenge,
        rpId: window.location.hostname,
        allowCredentials: [
          {
            id: credentialIdBytes,
            type: 'public-key',
            transports: ['internal'],
          },
        ],
        userVerification: 'required',
        timeout: 60000,
      },
    })) as PublicKeyCredential | null;

    if (!assertion) {
      return { ok: false, error: 'Verificação biométrica não concluída.' };
    }
    return { ok: true };
  } catch (err) {
    const name = err instanceof DOMException ? err.name : '';
    if (name === 'NotAllowedError') {
      return {
        ok: false,
        error: 'Biometria cancelada. Tente novamente ou desbloqueie com sua senha.',
      };
    }
    if (name === 'InvalidStateError' || name === 'NotFoundError') {
      disableBiometricForUser(uid);
      return {
        ok: false,
        error: 'A biometria salva expirou neste aparelho. Entre com sua senha para reativar.',
      };
    }
    return {
      ok: false,
      error: 'Não foi possível validar sua biometria. Use sua senha para entrar.',
    };
  }
}
