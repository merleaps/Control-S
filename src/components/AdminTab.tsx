import React, { useState } from 'react';
import {
  Check,
  Fingerprint,
  Globe,
  Lock,
  Moon,
  Palette,
  Plus,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Tag,
  Trash2,
  Type as TypeIcon,
} from 'lucide-react';
import {
  AdminAppConfig,
  CustomDespesaCategory,
  DEFAULT_ADMIN_CONFIG,
  LogoSize,
  TabLabelsConfig,
} from '../types/adminConfig';

interface AdminTabProps {
  config: AdminAppConfig;
  isCloudSynced: boolean;
  totalRecordCount: number;
  userEmail?: string | null;
  biometricSupported: boolean;
  biometricEnabled: boolean;
  biometricLabel?: string;
  onEnableBiometric: () => Promise<{ ok: true } | { ok: false; error: string }>;
  onDisableBiometric: () => void;
  onLockNow: () => void;
  onUpdateConfig: (updater: (prev: AdminAppConfig) => AdminAppConfig) => void;
  onResetConfig: () => void;
  onResetAllRecords: () => Promise<void>;
}

interface ThemePreset {
  name: string;
  description: string;
  patch: Partial<AdminAppConfig>;
  swatches: [string, string, string];
}

const THEME_PRESETS: ThemePreset[] = [
  {
    name: 'Control-S Clássico',
    description: 'Claro com azul-marinho e dourado',
    swatches: ['#1A3147', '#D49B1A', '#F7F8FA'],
    patch: {
      themeMode: 'light',
      primaryColor: '#1A3147',
      accentColor: '#D49B1A',
      lightCanvasColor: '#F7F8FA',
      lightSurfaceColor: '#FFFFFF',
    },
  },
  {
    name: 'Dark Executivo',
    description: 'Tema Dark noturno azul profundo',
    swatches: ['#0B111B', '#1D4ED8', '#D49B1A'],
    patch: {
      themeMode: 'dark',
      primaryColor: '#1E3A5F',
      accentColor: '#D49B1A',
      darkCanvasColor: '#0B111B',
      darkSurfaceColor: '#131C2B',
    },
  },
  {
    name: 'Dark Esmeralda',
    description: 'Tema Dark focado em finanças',
    swatches: ['#0A1311', '#059669', '#10B981'],
    patch: {
      themeMode: 'dark',
      primaryColor: '#065F46',
      accentColor: '#10B981',
      darkCanvasColor: '#091210',
      darkSurfaceColor: '#111E1B',
    },
  },
  {
    name: 'Dark Grafite & Ouro',
    description: 'Preto fosco com destaque dourado',
    swatches: ['#0E0E11', '#B45309', '#F59E0B'],
    patch: {
      themeMode: 'dark',
      primaryColor: '#27272A',
      accentColor: '#F59E0B',
      darkCanvasColor: '#0C0C0F',
      darkSurfaceColor: '#16161B',
    },
  },
  {
    name: 'Verde Militar Claro',
    description: 'Claro com verde militar elegante',
    swatches: ['#3F4D20', '#C08A10', '#F5F6F1'],
    patch: {
      themeMode: 'light',
      primaryColor: '#3F4D20',
      accentColor: '#C08A10',
      lightCanvasColor: '#F5F6F1',
      lightSurfaceColor: '#FFFFFF',
    },
  },
  {
    name: 'Roxo Moderno',
    description: 'Visual fintech contemporâneo',
    swatches: ['#4C1D95', '#8B5CF6', '#F8F7FC'],
    patch: {
      themeMode: 'light',
      primaryColor: '#4C1D95',
      accentColor: '#8B5CF6',
      lightCanvasColor: '#F8F7FC',
      lightSurfaceColor: '#FFFFFF',
    },
  },
];

function slugifyCode(label: string): string {
  const base = label
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 24);
  return base.length >= 2 ? base : `cat_${Date.now().toString(36).slice(-4)}`;
}

