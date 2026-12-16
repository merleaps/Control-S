import React, { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  Fingerprint,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  RefreshCw,
  ShieldCheck,
  User as UserIcon,
} from 'lucide-react';
import { ControlSLogo } from './ControlSLogo';

export interface LoginScreenProps {
  mode: 'auth' | 'verify_email' | 'biometric_lock';
  userEmail?: string | null;
  userDisplayName?: string | null;
  subtitle?: string;
  authError: string | null;
  biometricSupported: boolean;
  biometricLabel?: string;
  onClearError: () => void;
  onLoginWithEmail: (email: string, password: string) => Promise<boolean>;
  onRegisterWithEmail: (name: string, email: string, password: string) => Promise<boolean>;
  onLoginWithGoogle: () => Promise<boolean>;
  onSendPasswordReset: (email: string) => Promise<boolean>;
  onResendVerification: () => Promise<boolean>;
  onRefreshVerification: () => Promise<boolean>;
  onVerifyBiometric: () => Promise<{ ok: true } | { ok: false; error: string }>;
  onUnlockWithPassword: (email: string, password: string) => Promise<boolean>;
  onLogout: () => Promise<void>;
}

type AuthView = 'login' | 'register' | 'reset';

const GoogleMark: React.FC = () => (
  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"
    />
    <path
      fill="#FBBC05"
      d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
    />
  </svg>
);

