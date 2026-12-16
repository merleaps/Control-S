import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck2,
  ChevronLeft,
  ChevronRight,
  Cloud,
  Coffee,
  Fingerprint,
  Globe,
  Landmark,
  LayoutDashboard,
  Lock,
  LogOut,
  Moon,
  ShoppingBag,
  SlidersHorizontal,
  Sun,
  Wallet,
} from 'lucide-react';
import { ExpenseTab } from './types/expenses';
import { getTabLabel } from './types/adminConfig';
import { formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from './lib/format';
import { auth } from './lib/firebase';
import {
  disableBiometricForUser,
  getBiometricStatusForUser,
  isBiometricSupported,
  registerBiometricForUser,
  verifyBiometricForUser,
} from './lib/biometricAuth';
import { useExpenseStore } from './lib/expenseStore';
import { useAdminConfig } from './lib/adminStore';
import { ErrorBoundary } from './components/ErrorBoundary';
import { ControlSLogo } from './components/ControlSLogo';
import { LoginScreen } from './components/LoginScreen';
import { DashboardTab } from './components/DashboardTab';
import { GanhosTab } from './components/GanhosTab';
import { DiaADiaTab } from './components/DiaADiaTab';
import { ContasDoMesTab } from './components/ContasDoMesTab';
import { DespesaTab } from './components/DespesaTab';
import { InternetTab } from './components/InternetTab';
import { ImprevistosTab } from './components/ImprevistosTab';
import { AdminTab } from './components/AdminTab';
import { ImportarNubankModal } from './components/ImportarNubankModal';
import { PWAInstallButton } from './components/PWAInstallButton';
import { OfflineIndicator } from './components/OfflineIndicator';

interface TabConfig {
  id: Exclude<ExpenseTab, 'admin'>;
  label: string;
  shortLabel: string;
  subtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}

const CORE_TABS: TabConfig[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    shortLabel: 'Painel',
    subtitle: 'Visão completa de todos os gastos com comparações semanal e mensal',
    icon: LayoutDashboard,
  },
  {
    id: 'ganhos',
    label: 'Ganhos',
    shortLabel: 'Ganhos',
    subtitle: 'Cadastre salário bruto e descontos, acompanhe o valor líquido e veja quanto sobrou após os gastos',
    icon: Wallet,
  },
  {
    id: 'dia_a_dia',
    label: 'Dia a Dia',
    shortLabel: 'Dia',
    subtitle: 'Café, doce, passagem de ônibus e rotina registrados por voz ou digitados',
    icon: Coffee,
  },
  {
    id: 'contas_mes',
    label: 'Contas do Mês',
    shortLabel: 'Contas',
    subtitle: 'Cadastro de todas as contas mensais classificadas por cor de prioridade',
    icon: CalendarCheck2,
  },
  {
    id: 'despesa',
    label: 'Despesa',
    shortLabel: 'Despesa',
    subtitle: 'Cadastro prévio, classificação por cor, gráfico distinto, total e registro por voz',
    icon: ShoppingBag,
  },
  {
    id: 'internet',
    label: 'Internet',
    shortLabel: 'Internet',
    subtitle: 'Cadastro prévio de lojas (Shopee, Mercado Livre, etc.) e valores de cada item',
    icon: Globe,
  },
  {
    id: 'imprevistos',
    label: 'Imprevistos',
    shortLabel: 'Imprev.',
    subtitle: 'Registro rápido de gastos repentinos fora do planejamento',
    icon: AlertTriangle,
  },
];

