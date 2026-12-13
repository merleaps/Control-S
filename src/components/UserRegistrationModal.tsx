import { CheckCircle2, LogOut, ShieldCheck, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { signInWithGoogle } from '../lib/firebase';
import {
  loadPrivateContact,
  loadUserProfile,
  savePrivateContact,
  saveUserProfile,
} from '../lib/firestoreService';
import type { TradePreference } from '../types/feira';

interface UserRegistrationModalProps {
  open: boolean;
  onClose: () => void;
  user: User | null;
  onSignOut: () => void;
  onSaved: (city: string, state: string) => void;
}

function formatCepInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function formatPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) {
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  }
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export function UserRegistrationModal({
  open,
  onClose,
  user,
  onSignOut,
  onSaved,
}: UserRegistrationModalProps) {
  const [fullName, setFullName] = useState('');
  const [cep, setCep] = useState('');
  const [phone, setPhone] = useState('');
  const [interest, setInterest] = useState('');
  const [tradePreference, setTradePreference] = useState<TradePreference>('trocas');

  const [city, setCity] = useState('São Paulo');
  const [state, setState] = useState('SP');
  const [bio, setBio] = useState('');
  const [preferredNeighborhood, setPreferredNeighborhood] = useState('');
  const [profileExists, setProfileExists] = useState(false);
  const [contactExists, setContactExists] = useState(false);

  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setSavedSuccess(false);

    if (!user) {
      setProfileExists(false);
      setContactExists(false);
      return;
    }

    let active = true;
    setLoading(true);
    const loadData = async () => {
      try {
        const [prof, priv] = await Promise.all([
          loadUserProfile(user.uid),
          loadPrivateContact(user.uid),
        ]);
        if (!active) return;

        if (prof) {
          setProfileExists(true);
          setFullName(prof.displayName || user.displayName || '');
          setCity(prof.city || 'São Paulo');
          setState(prof.state || 'SP');
          setBio(prof.bio || '');
          setInterest(prof.interest || '');
          setTradePreference(prof.tradePreference || 'trocas');
        } else {
          setProfileExists(false);
          setFullName(user.displayName || '');
        }

        if (priv) {
          setContactExists(true);
          setPhone(priv.whatsapp || '');
          setCep(priv.cep || '');
          setPreferredNeighborhood(priv.preferredNeighborhood || '');
        } else {
          setContactExists(false);
        }
      } catch (err) {
        console.error('Erro ao carregar dados do cadastro:', err);
      } finally {
        if (active) setLoading(false);
      }
    };

    void loadData();
    return () => {
      active = false;
    };
  }, [open, user]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanName = fullName.trim();
    const cleanCepDigits = cep.replace(/\D/g, '');
    const cleanPhoneDigits = phone.replace(/\D/g, '');
    const cleanInterest = interest.trim();

    if (cleanName.length < 2 || cleanName.length > 80) {
      setError('Informe seu nome completo (2 a 80 caracteres).');
      return;
    }
    if (cleanCepDigits.length !== 8) {
      setError('Informe um CEP válido com 8 dígitos (ex.: 01310-100).');
      return;
    }
    if (cleanPhoneDigits.length < 10) {
      setError('Informe um contato de celular válido com DDD.');
      return;
    }
    if (cleanInterest.length < 2 || cleanInterest.length > 240) {
      setError('Informe seus interesses de troca (2 a 240 caracteres).');
      return;
    }

    setSubmitting(true);
    try {
      let activeUser = user;
      let existingProf = profileExists;
      let existingPriv = contactExists;

      if (!activeUser) {
        const cred = await signInWithGoogle();
        activeUser = cred.user;
        const [profCheck, privCheck] = await Promise.all([
          loadUserProfile(activeUser.uid),
          loadPrivateContact(activeUser.uid),
        ]);
        existingProf = Boolean(profCheck);
        existingPriv = Boolean(privCheck);
      }

      await Promise.all([
        saveUserProfile(
          activeUser.uid,
          {
            displayName: cleanName,
            city: city || 'São Paulo',
            state: state || 'SP',
            bio,
            interest: cleanInterest,
            tradePreference,
          },
          existingProf
        ),
        savePrivateContact(
          activeUser.uid,
          {
            email: activeUser.email || 'contato@feiradorolo.local',
            whatsapp: formatPhoneInput(cleanPhoneDigits),
            cep: formatCepInput(cleanCepDigits),
            preferredNeighborhood,
          },
          existingPriv
        ),
      ]);

      setProfileExists(true);
      setContactExists(true);
      setSavedSuccess(true);
      onSaved(city || 'São Paulo', state || 'SP');
    } catch (err) {
      if (err instanceof Error && err.message.includes('popup-closed-by-user')) {
        setError('Login cancelado. Entre com sua conta Google para concluir o cadastro.');
      } else {
        setError(err instanceof Error ? err.message : 'Não foi possível salvar seu cadastro.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142333]/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="user-registration-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#DFE4EA] rounded-t-2xl sm:rounded-xl max-w-lg w-full max-h-[92dvh] overflow-y-auto sm:my-auto pb-safe">
        {/* Header */}
        <div className="sticky top-0 z-10 bg-white border-b border-[#DFE4EA] px-4 sm:px-6 py-3.5 sm:py-4 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2
              id="user-registration-title"
              className="font-display text-lg sm:text-xl font-bold text-[#142333]"
            >
              {user ? 'Cadastro do Usuário' : 'Cadastrar na Feira do Rolo'}
            </h2>
            <p className="text-xs text-[#526273] mt-0.5">
              Preencha seus dados para participar das trocas com segurança.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#526273] hover:text-[#142333] hover:bg-[#EEF1F4] rounded-lg transition-colors cursor-pointer shrink-0 -mr-1.5"
            aria-label="Fechar cadastro"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div className="p-8 text-center text-sm text-[#526273]">
            Carregando seus dados cadastrais...
          </div>
        ) : savedSuccess ? (
          <div className="p-6 sm:p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-[#EEF1F4] text-[#1E6B4B] flex items-center justify-center mx-auto">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="font-display text-xl font-bold text-[#142333]">
              Cadastro salvo com sucesso
            </h3>
            <p className="text-sm text-[#526273] leading-relaxed">
              Seus dados foram salvos com segurança. CEP e celular ficam protegidos apenas na sua
              conta.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="w-full sm:w-auto min-h-[44px] px-6 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
            >
              Concluir
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 space-y-4">
            {/* Nome Completo */}
            <div>
              <label
                htmlFor="reg-fullname"
                className="block text-xs font-semibold text-[#142333] mb-1.5"
              >
                Nome Completo:
              </label>
              <input
                id="reg-fullname"
                type="text"
                required
                minLength={2}
                maxLength={80}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Digite seu nome completo"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
              />
            </div>

            {/* CEP & Contato Cel. */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label
                  htmlFor="reg-cep"
                  className="block text-xs font-semibold text-[#142333] mb-1.5"
                >
                  CEP:
                </label>
                <input
                  id="reg-cep"
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={9}
                  value={cep}
                  onChange={(e) => setCep(formatCepInput(e.target.value))}
                  placeholder="00000-000"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] tabular-nums focus:border-[#1A3147] focus:outline-none"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-phone"
                  className="block text-xs font-semibold text-[#142333] mb-1.5"
                >
                  Contato Cel.:
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  inputMode="tel"
                  required
                  maxLength={15}
                  value={phone}
                  onChange={(e) => setPhone(formatPhoneInput(e.target.value))}
                  placeholder="(11) 99999-9999"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] tabular-nums focus:border-[#1A3147] focus:outline-none"
                />
              </div>
            </div>

            {/* Interesse */}
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label
                  htmlFor="reg-interest"
                  className="text-xs font-semibold text-[#142333]"
                >
                  Interesse:
                </label>
                <span className="text-xs text-[#526273] tabular-nums">
                  {interest.length}/240
                </span>
              </div>
              <textarea
                id="reg-interest"
                rows={3}
                required
                minLength={2}
                maxLength={240}
                value={interest}
                onChange={(e) => setInterest(e.target.value)}
                placeholder="Ex.: Ferramentas elétricas, bicicletas, instrumentos musicais, câmeras..."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none resize-none"
              />
            </div>

            {/* Opções: Trocas - Trocas + Dinheiro */}
            <div>
              <span className="block text-xs font-semibold text-[#142333] mb-2">
                Opções:
              </span>
              <div className="grid grid-cols-2 gap-3" role="radiogroup" aria-label="Opções de negociação">
                <button
                  type="button"
                  role="radio"
                  aria-checked={tradePreference === 'trocas'}
                  onClick={() => setTradePreference('trocas')}
                  className={`px-4 py-3 text-sm font-semibold rounded-lg border transition-colors text-center cursor-pointer ${
                    tradePreference === 'trocas'
                      ? 'bg-[#1A3147] text-white border-[#1A3147]'
                      : 'bg-white text-[#142333] border-[#DFE4EA] hover:border-[#1A3147]'
                  }`}
                >
                  Trocas
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={tradePreference === 'trocas_dinheiro'}
                  onClick={() => setTradePreference('trocas_dinheiro')}
                  className={`px-4 py-3 text-sm font-semibold rounded-lg border transition-colors text-center cursor-pointer ${
                    tradePreference === 'trocas_dinheiro'
                      ? 'bg-[#C25B3A] text-white border-[#C25B3A]'
                      : 'bg-white text-[#142333] border-[#DFE4EA] hover:border-[#C25B3A]'
                  }`}
                >
                  Trocas + Dinheiro
                </button>
              </div>
            </div>

            <div className="flex items-start gap-2 pt-1 text-xs text-[#526273]">
              <ShieldCheck className="w-4 h-4 text-[#1A3147] shrink-0 mt-0.5" />
              <span>
                Seu CEP e número de celular são armazenados de forma privada e visíveis somente
                para você.
              </span>
            </div>

            {error && (
              <p role="alert" className="text-xs font-medium text-[#C25B3A]">
                {error}
              </p>
            )}

            <div className="pt-4 border-t border-[#DFE4EA] flex flex-col-reverse sm:flex-row sm:items-center sm:justify-between gap-2.5 sm:gap-3">
              {user ? (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onSignOut();
                  }}
                  className="inline-flex items-center justify-center gap-1.5 min-h-[44px] text-xs font-medium text-[#526273] hover:text-[#C25B3A] cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair da conta
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] text-sm font-medium text-[#526273] hover:text-[#142333] cursor-pointer"
                >
                  Cancelar
                </button>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="w-full sm:w-auto min-h-[48px] px-5 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {submitting
                  ? 'Salvando...'
                  : user
                    ? 'Salvar cadastro'
                    : 'Entrar com Google e cadastrar'}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