export const LoginScreen: React.FC<LoginScreenProps> = ({
  mode,
  userEmail,
  userDisplayName,
  subtitle = 'Controle de Gastos',
  authError,
  biometricSupported,
  biometricLabel,
  onClearError,
  onLoginWithEmail,
  onRegisterWithEmail,
  onLoginWithGoogle,
  onSendPasswordReset,
  onResendVerification,
  onRefreshVerification,
  onVerifyBiometric,
  onUnlockWithPassword,
  onLogout,
}) => {
  const [authView, setAuthView] = useState<AuthView>('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState(userEmail ?? '');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Biometric lock fallback toggle
  const [showFallbackLogin, setShowFallbackLogin] = useState(false);
  const autoPromptedRef = useRef(false);

  useEffect(() => {
    if (userEmail) {
      setEmail(userEmail);
    }
  }, [userEmail]);

  useEffect(() => {
    if (mode !== 'biometric_lock') {
      autoPromptedRef.current = false;
      setShowFallbackLogin(false);
      return;
    }
    if (autoPromptedRef.current) return;
    autoPromptedRef.current = true;
    // Gently prompt hardware biometrics once when opening in locked state
    const timer = window.setTimeout(async () => {
      setBusy(true);
      setLocalError(null);
      try {
        const res = await onVerifyBiometric();
        if (!res.ok) {
          setLocalError(res.error);
        }
      } finally {
        setBusy(false);
      }
    }, 350);
    return () => window.clearTimeout(timer);
  }, [mode, onVerifyBiometric]);

  const displayedError = localError || authError;

  const switchAuthView = (next: AuthView) => {
    setAuthView(next);
    setLocalError(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
    onClearError();
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);
    onClearError();

    if (!email.trim() || !password) {
      setLocalError('Informe seu e-mail e sua senha para entrar.');
      return;
    }

    setBusy(true);
    try {
      const ok = await onLoginWithEmail(email, password);
      if (ok) {
        setPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);
    onClearError();

    if (!name.trim()) {
      setLocalError('Digite seu nome para personalizar sua conta.');
      return;
    }
    if (!email.trim()) {
      setLocalError('Digite um endereço de e-mail válido.');
      return;
    }
    if (password.length < 6) {
      setLocalError('A senha precisa ter pelo menos 6 caracteres.');
      return;
    }
    if (password !== confirmPassword) {
      setLocalError('As senhas digitadas não coincidem.');
      return;
    }

    setBusy(true);
    try {
      const ok = await onRegisterWithEmail(name, email, password);
      if (ok) {
        setPassword('');
        setConfirmPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    setSuccessMsg(null);
    onClearError();

    if (!email.trim()) {
      setLocalError('Informe o e-mail cadastrado para recuperar sua senha.');
      return;
    }

    setBusy(true);
    try {
      const ok = await onSendPasswordReset(email);
      if (ok) {
        setSuccessMsg(
          'Enviamos um link de redefinição de senha para o seu e-mail. Confira a caixa de entrada e o spam.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGoogleClick = async () => {
    setLocalError(null);
    setSuccessMsg(null);
    onClearError();
    setBusy(true);
    try {
      await onLoginWithGoogle();
    } finally {
      setBusy(false);
    }
  };

  const handleBiometricUnlock = async () => {
    setLocalError(null);
    setSuccessMsg(null);
    onClearError();
    setBusy(true);
    try {
      const res = await onVerifyBiometric();
      if (!res.ok) {
        setLocalError(res.error);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleFallbackPasswordUnlock = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);
    onClearError();
    const targetEmail = (userEmail || email).trim();
    if (!targetEmail || !password) {
      setLocalError('Digite sua senha para desbloquear.');
      return;
    }
    setBusy(true);
    try {
      const ok = await onUnlockWithPassword(targetEmail, password);
      if (ok) {
        setPassword('');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    setLocalError(null);
    setSuccessMsg(null);
    onClearError();
    setBusy(true);
    try {
      const ok = await onResendVerification();
      if (ok) {
        setSuccessMsg('Novo e-mail de confirmação enviado! Verifique sua caixa de entrada e spam.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handleCheckVerification = async () => {
    setLocalError(null);
    setSuccessMsg(null);
    onClearError();
    setBusy(true);
    try {
      await onRefreshVerification();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#142333] flex flex-col items-center justify-center p-4 sm:p-6 pt-safe pb-safe">
      <div className="w-full max-w-md space-y-5">
        {/* Brand Header */}
        <div className="flex flex-col items-center text-center">
          <ControlSLogo showSubtitle subtitle={subtitle} logoSize="default" />
        </div>

        {/* Main Card */}
        <div className="bg-white border border-[#DFE4EA] rounded-2xl shadow-sm p-5 sm:p-7 space-y-5">
          {/* MODE 1: BIOMETRIC LOCK SCREEN */}
          {mode === 'biometric_lock' && (
            <div className="space-y-5">
              <div className="flex flex-col items-center text-center space-y-2.5">
                <div className="w-14 h-14 rounded-2xl bg-[#1A3147] text-white flex items-center justify-center shadow-sm">
                  <Lock className="w-6 h-6" />
                </div>
                <div>
                  <h1 className="text-lg font-bold text-[#142333]">Acesso Protegido</h1>
                  <p className="text-xs text-[#526273] mt-0.5">
                    Confirme sua identidade para visualizar seus dados financeiros.
                  </p>
                </div>

                {/* Signed-in User Badge */}
                <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#F8FAFC] border border-[#DFE4EA] max-w-full">
                  <div className="w-6 h-6 rounded-full bg-[#1A3147] text-white text-[11px] font-bold flex items-center justify-center shrink-0">
                    {(userDisplayName || userEmail || 'U')[0].toUpperCase()}
                  </div>
                  <div className="text-left min-w-0">
                    {userDisplayName && (
                      <p className="text-xs font-bold text-[#142333] truncate leading-tight">
                        {userDisplayName}
                      </p>
                    )}
                    <p className="text-[11px] text-[#526273] truncate leading-tight">
                      {userEmail}
                    </p>
                  </div>
                </div>
              </div>

              {displayedError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{displayedError}</span>
                </div>
              )}

              <button
                type="button"
                disabled={busy}
                onClick={handleBiometricUnlock}
                className="w-full min-h-[52px] px-4 py-3 rounded-xl bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-sm font-bold flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
              >
                <Fingerprint className="w-5 h-5" />
                {busy
                  ? 'Aguardando biometria...'
                  : `Desbloquear com ${biometricLabel || 'Biometria'}`}
              </button>

              {!showFallbackLogin ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowFallbackLogin(true);
                    setLocalError(null);
                    onClearError();
                  }}
                  className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-[#DFE4EA] hover:bg-[#F8FAFC] text-xs font-semibold text-[#526273] hover:text-[#142333] flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5" />
                  Entrar com senha ou Google
                </button>
              ) : (
                <div className="pt-2 border-t border-[#EEF1F4] space-y-3">
                  <form onSubmit={handleFallbackPasswordUnlock} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#142333] mb-1">
                        Senha da conta
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="current-password"
                          placeholder="Digite sua senha"
                          className="w-full min-h-[44px] pl-3 pr-10 py-2 rounded-xl border border-[#DFE4EA] text-sm text-[#142333]"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword((v) => !v)}
                          aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#142333] cursor-pointer"
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                    <button
                      type="submit"
                      disabled={busy}
                      className="w-full min-h-[44px] px-4 rounded-xl bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-xs font-bold cursor-pointer"
                    >
                      {busy ? 'Verificando...' : 'Desbloquear com senha'}
                    </button>
                  </form>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleClick}
                    className="w-full min-h-[44px] px-4 rounded-xl border border-[#DFE4EA] hover:bg-[#F8FAFC] text-xs font-semibold text-[#142333] inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <GoogleMark />
                    Confirmar com Google
                  </button>
                </div>
              )}

              <div className="pt-2 border-t border-[#EEF1F4] text-center">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onLogout}
                  className="text-xs font-semibold text-[#526273] hover:text-red-600 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sair desta conta
                </button>
              </div>
            </div>
          )}

          {/* MODE 2: EMAIL VERIFICATION SCREEN */}
          {mode === 'verify_email' && (
            <div className="space-y-5 text-center">
              <div className="flex flex-col items-center space-y-2.5">
                <div className="w-14 h-14 rounded-2xl bg-amber-50 border border-amber-200 text-amber-700 flex items-center justify-center">
                  <MailCheck className="w-7 h-7" />
                </div>
                <h1 className="text-lg font-bold text-[#142333]">Confirme seu e-mail</h1>
                <p className="text-xs text-[#526273] leading-relaxed">
                  Para proteger seus dados financeiros, enviamos um link de confirmação para{' '}
                  <strong className="text-[#142333]">{userEmail}</strong>. Abra o e-mail, clique no
                  link e depois toque no botão abaixo.
                </p>
              </div>

              {displayedError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 text-left flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{displayedError}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 text-left flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              <div className="space-y-2.5">
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleCheckVerification}
                  className="w-full min-h-[48px] px-4 rounded-xl bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-sm font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw className={`w-4 h-4 ${busy ? 'animate-spin' : ''}`} />
                  {busy ? 'Verificando...' : 'Já confirmei meu e-mail'}
                </button>

                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerification}
                  className="w-full min-h-[44px] px-4 rounded-xl border border-[#DFE4EA] hover:bg-[#F8FAFC] text-xs font-semibold text-[#142333] inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Mail className="w-4 h-4 text-[#526273]" />
                  Reenviar e-mail de confirmação
                </button>
              </div>

              <div className="pt-2 border-t border-[#EEF1F4]">
                <button
                  type="button"
                  disabled={busy}
                  onClick={onLogout}
                  className="text-xs font-semibold text-[#526273] hover:text-[#142333] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Voltar e usar outra conta
                </button>
              </div>
            </div>
          )}

          {/* MODE 3: LOGIN / REGISTER / PASSWORD RESET */}
          {mode === 'auth' && (
            <div className="space-y-5">
              {/* Header & Mode Switch */}
              {authView !== 'reset' ? (
                <div className="space-y-3">
                  <div className="text-center">
                    <h1 className="text-lg font-bold text-[#142333]">
                      {authView === 'login' ? 'Acesse sua conta' : 'Crie sua conta segura'}
                    </h1>
                    <p className="text-xs text-[#526273] mt-0.5">
                      {authView === 'login'
                        ? 'Seus dados financeiros ficam protegidos e sincronizados na nuvem.'
                        : 'Cadastre-se com e-mail e senha para manter seus gastos privados.'}
                    </p>
                  </div>

                  <div className="grid grid-cols-2 p-1 rounded-xl bg-[#EEF1F4]">
                    <button
                      type="button"
                      onClick={() => switchAuthView('login')}
                      className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        authView === 'login'
                          ? 'bg-white text-[#142333] shadow-sm'
                          : 'text-[#526273] hover:text-[#142333]'
                      }`}
                    >
                      Entrar
                    </button>
                    <button
                      type="button"
                      onClick={() => switchAuthView('register')}
                      className={`min-h-[40px] rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        authView === 'register'
                          ? 'bg-white text-[#142333] shadow-sm'
                          : 'text-[#526273] hover:text-[#142333]'
                      }`}
                    >
                      Criar conta
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => switchAuthView('login')}
                    className="text-xs font-semibold text-[#526273] hover:text-[#142333] inline-flex items-center gap-1 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    Voltar ao login
                  </button>
                  <h1 className="text-lg font-bold text-[#142333]">Recuperar senha</h1>
                  <p className="text-xs text-[#526273]">
                    Informe seu e-mail cadastrado para receber um link seguro de redefinição.
                  </p>
                </div>
              )}

              {displayedError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{displayedError}</span>
                </div>
              )}

              {successMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-700 flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{successMsg}</span>
                </div>
              )}

              {/* LOGIN FORM */}
              {authView === 'login' && (
                <form onSubmit={handleLoginSubmit} className="space-y-3.5">
                  <div>
                    <label htmlFor="login-email" className="block text-xs font-semibold text-[#142333] mb-1">
                      E-mail
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="voce@email.com"
                        className="w-full min-h-[46px] pl-9 pr-3 py-2 rounded-xl border border-[#DFE4EA] text-sm text-[#142333]"
                      />
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label htmlFor="login-password" className="text-xs font-semibold text-[#142333]">
                        Senha
                      </label>
                      <button
                        type="button"
                        onClick={() => switchAuthView('reset')}
                        className="text-[11px] font-semibold text-[#1A3147] hover:underline cursor-pointer"
                      >
                        Esqueci minha senha
                      </button>
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="login-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        autoComplete="current-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Sua senha"
                        className="w-full min-h-[46px] pl-9 pr-10 py-2 rounded-xl border border-[#DFE4EA] text-sm text-[#142333]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#142333] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    {busy ? 'Entrando...' : 'Entrar'}
                  </button>
                </form>
              )}

              {/* REGISTER FORM */}
              {authView === 'register' && (
                <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                  <div>
                    <label htmlFor="reg-name" className="block text-xs font-semibold text-[#142333] mb-1">
                      Seu nome
                    </label>
                    <div className="relative">
                      <UserIcon className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-name"
                        type="text"
                        required
                        autoComplete="name"
                        maxLength={60}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex.: Edilson Silva"
                        className="w-full min-h-[46px] pl-9 pr-3 py-2 rounded-xl border border-[#DFE4EA] text-sm text-[#142333]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-email" className="block text-xs font-semibold text-[#142333] mb-1">
                      E-mail
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="voce@email.com"
                        className="w-full min-h-[46px] pl-9 pr-3 py-2 rounded-xl border border-[#DFE4EA] text-sm text-[#142333]"
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-password" className="block text-xs font-semibold text-[#142333] mb-1">
                      Senha (mínimo 6 caracteres)
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-password"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Crie uma senha forte"
                        className="w-full min-h-[46px] pl-9 pr-10 py-2 rounded-xl border border-[#DFE4EA] text-sm text-[#142333]"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#64748B] hover:text-[#142333] cursor-pointer"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label htmlFor="reg-confirm" className="block text-xs font-semibold text-[#142333] mb-1">
                      Confirmar senha
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reg-confirm"
                        type={showPassword ? 'text' : 'password'}
                        required
                        minLength={6}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Repita sua senha"
                        className="w-full min-h-[46px] pl-9 pr-3 py-2 rounded-xl border border-[#DFE4EA] text-sm text-[#142333]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    {busy ? 'Criando conta...' : 'Criar conta segura'}
                  </button>
                </form>
              )}

              {/* PASSWORD RESET FORM */}
              {authView === 'reset' && (
                <form onSubmit={handleResetSubmit} className="space-y-3.5">
                  <div>
                    <label htmlFor="reset-email" className="block text-xs font-semibold text-[#142333] mb-1">
                      E-mail cadastrado
                    </label>
                    <div className="relative">
                      <Mail className="w-4 h-4 text-[#64748B] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="reset-email"
                        type="email"
                        required
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        placeholder="voce@email.com"
                        className="w-full min-h-[46px] pl-9 pr-3 py-2 rounded-xl border border-[#DFE4EA] text-sm text-[#142333]"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={busy}
                    className="w-full min-h-[48px] px-4 rounded-xl bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 text-white text-sm font-bold transition-colors cursor-pointer"
                  >
                    {busy ? 'Enviando...' : 'Enviar link de recuperação'}
                  </button>
                </form>
              )}

              {/* GOOGLE AUTH OPTION */}
              {authView !== 'reset' && (
                <>
                  <div className="flex items-center gap-3">
                    <span className="h-px flex-1 bg-[#DFE4EA]" />
                    <span className="text-[11px] font-semibold text-[#64748B] uppercase tracking-wider">
                      ou
                    </span>
                    <span className="h-px flex-1 bg-[#DFE4EA]" />
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={handleGoogleClick}
                    className="w-full min-h-[46px] px-4 rounded-xl border border-[#DFE4EA] bg-white hover:bg-[#F8FAFC] disabled:opacity-60 text-sm font-semibold text-[#142333] inline-flex items-center justify-center gap-2.5 transition-colors cursor-pointer"
                  >
                    <GoogleMark />
                    Continuar com Google
                  </button>
                </>
              )}

              {/* Biometric Hardware Availability Hint */}
              {biometricSupported && (
                <div className="p-3 rounded-xl bg-[#F8FAFC] border border-[#DFE4EA] flex items-start gap-2.5">
                  <Fingerprint className="w-4 h-4 text-[#1A3147] shrink-0 mt-0.5" />
                  <p className="text-[11px] text-[#526273] leading-relaxed">
                    <strong className="text-[#142333]">Biometria disponível neste aparelho:</strong>{' '}
                    após entrar, você pode ativar o desbloqueio por digital ou Face ID para proteger
                    seus dados em cada acesso.
                  </p>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Security Assurance Footer */}
        <p className="text-[11px] text-[#64748B] flex items-center justify-center gap-1.5 text-center">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
          Acesso criptografado e privado por conta
        </p>
      </div>
    </div>
  );
};