function ExpenseTrackerShell() {
  const [activeTab, setActiveTab] = useState<ExpenseTab>('dashboard');
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [nubankModalOpen, setNubankModalOpen] = useState(false);
  const [biometricSupported, setBiometricSupported] = useState(false);
  const [biometricVersion, setBiometricVersion] = useState(0);
  const [unlockedUid, setUnlockedUid] = useState<string | null>(null);
  const [sidebarBioMsg, setSidebarBioMsg] = useState<string | null>(null);

  const store = useExpenseStore();
  const verifiedUser = store.user && store.isEmailVerified ? store.user : null;
  const admin = useAdminConfig(verifiedUser);
  const isDark = admin.config.themeMode === 'dark';

  useEffect(() => {
    let active = true;
    isBiometricSupported().then((ok) => {
      if (active) setBiometricSupported(ok);
    });
    return () => {
      active = false;
    };
  }, []);

  const biometricRecord = useMemo(() => {
    void biometricVersion;
    return store.user ? getBiometricStatusForUser(store.user.uid) : null;
  }, [store.user, biometricVersion]);

  const handleLoginWithEmail = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      const ok = await store.loginWithEmail(email, password);
      if (ok && auth.currentUser) {
        setUnlockedUid(auth.currentUser.uid);
      }
      return ok;
    },
    [store]
  );

  const handleRegisterWithEmail = useCallback(
    async (name: string, email: string, password: string): Promise<boolean> => {
      const ok = await store.registerWithEmail(name, email, password);
      if (ok && auth.currentUser) {
        setUnlockedUid(auth.currentUser.uid);
      }
      return ok;
    },
    [store]
  );

  const handleLoginWithGoogle = useCallback(async (): Promise<boolean> => {
    const ok = await store.loginWithGoogle();
    if (ok && auth.currentUser) {
      setUnlockedUid(auth.currentUser.uid);
    }
    return ok;
  }, [store]);

  const handleRefreshVerification = useCallback(async (): Promise<boolean> => {
    const ok = await store.refreshEmailVerification();
    if (ok && auth.currentUser) {
      setUnlockedUid(auth.currentUser.uid);
    }
    return ok;
  }, [store]);

  const handleVerifyBiometric = useCallback(async () => {
    if (!store.user) {
      return { ok: false as const, error: 'Sessão não encontrada. Faça login novamente.' };
    }
    const res = await verifyBiometricForUser(store.user.uid);
    if (res.ok) {
      setUnlockedUid(store.user.uid);
    } else {
      setBiometricVersion((v) => v + 1);
    }
    return res;
  }, [store.user]);

  const handleEnableBiometric = useCallback(async () => {
    if (!store.user) {
      return { ok: false as const, error: 'Entre na sua conta para ativar a biometria.' };
    }
    const res = await registerBiometricForUser({
      uid: store.user.uid,
      email: store.user.email || '',
      displayName: store.user.displayName,
    });
    if (res.ok) {
      setUnlockedUid(store.user.uid);
      setBiometricVersion((v) => v + 1);
    }
    return res;
  }, [store.user]);

  const handleDisableBiometric = useCallback(() => {
    if (!store.user) return;
    disableBiometricForUser(store.user.uid);
    setBiometricVersion((v) => v + 1);
  }, [store.user]);

  const handleLockNow = useCallback(() => {
    setUnlockedUid(null);
  }, []);

  const handleLogout = useCallback(async () => {
    setUnlockedUid(null);
    setSidebarBioMsg(null);
    await store.logout();
  }, [store]);

  const handleSidebarEnableBiometric = async () => {
    setSidebarBioMsg(null);
    const res = await handleEnableBiometric();
    if (res.ok) {
      setSidebarBioMsg('Biometria ativada neste aparelho!');
      window.setTimeout(() => setSidebarBioMsg(null), 4000);
    } else {
      setSidebarBioMsg(res.error);
    }
  };

  const toggleThemeMode = () => {
    admin.updateConfig((prev) => ({
      ...prev,
      themeMode: prev.themeMode === 'dark' ? 'light' : 'dark',
    }));
  };

  // Security Gate 1: Wait for Firebase Auth initialization
  if (!store.authReady) {
    return (
      <div className="min-h-screen bg-[#F7F8FA] text-[#142333] flex flex-col items-center justify-center p-6 gap-4">
        <ControlSLogo showSubtitle subtitle={admin.config.subtitle} />
        <p className="text-xs font-semibold text-[#526273]">Verificando acesso seguro...</p>
      </div>
    );
  }

  // Security Gate 2: Require Sign-in, Email Verification, or Biometric Unlock
  if (!store.user) {
    return (
      <LoginScreen
        mode="auth"
        subtitle={admin.config.subtitle}
        authError={store.authError}
        biometricSupported={biometricSupported}
        onClearError={store.clearAuthError}
        onLoginWithEmail={handleLoginWithEmail}
        onRegisterWithEmail={handleRegisterWithEmail}
        onLoginWithGoogle={handleLoginWithGoogle}
        onSendPasswordReset={store.sendPasswordReset}
        onResendVerification={store.resendVerificationEmail}
        onRefreshVerification={handleRefreshVerification}
        onVerifyBiometric={handleVerifyBiometric}
        onUnlockWithPassword={handleLoginWithEmail}
        onLogout={handleLogout}
      />
    );
  }

  if (!store.isEmailVerified) {
    return (
      <LoginScreen
        mode="verify_email"
        userEmail={store.user.email}
        userDisplayName={store.user.displayName}
        subtitle={admin.config.subtitle}
        authError={store.authError}
        biometricSupported={biometricSupported}
        onClearError={store.clearAuthError}
        onLoginWithEmail={handleLoginWithEmail}
        onRegisterWithEmail={handleRegisterWithEmail}
        onLoginWithGoogle={handleLoginWithGoogle}
        onSendPasswordReset={store.sendPasswordReset}
        onResendVerification={store.resendVerificationEmail}
        onRefreshVerification={handleRefreshVerification}
        onVerifyBiometric={handleVerifyBiometric}
        onUnlockWithPassword={handleLoginWithEmail}
        onLogout={handleLogout}
      />
    );
  }

  if (biometricRecord && unlockedUid !== store.user.uid) {
    return (
      <LoginScreen
        mode="biometric_lock"
        userEmail={store.user.email}
        userDisplayName={store.user.displayName}
        subtitle={admin.config.subtitle}
        authError={store.authError}
        biometricSupported={biometricSupported}
        biometricLabel={biometricRecord.label}
        onClearError={store.clearAuthError}
        onLoginWithEmail={handleLoginWithEmail}
        onRegisterWithEmail={handleRegisterWithEmail}
        onLoginWithGoogle={handleLoginWithGoogle}
        onSendPasswordReset={store.sendPasswordReset}
        onResendVerification={store.resendVerificationEmail}
        onRefreshVerification={handleRefreshVerification}
        onVerifyBiometric={handleVerifyBiometric}
        onUnlockWithPassword={handleLoginWithEmail}
        onLogout={handleLogout}
      />
    );
  }

  const activeCoreConfig = CORE_TABS.find((t) => t.id === activeTab);
  const currentTitle =
    activeTab === 'admin' ? 'Admin — Personalização' : getTabLabel(admin.config, activeTab);
  const currentShortLabel =
    activeTab === 'admin'
      ? 'Admin'
      : activeCoreConfig
        ? getTabLabel(admin.config, activeCoreConfig.id)
        : 'Painel';
  const currentSubtitle =
    activeTab === 'admin'
      ? 'Edite cores, ative o tema Dark, renomeie abas e configure a segurança biométrica'
      : activeCoreConfig?.subtitle ?? '';

  return (
    <div className="min-h-screen bg-[#F7F8FA] text-[#142333] flex flex-col lg:flex-row">
      {/* Desktop Left Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:shrink-0 bg-white border-r border-[#DFE4EA] lg:sticky lg:top-0 lg:h-screen">
        <div className="p-5 border-b border-[#DFE4EA]">
          <button
            type="button"
            onClick={() => setActiveTab('dashboard')}
            className="text-left w-full cursor-pointer"
            aria-label="Ir para o Dashboard Control-S"
          >
            <ControlSLogo
              showSubtitle
              subtitle={admin.config.subtitle}
              logoSize={admin.config.logoSize}
            />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto" aria-label="Navegação principal">
          {CORE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const tabLabel = getTabLabel(admin.config, tab.id);
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#1A3147] text-white'
                    : 'text-[#526273] hover:bg-[#EEF1F4] hover:text-[#142333]'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{tabLabel}</span>
              </button>
            );
          })}

          <div className="pt-3 mt-3 border-t border-[#EEF1F4] space-y-1">
            <button
              type="button"
              onClick={() => setNubankModalOpen(true)}
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-bold flex items-center gap-2.5 transition-colors cursor-pointer mb-1.5"
            >
              <Landmark className="w-4 h-4 shrink-0" />
              <span className="truncate">Importar Banco</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('admin')}
              className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-3 transition-colors cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-[#1A3147] text-white'
                  : 'text-[#526273] hover:bg-[#EEF1F4] hover:text-[#142333]'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4 shrink-0" />
              <span className="truncate">Admin</span>
            </button>

            <button
              type="button"
              onClick={toggleThemeMode}
              className="w-full min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center justify-between gap-2 text-[#526273] hover:bg-[#EEF1F4] hover:text-[#142333] transition-colors cursor-pointer"
              title={isDark ? 'Mudar para tema Claro' : 'Mudar para tema Dark'}
            >
              <span className="inline-flex items-center gap-2.5">
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
                {isDark ? 'Tema Dark ativo' : 'Tema Claro ativo'}
              </span>
              <span className="text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#EEF1F4] text-[#526273]">
                {isDark ? 'Claro' : 'Dark'}
              </span>
            </button>

            <div className="pt-2">
              <PWAInstallButton variant="sidebar" />
            </div>
          </div>
        </nav>

        {/* Account, Security & Cloud Sync Footer */}
        <div className="p-4 border-t border-[#DFE4EA] space-y-2.5">
          <div className="space-y-2">
            <div className="flex items-center gap-2.5">
              {store.user.photoURL ? (
                <img
                  src={store.user.photoURL}
                  alt={store.user.displayName || 'Usuário'}
                  className="w-8 h-8 rounded-full border border-[#DFE4EA] shrink-0"
                  referrerPolicy="no-referrer"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-[#EEF1F4] text-[#1A3147] flex items-center justify-center text-xs font-bold shrink-0">
                  {(store.user.displayName || store.user.email || 'U')[0].toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold text-[#142333] truncate">
                  {store.user.displayName || store.user.email || 'Minha Conta'}
                </p>
                <p className="text-[11px] text-emerald-700 flex items-center gap-1">
                  <Cloud className="w-3 h-3" /> Protegido na nuvem
                </p>
              </div>
            </div>

            {biometricRecord ? (
              <button
                type="button"
                onClick={handleLockNow}
                className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#EEF1F4] hover:bg-[#DFE4EA] text-xs font-semibold text-[#142333] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                Bloquear aplicativo
              </button>
            ) : (
              biometricSupported && (
                <button
                  type="button"
                  onClick={handleSidebarEnableBiometric}
                  className="w-full min-h-[38px] px-3 py-1.5 rounded-lg bg-[#EEF1F4] hover:bg-[#DFE4EA] text-xs font-semibold text-[#142333] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Fingerprint className="w-3.5 h-3.5" />
                  Ativar biometria
                </button>
              )
            )}

            {sidebarBioMsg && (
              <p className="text-[11px] text-[#526273] leading-snug">{sidebarBioMsg}</p>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="w-full min-h-[38px] px-3 py-1.5 rounded-lg border border-[#DFE4EA] text-xs font-semibold text-[#526273] hover:text-[#142333] hover:bg-[#F8FAFC] inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sair da conta
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Sticky on Mobile & Desktop, Safe Area Aware for Standalone PWA) */}
        <header className="sticky top-0 z-20 bg-white/95 backdrop-blur border-b border-[#DFE4EA] pt-safe">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 min-w-0">
              <button
                type="button"
                onClick={() => setActiveTab('dashboard')}
                className="lg:hidden shrink-0 cursor-pointer"
                aria-label="Ir para o Dashboard Control-S"
              >
                <ControlSLogo compact />
              </button>
              <div className="hidden lg:block min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-[#142333] truncate leading-tight">
                  {currentTitle}
                </h2>
                <p className="text-xs text-[#526273] truncate">{currentSubtitle}</p>
              </div>
              <span className="lg:hidden text-xs font-semibold text-[#526273] border-l border-[#DFE4EA] pl-2 truncate">
                {currentShortLabel}
              </span>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Month Switcher (hidden on Admin tab for cleaner focus) */}
              {activeTab !== 'admin' && (
                <div className="inline-flex items-center rounded-lg border border-[#DFE4EA] bg-[#F8FAFC]">
                  <button
                    type="button"
                    onClick={() => setSelectedMonth((m) => shiftMonthKey(m, -1))}
                    aria-label="Mês anterior"
                    className="p-2 text-[#526273] hover:text-[#142333] cursor-pointer"
                  >
                    <ChevronLeft className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMonth(getCurrentMonthKey())}
                    title="Voltar para o mês atual"
                    className="px-1.5 sm:px-3 text-xs sm:text-sm font-semibold text-[#142333] whitespace-nowrap cursor-pointer"
                  >
                    {formatMonthLabel(selectedMonth)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedMonth((m) => shiftMonthKey(m, 1))}
                    aria-label="Próximo mês"
                    className="p-2 text-[#526273] hover:text-[#142333] cursor-pointer"
                  >
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Mobile Quick Install PWA + Theme Toggle + Admin Button */}
              <PWAInstallButton variant="header" />

              <button
                type="button"
                onClick={toggleThemeMode}
                title={isDark ? 'Ativar tema Claro' : 'Ativar tema Dark'}
                aria-label={isDark ? 'Ativar tema Claro' : 'Ativar tema Dark'}
                className="lg:hidden min-h-[38px] min-w-[38px] px-2 rounded-lg border border-[#DFE4EA] bg-white text-[#142333] inline-flex items-center justify-center cursor-pointer"
              >
                {isDark ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4" />}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab(activeTab === 'admin' ? 'dashboard' : 'admin')}
                title="Abrir aba Admin"
                aria-label="Abrir aba Admin"
                className={`lg:hidden min-h-[38px] px-2.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  activeTab === 'admin'
                    ? 'bg-[#1A3147] text-white'
                    : 'border border-[#DFE4EA] bg-white text-[#142333]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Admin</span>
              </button>

              {/* Mobile Security Lock & Logout Actions */}
              <div className="lg:hidden flex items-center gap-1.5">
                {biometricRecord && (
                  <button
                    type="button"
                    onClick={handleLockNow}
                    title="Bloquear aplicativo com biometria"
                    aria-label="Bloquear aplicativo"
                    className="min-h-[38px] min-w-[38px] px-2 rounded-lg border border-[#DFE4EA] bg-white text-[#142333] inline-flex items-center justify-center cursor-pointer"
                  >
                    <Lock className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sair da conta"
                  aria-label="Sair da conta"
                  className="min-h-[38px] px-2.5 rounded-lg border border-[#DFE4EA] bg-white text-xs font-semibold text-[#142333] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 text-[#526273]" />
                  <span className="hidden sm:inline">Sair</span>
                </button>
              </div>
            </div>
          </div>
        </header>

        {/* Active Tab Workspace */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-5 pb-24 lg:pb-10">
          {activeTab === 'dashboard' && (
            <DashboardTab
              selectedMonth={selectedMonth}
              data={store.data}
              isLocalMode={!store.user}
              isDark={isDark}
              tabLabels={admin.config.tabLabels}
              totalRecordCount={store.totalRecordCount}
              onNavigateTab={setActiveTab}
              onLoadSampleData={store.loadSampleData}
              onResetAllRecords={store.resetAllRecords}
              onOpenNubankImport={() => setNubankModalOpen(true)}
            />
          )}

          {activeTab === 'ganhos' && (
            <GanhosTab
              selectedMonth={selectedMonth}
              data={store.data}
              tabLabels={admin.config.tabLabels}
              onSaveIncome={store.saveMonthlyIncome}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'dia_a_dia' && (
            <DiaADiaTab
              selectedMonth={selectedMonth}
              expenses={store.data.dailyExpenses}
              quickOptions={admin.config.dailyQuickOptions}
              showQuickShortcuts={admin.config.showQuickShortcuts}
              onAdd={store.addDailyExpense}
              onDelete={store.deleteDailyExpense}
            />
          )}

          {activeTab === 'contas_mes' && (
            <ContasDoMesTab
              selectedMonth={selectedMonth}
              bills={store.data.monthlyBills}
              isDark={isDark}
              onAdd={store.addMonthlyBill}
              onTogglePaid={store.toggleMonthlyBillPaid}
              onDelete={store.deleteMonthlyBill}
            />
          )}

          {activeTab === 'despesa' && (
            <DespesaTab
              selectedMonth={selectedMonth}
              catalog={store.data.despesaCatalog}
              entries={store.data.despesaEntries}
              categories={admin.config.despesaCategories}
              isDark={isDark}
              onAddCatalogItem={store.addDespesaCatalogItem}
              onDeleteCatalogItem={store.deleteDespesaCatalogItem}
              onAddEntry={store.addDespesaEntry}
              onDeleteEntry={store.deleteDespesaEntry}
            />
          )}

          {activeTab === 'internet' && (
            <InternetTab
              selectedMonth={selectedMonth}
              companies={store.data.internetCompanies}
              purchases={store.data.internetPurchases}
              quickStores={admin.config.internetQuickStores}
              showQuickShortcuts={admin.config.showQuickShortcuts}
              onAddCompany={store.addInternetCompany}
              onDeleteCompany={store.deleteInternetCompany}
              onAddPurchase={store.addInternetPurchase}
              onDeletePurchase={store.deleteInternetPurchase}
            />
          )}

          {activeTab === 'imprevistos' && (
            <ImprevistosTab
              selectedMonth={selectedMonth}
              expenses={store.data.unplannedExpenses}
              onAdd={store.addUnplannedExpense}
              onDelete={store.deleteUnplannedExpense}
            />
          )}

          {activeTab === 'admin' && (
            <AdminTab
              config={admin.config}
              isCloudSynced={Boolean(store.user)}
              totalRecordCount={store.totalRecordCount}
              userEmail={store.user.email}
              biometricSupported={biometricSupported}
              biometricEnabled={Boolean(biometricRecord)}
              biometricLabel={biometricRecord?.label}
              onEnableBiometric={handleEnableBiometric}
              onDisableBiometric={handleDisableBiometric}
              onLockNow={handleLockNow}
              onUpdateConfig={admin.updateConfig}
              onResetConfig={admin.resetConfig}
              onResetAllRecords={store.resetAllRecords}
            />
          )}
        </main>
      </div>

      {/* Mobile Bottom Tab Bar (7 Core Tabs, Touch-Friendly, Safe Area Aware) */}
      <nav
        aria-label="Abas principais"
        className="lg:hidden fixed bottom-0 inset-x-0 z-30 bg-white border-t border-[#DFE4EA] pb-safe"
      >
        <div className="grid grid-cols-7">
          {CORE_TABS.map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            const customLabel = admin.config.tabLabels[tab.id];
            const mobileLabel =
              customLabel && customLabel !== tab.label ? customLabel : tab.shortLabel;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[56px] px-1 py-1.5 flex flex-col items-center justify-center gap-0.5 transition-colors cursor-pointer ${
                  active ? 'text-[#1A3147]' : 'text-[#64748B]'
                }`}
              >
                <span
                  className={`p-1 rounded-lg ${
                    active ? 'bg-[#1A3147] text-white' : ''
                  }`}
                >
                  <Icon className="w-4 h-4" />
                </span>
                <span className="text-[10px] font-semibold leading-none truncate max-w-full">
                  {mobileLabel}
                </span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Nubank Statement / Bill / Screenshot Importer Modal */}
      <ImportarNubankModal
        open={nubankModalOpen}
        onClose={() => setNubankModalOpen(false)}
        data={store.data}
        tabLabels={admin.config.tabLabels}
        despesaCategories={admin.config.despesaCategories}
        onAddDailyExpense={store.addDailyExpense}
        onAddMonthlyBill={store.addMonthlyBill}
        onAddDespesaEntry={store.addDespesaEntry}
        onAddInternetCompany={store.addInternetCompany}
        onAddInternetPurchase={store.addInternetPurchase}
        onAddUnplannedExpense={store.addUnplannedExpense}
      />

      {/* Non-intrusive offline indicator for PWA mode */}
      <OfflineIndicator />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ExpenseTrackerShell />
    </ErrorBoundary>
  );
}