export const AdminTab: React.FC<AdminTabProps> = ({
  config,
  isCloudSynced,
  totalRecordCount,
  userEmail,
  biometricSupported,
  biometricEnabled,
  biometricLabel,
  onEnableBiometric,
  onDisableBiometric,
  onLockNow,
  onUpdateConfig,
  onResetConfig,
  onResetAllRecords,
}) => {
  // New custom Despesa category state
  const [newCatLabel, setNewCatLabel] = useState('');
  const [newCatColorName, setNewCatColorName] = useState('');
  const [newCatHex, setNewCatHex] = useState('#9333EA');
  const [catError, setCatError] = useState<string | null>(null);

  // New Dia a Dia quick shortcut state
  const [newDailyOption, setNewDailyOption] = useState('');

  // New Internet quick store state
  const [newStoreName, setNewStoreName] = useState('');
  const [newStoreSite, setNewStoreSite] = useState('');

  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmWipeRecords, setConfirmWipeRecords] = useState(false);
  const [wipingRecords, setWipingRecords] = useState(false);
  const [wipedSuccess, setWipedSuccess] = useState(false);
  const [bioBusy, setBioBusy] = useState(false);
  const [bioMessage, setBioMessage] = useState<{ type: 'ok' | 'error'; text: string } | null>(null);

  const isDark = config.themeMode === 'dark';

  const handleToggleBiometric = async () => {
    setBioMessage(null);
    if (biometricEnabled) {
      onDisableBiometric();
      setBioMessage({
        type: 'ok',
        text: 'Desbloqueio por biometria desativado neste aparelho.',
      });
      return;
    }
    setBioBusy(true);
    try {
      const res = await onEnableBiometric();
      if (res.ok) {
        setBioMessage({
          type: 'ok',
          text: 'Biometria ativada! Nas próximas aberturas do Control-S, será solicitada sua digital ou Face ID.',
        });
      } else {
        setBioMessage({ type: 'error', text: res.error });
      }
    } finally {
      setBioBusy(false);
    }
  };

  const handleConfirmWipeRecords = async () => {
    setWipingRecords(true);
    try {
      await onResetAllRecords();
      setConfirmWipeRecords(false);
      setWipedSuccess(true);
      window.setTimeout(() => setWipedSuccess(false), 4000);
    } finally {
      setWipingRecords(false);
    }
  };

  const handleAddDespesaCategory = (e: React.FormEvent) => {
    e.preventDefault();
    setCatError(null);
    const label = newCatLabel.trim();
    if (!label) {
      setCatError('Digite o nome da nova categoria (ex.: Pet, Farmácia, Bebidas).');
      return;
    }
    if (config.despesaCategories.length >= 12) {
      setCatError('Limite máximo de 12 categorias atingido.');
      return;
    }
    let code = slugifyCode(label);
    if (config.despesaCategories.some((c) => c.code === code)) {
      code = `${code}_${config.despesaCategories.length + 1}`.slice(0, 32);
    }

    const nextCat: CustomDespesaCategory = {
      code,
      label: label.slice(0, 40),
      colorName: (newCatColorName.trim() || 'Personalizada').slice(0, 32),
      description: `Categoria personalizada: ${label}`,
      hex: newCatHex.toUpperCase(),
    };

    onUpdateConfig((prev) => ({
      ...prev,
      despesaCategories: [...prev.despesaCategories, nextCat],
    }));

    setNewCatLabel('');
    setNewCatColorName('');
  };

  const handleUpdateCategoryColor = (code: string, hex: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      despesaCategories: prev.despesaCategories.map((c) =>
        c.code === code ? { ...c, hex: hex.toUpperCase() } : c
      ),
    }));
  };

  const handleRemoveCategory = (code: string) => {
    if (config.despesaCategories.length <= 1) return;
    onUpdateConfig((prev) => ({
      ...prev,
      despesaCategories: prev.despesaCategories.filter((c) => c.code !== code),
    }));
  };

  const handleAddDailyOption = (e: React.FormEvent) => {
    e.preventDefault();
    const val = newDailyOption.trim();
    if (!val || config.dailyQuickOptions.length >= 16) return;
    if (config.dailyQuickOptions.some((o) => o.toLowerCase() === val.toLowerCase())) return;
    onUpdateConfig((prev) => ({
      ...prev,
      dailyQuickOptions: [...prev.dailyQuickOptions, val.slice(0, 40)],
    }));
    setNewDailyOption('');
  };

  const handleRemoveDailyOption = (option: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      dailyQuickOptions: prev.dailyQuickOptions.filter((o) => o !== option),
    }));
  };

  const handleAddInternetStore = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newStoreName.trim();
    if (!name || config.internetQuickStores.length >= 16) return;
    if (config.internetQuickStores.some((s) => s.name.toLowerCase() === name.toLowerCase())) return;
    onUpdateConfig((prev) => ({
      ...prev,
      internetQuickStores: [
        ...prev.internetQuickStores,
        { name: name.slice(0, 40), website: newStoreSite.trim().slice(0, 80) },
      ],
    }));
    setNewStoreName('');
    setNewStoreSite('');
  };

  const handleRemoveInternetStore = (name: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      internetQuickStores: prev.internetQuickStores.filter((s) => s.name !== name),
    }));
  };

  const handleTabLabelChange = (key: keyof TabLabelsConfig, value: string) => {
    onUpdateConfig((prev) => ({
      ...prev,
      tabLabels: {
        ...prev.tabLabels,
        [key]: value.slice(0, 28),
      },
    }));
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Theme Switch + Status */}
      <div className="bg-[#1A3147] text-white rounded-xl p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5" />
            <h2 className="text-lg font-bold">Painel Admin — Personalizar Interface</h2>
          </div>
          <p className="text-xs text-white/80">
            Altere tema Claro/Dark, cores da interface, nomes das abas e adicione novas categorias e atalhos em tempo real.
            {isCloudSynced ? ' Alterações salvas na sua conta Google.' : ' Alterações salvas automaticamente neste aparelho.'}
          </p>
        </div>

        {/* Instant Dark / Light Toggle */}
        <div className="inline-flex rounded-xl bg-white/10 border border-white/20 p-1 shrink-0 self-start sm:self-center">
          <button
            type="button"
            onClick={() => onUpdateConfig((prev) => ({ ...prev, themeMode: 'light' }))}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              !isDark ? 'bg-white text-[#142333]' : 'text-white/80 hover:text-white'
            }`}
          >
            <Sun className="w-4 h-4" />
            Claro
          </button>
          <button
            type="button"
            onClick={() => onUpdateConfig((prev) => ({ ...prev, themeMode: 'dark' }))}
            className={`min-h-[40px] px-3.5 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
              isDark ? 'bg-white text-[#142333]' : 'text-white/80 hover:text-white'
            }`}
          >
            <Moon className="w-4 h-4" />
            Dark
          </button>
        </div>
      </div>

      {/* Section 0: Security & Biometric Unlock */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
            <div>
              <h3 className="text-sm font-bold text-[#142333]">Segurança e Biometria</h3>
              <p className="text-xs text-[#526273] mt-0.5">
                {userEmail
                  ? `Conta protegida: ${userEmail}. `
                  : ''}
                {biometricSupported
                  ? 'Este aparelho possui leitor biométrico compatível (digital, Face ID ou Windows Hello).'
                  : 'Este navegador ou dispositivo não informou um leitor biométrico disponível.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {biometricEnabled && (
              <button
                type="button"
                onClick={onLockNow}
                className="min-h-[42px] px-3.5 rounded-lg border border-[#DFE4EA] hover:bg-[#F8FAFC] text-xs font-semibold text-[#142333] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Lock className="w-3.5 h-3.5" />
                Bloquear agora
              </button>
            )}
            <button
              type="button"
              disabled={!biometricSupported || bioBusy}
              onClick={handleToggleBiometric}
              className={`min-h-[42px] px-4 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed ${
                biometricEnabled
                  ? 'border border-red-200 bg-red-50 text-red-700 hover:bg-red-100'
                  : 'bg-[#1A3147] hover:bg-[#122334] text-white'
              }`}
            >
              <Fingerprint className="w-4 h-4" />
              {bioBusy
                ? 'Validando biometria...'
                : biometricEnabled
                  ? `Desativar ${biometricLabel || 'Biometria'}`
                  : 'Ativar Biometria'}
            </button>
          </div>
        </div>

        {bioMessage && (
          <p
            className={`text-xs font-medium px-3 py-2 rounded-lg border ${
              bioMessage.type === 'ok'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                : 'bg-red-50 border-red-200 text-red-700'
            }`}
          >
            {bioMessage.text}
          </p>
        )}
      </div>

      {/* Section 1: Ready-to-Use Theme Presets */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Sparkles className="w-4 h-4 text-[#1A3147]" />
          <div>
            <h3 className="text-sm font-bold text-[#142333]">Temas Prontos (1 Clique)</h3>
            <p className="text-xs text-[#526273]">
              Escolha um tema pronto ou personalize cada cor individualmente abaixo.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {THEME_PRESETS.map((preset) => {
            const isActive =
              config.themeMode === preset.patch.themeMode &&
              config.primaryColor.toUpperCase() === preset.patch.primaryColor?.toUpperCase();
            return (
              <button
                key={preset.name}
                type="button"
                onClick={() =>
                  onUpdateConfig((prev) => ({
                    ...prev,
                    ...preset.patch,
                  }))
                }
                className={`p-3.5 rounded-xl border-2 text-left transition-all cursor-pointer flex items-center justify-between gap-3 ${
                  isActive
                    ? 'border-[#1A3147] bg-[#F8FAFC]'
                    : 'border-[#DFE4EA] hover:border-[#94A3B8]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#142333] flex items-center gap-1.5">
                    {preset.name}
                    {isActive && <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />}
                  </p>
                  <p className="text-[11px] text-[#526273] mt-0.5 truncate">{preset.description}</p>
                </div>
                <div className="flex items-center -space-x-1 shrink-0">
                  {preset.swatches.map((hex, i) => (
                    <span
                      key={`${preset.name}_${i}`}
                      className="w-5 h-5 rounded-full border border-white/80 shadow-sm"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: Custom Color Pickers + Brand/Logo Settings */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#1A3147]" />
            <div>
              <h3 className="text-sm font-bold text-[#142333]">Cores Personalizadas da Interface</h3>
              <p className="text-xs text-[#526273]">
                Ajuste a cor principal, cor de destaque e cores de fundo para o modo {isDark ? 'Dark' : 'Claro'}.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#142333]">Cor Principal</p>
                <p className="text-[11px] font-mono text-[#526273]">{config.primaryColor}</p>
              </div>
              <input
                type="color"
                value={config.primaryColor}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({ ...prev, primaryColor: e.target.value.toUpperCase() }))
                }
                className="w-10 h-10 rounded-lg border border-[#DFE4EA] cursor-pointer p-0.5"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#142333]">Cor de Destaque</p>
                <p className="text-[11px] font-mono text-[#526273]">{config.accentColor}</p>
              </div>
              <input
                type="color"
                value={config.accentColor}
                onChange={(e) =>
                  onUpdateConfig((prev) => ({ ...prev, accentColor: e.target.value.toUpperCase() }))
                }
                className="w-10 h-10 rounded-lg border border-[#DFE4EA] cursor-pointer p-0.5"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#142333]">
                  Fundo da Tela ({isDark ? 'Dark' : 'Claro'})
                </p>
                <p className="text-[11px] font-mono text-[#526273]">
                  {isDark ? config.darkCanvasColor : config.lightCanvasColor}
                </p>
              </div>
              <input
                type="color"
                value={isDark ? config.darkCanvasColor : config.lightCanvasColor}
                onChange={(e) =>
                  onUpdateConfig((prev) =>
                    isDark
                      ? { ...prev, darkCanvasColor: e.target.value.toUpperCase() }
                      : { ...prev, lightCanvasColor: e.target.value.toUpperCase() }
                  )
                }
                className="w-10 h-10 rounded-lg border border-[#DFE4EA] cursor-pointer p-0.5"
              />
            </label>

            <label className="flex items-center justify-between gap-3 p-3 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] cursor-pointer">
              <div>
                <p className="text-xs font-bold text-[#142333]">
                  Fundo dos Cartões ({isDark ? 'Dark' : 'Claro'})
                </p>
                <p className="text-[11px] font-mono text-[#526273]">
                  {isDark ? config.darkSurfaceColor : config.lightSurfaceColor}
                </p>
              </div>
              <input
                type="color"
                value={isDark ? config.darkSurfaceColor : config.lightSurfaceColor}
                onChange={(e) =>
                  onUpdateConfig((prev) =>
                    isDark
                      ? { ...prev, darkSurfaceColor: e.target.value.toUpperCase() }
                      : { ...prev, lightSurfaceColor: e.target.value.toUpperCase() }
                  )
                }
                className="w-10 h-10 rounded-lg border border-[#DFE4EA] cursor-pointer p-0.5"
              />
            </label>
          </div>
        </div>

        {/* Brand & General Display */}
        <div className="lg:col-span-5 bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <TypeIcon className="w-4 h-4 text-[#1A3147]" />
            <div>
              <h3 className="text-sm font-bold text-[#142333]">Marca e Exibição</h3>
              <p className="text-xs text-[#526273]">
                Ajuste o subtítulo do logo, tamanho e atalhos rápidos.
              </p>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#142333] mb-1">
              Subtítulo abaixo do logo
            </label>
            <input
              type="text"
              value={config.subtitle}
              onChange={(e) =>
                onUpdateConfig((prev) => ({ ...prev, subtitle: e.target.value.slice(0, 48) }))
              }
              placeholder="Controle de Gastos"
              maxLength={48}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
          </div>

          <div>
            <span className="block text-xs font-semibold text-[#142333] mb-1.5">
              Tamanho do Logo (Menu Lateral)
            </span>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'compact', label: 'Compacto' },
                  { id: 'default', label: 'Padrão' },
                  { id: 'large', label: 'Grande' },
                ] as Array<{ id: LogoSize; label: string }>
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => onUpdateConfig((prev) => ({ ...prev, logoSize: opt.id }))}
                  className={`min-h-[40px] rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                    config.logoSize === opt.id
                      ? 'bg-[#1A3147] text-white border-[#1A3147]'
                      : 'border-[#DFE4EA] text-[#526273] hover:text-[#142333]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3 pt-1 cursor-pointer">
            <span className="text-xs font-semibold text-[#142333]">
              Exibir atalhos rápidos nas abas
            </span>
            <input
              type="checkbox"
              checked={config.showQuickShortcuts}
              onChange={(e) =>
                onUpdateConfig((prev) => ({ ...prev, showQuickShortcuts: e.target.checked }))
              }
              className="w-5 h-5 accent-[#1A3147] cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Section 3: Rename Interface Tabs */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
        <div>
          <h3 className="text-sm font-bold text-[#142333]">Nomes das Abas</h3>
          <p className="text-xs text-[#526273]">
            Personalize o rótulo de cada aba exibido no menu e no cabeçalho.
          </p>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {(
            [
              { key: 'dashboard', label: 'Aba 1 (Dashboard)' },
              { key: 'ganhos', label: 'Aba 2 (Ganhos)' },
              { key: 'dia_a_dia', label: 'Aba 3 (Dia a Dia)' },
              { key: 'contas_mes', label: 'Aba 4 (Contas do Mês)' },
              { key: 'despesa', label: 'Aba 5 (Despesa)' },
              { key: 'internet', label: 'Aba 6 (Internet)' },
              { key: 'imprevistos', label: 'Aba 7 (Imprevistos)' },
            ] as Array<{ key: keyof TabLabelsConfig; label: string }>
          ).map((item) => (
            <div key={item.key}>
              <label className="block text-[11px] font-semibold text-[#526273] mb-1">
                {item.label}
              </label>
              <input
                type="text"
                value={config.tabLabels[item.key]}
                onChange={(e) => handleTabLabelChange(item.key, e.target.value)}
                maxLength={28}
                className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
              />
            </div>
          ))}
        </div>
      </div>

      {/* Section 4: Add Custom Options to "Despesa" Categories */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Tag className="w-4 h-4 text-[#1A3147]" />
          <div>
            <h3 className="text-sm font-bold text-[#142333]">
              Opções de Categorias da Aba “{config.tabLabels.despesa}” ({config.despesaCategories.length}/12)
            </h3>
            <p className="text-xs text-[#526273]">
              Adicione novas opções de categoria com cor própria (aparecem no cadastro, gráfico, painel total e voz).
            </p>
          </div>
        </div>

        <form onSubmit={handleAddDespesaCategory} className="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div className="sm:col-span-4">
            <label className="block text-xs font-semibold text-[#142333] mb-1">
              Nome da nova opção
            </label>
            <input
              type="text"
              value={newCatLabel}
              onChange={(e) => setNewCatLabel(e.target.value)}
              placeholder="Ex.: Pet, Bebidas, Farmácia..."
              maxLength={40}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
          </div>
          <div className="sm:col-span-3">
            <label className="block text-xs font-semibold text-[#142333] mb-1">
              Nome da cor
            </label>
            <input
              type="text"
              value={newCatColorName}
              onChange={(e) => setNewCatColorName(e.target.value)}
              placeholder="Ex.: Roxo, Rosa, Laranja..."
              maxLength={32}
              className="w-full min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-[#142333] mb-1">Cor</label>
            <input
              type="color"
              value={newCatHex}
              onChange={(e) => setNewCatHex(e.target.value)}
              className="w-full h-[42px] rounded-lg border border-[#DFE4EA] p-1 cursor-pointer"
            />
          </div>
          <div className="sm:col-span-3 flex items-end">
            <button
              type="submit"
              className="w-full min-h-[42px] px-4 py-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Adicionar categoria
            </button>
          </div>
          {catError && <p className="sm:col-span-12 text-xs text-red-600 font-medium">{catError}</p>}
        </form>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
          {config.despesaCategories.map((cat) => (
            <div
              key={cat.code}
              className="flex items-center justify-between gap-2 p-2.5 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC]"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <input
                  type="color"
                  value={cat.hex}
                  onChange={(e) => handleUpdateCategoryColor(cat.code, e.target.value)}
                  aria-label={`Alterar cor de ${cat.label}`}
                  className="w-7 h-7 rounded border border-[#DFE4EA] p-0.5 cursor-pointer shrink-0"
                />
                <div className="min-w-0">
                  <p className="text-xs font-bold text-[#142333] truncate">{cat.label}</p>
                  <p className="text-[11px] text-[#526273] truncate">{cat.colorName}</p>
                </div>
              </div>
              {config.despesaCategories.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleRemoveCategory(cat.code)}
                  aria-label={`Remover categoria ${cat.label}`}
                  className="p-1.5 rounded text-[#64748B] hover:text-red-600 hover:bg-red-50 cursor-pointer shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Section 5: Add Custom Quick Options for Dia a Dia & Internet */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Dia a Dia Quick Shortcuts */}
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div>
            <h3 className="text-sm font-bold text-[#142333]">
              Atalhos Rápidos — {config.tabLabels.dia_a_dia}
            </h3>
            <p className="text-xs text-[#526273]">
              Botões rápidos exibidos para lançar gastos frequentes com um toque.
            </p>
          </div>

          <form onSubmit={handleAddDailyOption} className="flex gap-2">
            <input
              type="text"
              value={newDailyOption}
              onChange={(e) => setNewDailyOption(e.target.value)}
              placeholder="Ex.: Uber, Padaria, Fruta..."
              maxLength={40}
              className="flex-1 min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
            <button
              type="submit"
              className="min-h-[42px] px-4 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold inline-flex items-center gap-1 cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              Adicionar
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {config.dailyQuickOptions.map((opt) => (
              <span
                key={opt}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] text-xs font-semibold text-[#142333]"
              >
                {opt}
                <button
                  type="button"
                  onClick={() => handleRemoveDailyOption(opt)}
                  aria-label={`Remover ${opt}`}
                  className="text-[#64748B] hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>

        {/* Internet Quick Store Presets */}
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 sm:p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#1A3147]" />
            <div>
              <h3 className="text-sm font-bold text-[#142333]">
                Lojas Rápidas — {config.tabLabels.internet}
              </h3>
              <p className="text-xs text-[#526273]">
                Adicione novas opções de lojas pré-configuradas para cadastro em 1 toque.
              </p>
            </div>
          </div>

          <form onSubmit={handleAddInternetStore} className="grid grid-cols-12 gap-2">
            <input
              type="text"
              value={newStoreName}
              onChange={(e) => setNewStoreName(e.target.value)}
              placeholder="Nome (ex.: Kabum)"
              maxLength={40}
              className="col-span-5 min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
            <input
              type="text"
              value={newStoreSite}
              onChange={(e) => setNewStoreSite(e.target.value)}
              placeholder="Site (opcional)"
              maxLength={80}
              className="col-span-4 min-h-[42px] px-3 py-2 rounded-lg border border-[#DFE4EA] text-sm text-[#142333]"
            />
            <button
              type="submit"
              className="col-span-3 min-h-[42px] px-2 rounded-lg bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Add
            </button>
          </form>

          <div className="flex flex-wrap gap-2">
            {config.internetQuickStores.map((store) => (
              <span
                key={store.name}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#DFE4EA] bg-[#F8FAFC] text-xs font-semibold text-[#142333]"
              >
                {store.name}
                <button
                  type="button"
                  onClick={() => handleRemoveInternetStore(store.name)}
                  aria-label={`Remover loja ${store.name}`}
                  className="text-[#64748B] hover:text-red-600 cursor-pointer"
                >
                  <Trash2 className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* Reset All Saved Financial Records (Danger Zone) */}
      <div className="bg-red-50 border border-red-200 rounded-xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-sm font-bold text-red-700 flex items-center gap-1.5">
            <Trash2 className="w-4 h-4 shrink-0" />
            Zerar todos os registros salvos
          </p>
          <p className="text-xs text-[#526273] mt-0.5">
            Apaga permanentemente todos os lançamentos de Ganhos, Dia a Dia, Contas do Mês, Despesa, Internet e Imprevistos (
            <strong className="font-mono text-[#142333]">{totalRecordCount}</strong>{' '}
            {totalRecordCount === 1 ? 'registro salvo' : 'registros salvos'}
            {isCloudSynced ? ' na sua conta Google' : ' neste aparelho'}). Suas cores e tema são mantidos.
          </p>
          {wipedSuccess && (
            <p className="text-xs font-semibold text-emerald-700 mt-1.5 flex items-center gap-1">
              <Check className="w-3.5 h-3.5" />
              Todos os registros foram zerados com sucesso!
            </p>
          )}
        </div>

        {!confirmWipeRecords ? (
          <button
            type="button"
            disabled={totalRecordCount === 0 || wipingRecords}
            onClick={() => setConfirmWipeRecords(true)}
            className="min-h-[42px] px-4 rounded-lg bg-red-600 hover:bg-red-700 disabled:opacity-45 disabled:cursor-not-allowed text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer shrink-0 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" />
            {totalRecordCount === 0 ? 'Nenhum registro salvo' : 'Zerar todos os registros'}
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={wipingRecords}
              onClick={() => setConfirmWipeRecords(false)}
              className="min-h-[42px] px-3 rounded-lg border border-[#DFE4EA] bg-white text-xs font-semibold text-[#526273] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={wipingRecords}
              onClick={handleConfirmWipeRecords}
              className="min-h-[42px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer disabled:opacity-60"
            >
              {wipingRecords ? 'Zerando...' : 'Sim, zerar tudo'}
            </button>
          </div>
        )}
      </div>

      {/* Reset to Default Footer */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-[#142333]">Restaurar configurações originais</p>
          <p className="text-[11px] text-[#526273]">
            Volta todas as cores, o tema Claro e as opções padrão ({DEFAULT_ADMIN_CONFIG.despesaCategories.length} categorias) sem apagar seus lançamentos financeiros.
          </p>
        </div>

        {!confirmReset ? (
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="min-h-[40px] px-4 rounded-lg border border-[#DFE4EA] hover:bg-[#F8FAFC] text-xs font-semibold text-[#526273] hover:text-[#142333] inline-flex items-center justify-center gap-2 cursor-pointer shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar padrão
          </button>
        ) : (
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmReset(false)}
              className="min-h-[40px] px-3 rounded-lg border border-[#DFE4EA] text-xs font-semibold text-[#526273] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => {
                onResetConfig();
                setConfirmReset(false);
              }}
              className="min-h-[40px] px-4 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer"
            >
              Confirmar restauração
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
