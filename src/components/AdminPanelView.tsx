import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  LogOut,
  MapPin,
  MessageSquare,
  Palette,
  RotateCcw,
  Save,
  Search,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  saveSiteConfig,
  subscribeToAllProposalsAdmin,
  subscribeToProposalMessages,
} from '../lib/firestoreService';
import {
  ADMIN_DISPLAY_NAME,
  ADMIN_EMAIL,
  DEFAULT_SITE_CONFIG,
  THEME_PRESETS,
  isAdminUser,
  type HeroImageSideOption,
  type LogoSizeOption,
  type SiteConfig,
} from '../lib/siteConfig';
import {
  CONDITION_LABELS,
  PROPOSAL_STATUS_LABELS,
  type ProposalStatus,
} from '../lib/validation';
import type { ProposalMessage, TradeProposal } from '../types/feira';

interface AdminPanelViewProps {
  user: User | null;
  savedConfig: SiteConfig;
  onPreviewConfig: (draft: SiteConfig | null) => void;
  onSignIn: () => void;
  onSignOut: () => void;
  onGoHome: () => void;
  onNotify: (msg: string) => void;
}

type AdminTab = 'interface' | 'chats';

function formatDateTime(ts?: { toDate?: () => Date } | Date | null): string {
  if (!ts) return '—';
  const date =
    'toDate' in ts && typeof ts.toDate === 'function' ? ts.toDate() : ts instanceof Date ? ts : null;
  if (!date) return '—';
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function ProposalStatusBadge({ status }: { status: ProposalStatus }) {
  if (status === 'aceita') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E6B4B]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        {PROPOSAL_STATUS_LABELS[status]}
      </span>
    );
  }
  if (status === 'pendente') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#A1681F]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        {PROPOSAL_STATUS_LABELS[status]}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#526273]">
      <XCircle className="w-3.5 h-3.5 shrink-0" />
      {PROPOSAL_STATUS_LABELS[status]}
    </span>
  );
}

export function AdminPanelView({
  user,
  savedConfig,
  onPreviewConfig,
  onSignIn,
  onSignOut,
  onGoHome,
  onNotify,
}: AdminPanelViewProps) {
  const authorized = isAdminUser(user);

  const [activeSubTab, setActiveSubTab] = useState<AdminTab>('interface');
  const [draft, setDraft] = useState<SiteConfig>(savedConfig);
  const [saving, setSaving] = useState(false);

  // Admin All-Chats Monitoring State
  const [allProposals, setAllProposals] = useState<TradeProposal[]>([]);
  const [chatsLoading, setChatsLoading] = useState(true);
  const [chatsError, setChatsError] = useState<string | null>(null);
  const [chatSearch, setChatSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<ProposalStatus | 'todas'>('todas');
  const [selectedProposalId, setSelectedProposalId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ProposalMessage[]>([]);
  const [messagesLoading, setMessagesLoading] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Keep draft synchronized with savedConfig when external updates happen and no unsaved edits
  useEffect(() => {
    setDraft(savedConfig);
  }, [savedConfig]);

  // Clear preview on unmount
  useEffect(() => {
    return () => {
      onPreviewConfig(null);
    };
  }, [onPreviewConfig]);

  const hasUnsavedChanges = useMemo(
    () => JSON.stringify(draft) !== JSON.stringify(savedConfig),
    [draft, savedConfig]
  );

  // Live preview of interface changes while editing
  const updateDraft = <K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) => {
    setDraft((prev) => {
      const next = { ...prev, [key]: value };
      onPreviewConfig(next);
      return next;
    });
  };

  const applyPreset = (preset: (typeof THEME_PRESETS)[number]) => {
    setDraft((prev) => {
      const next: SiteConfig = {
        ...prev,
        primaryColor: preset.primaryColor,
        accentColor: preset.accentColor,
        canvasColor: preset.canvasColor,
        surfaceColor: preset.surfaceColor,
      };
      onPreviewConfig(next);
      return next;
    });
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteConfig(draft);
      onPreviewConfig(null);
      onNotify('Interface do site atualizada e salva com sucesso!');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Não foi possível salvar a configuração do site.'
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRestoreDefaults = () => {
    setDraft(DEFAULT_SITE_CONFIG);
    onPreviewConfig(DEFAULT_SITE_CONFIG);
    onNotify('Padrão original restaurado na prévia. Clique em Salvar alterações para publicar.');
  };

  const handleDiscardChanges = () => {
    setDraft(savedConfig);
    onPreviewConfig(null);
  };

  // Subscribe to ALL conversations across the platform (strictly when authorized admin)
  useEffect(() => {
    if (!authorized) {
      setAllProposals([]);
      setChatsLoading(false);
      return;
    }

    setChatsLoading(true);
    setChatsError(null);
    const unsub = subscribeToAllProposalsAdmin(
      (list) => {
        setAllProposals(list);
        setChatsLoading(false);
      },
      (err) => {
        setChatsError(err.message || 'Erro ao carregar conversas.');
        setChatsLoading(false);
      }
    );
    return unsub;
  }, [authorized]);

  const filteredProposals = useMemo(() => {
    const q = chatSearch.trim().toLowerCase();
    return allProposals.filter((p) => {
      if (statusFilter !== 'todas' && p.status !== statusFilter) return false;
      if (!q) return true;
      const haystack = [
        p.proposerName,
        p.targetOwnerName,
        p.targetItemTitle,
        p.offeredItemTitle,
        p.meetupPreference,
        p.message,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [allProposals, chatSearch, statusFilter]);

  useEffect(() => {
    if (
      filteredProposals.length > 0 &&
      (!selectedProposalId || !filteredProposals.some((p) => p.id === selectedProposalId))
    ) {
      setSelectedProposalId(filteredProposals[0].id);
    }
  }, [filteredProposals, selectedProposalId]);

  const activeProposal = useMemo(
    () => allProposals.find((p) => p.id === selectedProposalId) ?? null,
    [allProposals, selectedProposalId]
  );

  // Subscribe to messages for the selected conversation
  useEffect(() => {
    if (!authorized || !activeProposal) {
      setMessages([]);
      setMessagesLoading(false);
      return;
    }

    setMessagesLoading(true);
    const unsub = subscribeToProposalMessages(
      activeProposal.id,
      (msgs) => {
        setMessages(msgs);
        setMessagesLoading(false);
      },
      () => {
        setMessagesLoading(false);
      }
    );
    return unsub;
  }, [authorized, activeProposal]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, activeProposal?.id]);

  const chatStats = useMemo(() => {
    let pendentes = 0;
    let aceitas = 0;
    let encerradas = 0;
    for (const p of allProposals) {
      if (p.status === 'pendente') pendentes += 1;
      else if (p.status === 'aceita') aceitas += 1;
      else encerradas += 1;
    }
    return { total: allProposals.length, pendentes, aceitas, encerradas };
  }, [allProposals]);

  // 1. Access Gate: Not signed in or signed in with non-admin account
  if (!authorized) {
    return (
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-14 pb-24">
        <div className="max-w-lg mx-auto bg-white border border-[#DFE4EA] rounded-2xl p-8 sm:p-10 text-center space-y-5 shadow-xs">
          <div className="w-14 h-14 rounded-2xl bg-[#1A3147] text-white flex items-center justify-center mx-auto">
            <Lock className="w-7 h-7" />
          </div>

          <div className="space-y-2">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#C25B3A]">
              Área Restrita · Administração
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142333]">
              Login Administrador — {ADMIN_DISPLAY_NAME}
            </h1>
            <p className="text-sm text-[#526273] leading-relaxed">
              Este painel permite alterar toda a interface visual do site e visualizar todas as
              conversas do chat. O acesso é verificado exclusivamente pela conta de administrador.
            </p>
          </div>

          {!user ? (
            <div className="pt-2 space-y-3">
              <button
                type="button"
                onClick={onSignIn}
                className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
              >
                <ShieldCheck className="w-4 h-4" />
                Entrar como Administrador ({ADMIN_DISPLAY_NAME})
              </button>
              <p className="text-xs text-[#526273]">
                Entre com sua conta Google autorizada:{' '}
                <span className="font-mono text-[#142333]">{ADMIN_EMAIL}</span>
              </p>
            </div>
          ) : (
            <div className="pt-2 space-y-4">
              <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-xl p-4 text-xs text-[#526273] space-y-1">
                <p>
                  Conectado atualmente como:{' '}
                  <strong className="text-[#142333]">{user.email}</strong>
                </p>
                <p className="text-[#C25B3A] font-medium">
                  Esta conta não possui permissão de administrador.
                </p>
              </div>
              <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
                >
                  <LogOut className="w-4 h-4" />
                  Sair e trocar de conta
                </button>
                <button
                  type="button"
                  onClick={onGoHome}
                  className="px-5 py-2.5 text-sm font-semibold text-[#1A3147] bg-[#EEF1F4] hover:bg-[#DFE4EA] rounded-lg transition-colors cursor-pointer"
                >
                  Voltar ao início
                </button>
              </div>
            </div>
          )}
        </div>
      </section>
    );
  }

  // 2. Authorized Admin Workspace
  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 pb-24 space-y-6">
      {/* Admin Top Header */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start sm:items-center gap-3.5">
          <div className="w-12 h-12 rounded-xl bg-[#1A3147] text-white flex items-center justify-center shrink-0">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#142333]">
                Painel Administrador · {user?.displayName || ADMIN_DISPLAY_NAME}
              </h1>
              <span className="px-2 py-0.5 text-[11px] font-bold bg-[#1E6B4B]/10 text-[#1E6B4B] rounded-md">
                Acesso verificado
              </span>
            </div>
            <p className="text-xs sm:text-sm text-[#526273] mt-0.5">
              Conta administradora: <span className="font-mono text-[#142333]">{user?.email}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={onGoHome}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#1A3147] bg-[#F7F8FA] border border-[#DFE4EA] hover:border-[#1A3147] rounded-lg transition-colors cursor-pointer"
          >
            <Eye className="w-4 h-4" />
            Ver site
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#C25B3A] bg-white border border-[#DFE4EA] hover:bg-[#EEF1F4] rounded-lg transition-colors cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </div>

      {/* Admin Section Switcher */}
      <div
        className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-[#EEF1F4] rounded-xl"
        role="tablist"
        aria-label="Ferramentas do administrador"
      >
        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'interface'}
          onClick={() => setActiveSubTab('interface')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
            activeSubTab === 'interface'
              ? 'bg-white text-[#142333] shadow-xs'
              : 'text-[#526273] hover:text-[#142333]'
          }`}
        >
          <Palette className="w-4 h-4 text-[#C25B3A]" />
          Alterar Interface do Site
          {hasUnsavedChanges && (
            <span className="w-2 h-2 rounded-full bg-[#C25B3A]" title="Alterações não salvas" />
          )}
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={activeSubTab === 'chats'}
          onClick={() => setActiveSubTab('chats')}
          className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
            activeSubTab === 'chats'
              ? 'bg-white text-[#142333] shadow-xs'
              : 'text-[#526273] hover:text-[#142333]'
          }`}
        >
          <MessageSquare className="w-4 h-4 text-[#1A3147]" />
          Todas as Conversas do Chat
          <span className="px-1.5 py-0.5 text-[11px] font-bold bg-[#1A3147] text-white rounded tabular-nums">
            {chatStats.total}
          </span>
        </button>
      </div>

      {/* TAB 1: FULL SITE INTERFACE CUSTOMIZER */}
      {activeSubTab === 'interface' && (
        <form onSubmit={handleSaveConfig} className="space-y-6">
          {/* Card 1: Colors & Theme Presets */}
          <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#142333]">
                Cores e Identidade Visual
              </h2>
              <p className="text-xs text-[#526273] mt-0.5">
                Escolha uma paleta pronta ou personalize cada cor individualmente. As mudanças são
                aplicadas ao vivo para você conferir antes de salvar.
              </p>
            </div>

            <div className="flex flex-wrap gap-2.5">
              {THEME_PRESETS.map((preset) => (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold bg-[#F7F8FA] border border-[#DFE4EA] hover:border-[#1A3147] rounded-lg transition-colors cursor-pointer"
                >
                  <span className="inline-flex items-center gap-1">
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.primaryColor }}
                    />
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: preset.accentColor }}
                    />
                  </span>
                  <span className="text-[#142333]">{preset.name}</span>
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {(
                [
                  { key: 'primaryColor', label: 'Cor primária (Cabeçalho e botões)' },
                  { key: 'accentColor', label: 'Cor de destaque (CTA e ícones)' },
                  { key: 'canvasColor', label: 'Cor de fundo da página' },
                  { key: 'surfaceColor', label: 'Cor dos cartões e painéis' },
                ] as const
              ).map((field) => (
                <div
                  key={field.key}
                  className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-3.5 space-y-2"
                >
                  <label
                    htmlFor={`color-${field.key}`}
                    className="block text-xs font-semibold text-[#142333]"
                  >
                    {field.label}
                  </label>
                  <div className="flex items-center gap-2.5">
                    <input
                      id={`color-${field.key}`}
                      type="color"
                      value={draft[field.key]}
                      onChange={(e) => updateDraft(field.key, e.target.value.toUpperCase())}
                      className="w-10 h-9 rounded border border-[#DFE4EA] bg-white cursor-pointer"
                    />
                    <input
                      type="text"
                      value={draft[field.key]}
                      maxLength={7}
                      onChange={(e) => {
                        const v = e.target.value.toUpperCase();
                        if (/^#[0-9A-F]{0,6}$/.test(v)) {
                          updateDraft(field.key, v);
                        }
                      }}
                      className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-[#DFE4EA] rounded text-[#142333]"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Card 2: Top Announcement Bar & Header Navigation */}
          <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#142333]">
                Barra de Aviso e Cabeçalho
              </h2>
              <p className="text-xs text-[#526273] mt-0.5">
                Personalize o aviso no topo do site, o tamanho da logo e os rótulos do menu
                superior.
              </p>
            </div>

            <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-4 space-y-3">
              <label className="inline-flex items-center gap-2.5 text-xs sm:text-sm font-semibold text-[#142333] cursor-pointer">
                <input
                  type="checkbox"
                  checked={draft.announcementEnabled}
                  onChange={(e) => updateDraft('announcementEnabled', e.target.checked)}
                  className="w-4 h-4 rounded accent-[#1A3147] cursor-pointer"
                />
                Exibir faixa de aviso no topo do site
              </label>
              <input
                type="text"
                maxLength={180}
                value={draft.announcementText}
                onChange={(e) => updateDraft('announcementText', e.target.value)}
                placeholder="Ex.: Novidade! Combine suas trocas com segurança usando o mapa de distância no chat."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Aba 1 (Início)
                </label>
                <input
                  type="text"
                  required
                  maxLength={30}
                  value={draft.navInicioLabel}
                  onChange={(e) => updateDraft('navInicioLabel', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Aba 2 (Como Funciona)
                </label>
                <input
                  type="text"
                  required
                  maxLength={30}
                  value={draft.navComoFuncionaLabel}
                  onChange={(e) => updateDraft('navComoFuncionaLabel', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Aba 3 (Feira do Rolo)
                </label>
                <input
                  type="text"
                  required
                  maxLength={30}
                  value={draft.navFeiraLabel}
                  onChange={(e) => updateDraft('navFeiraLabel', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Botão Anunciar
                </label>
                <input
                  type="text"
                  required
                  maxLength={32}
                  value={draft.publishButtonLabel}
                  onChange={(e) => updateDraft('publishButtonLabel', e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Tamanho da Logo
                </label>
                <select
                  value={draft.logoSize}
                  onChange={(e) => updateDraft('logoSize', e.target.value as LogoSizeOption)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] cursor-pointer"
                >
                  <option value="compact">Compacta</option>
                  <option value="default">Padrão</option>
                  <option value="large">Grande</option>
                </select>
              </div>
            </div>
          </div>

          {/* Card 3: Hero Banner & Catalog Section */}
          <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-bold text-[#142333]">
                  Banner Principal e Vitrine
                </h2>
                <p className="text-xs text-[#526273] mt-0.5">
                  Controle a exibição, o lado da imagem do carrossel e todos os textos da página
                  inicial.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-4">
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#142333] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.showHero}
                    onChange={(e) => updateDraft('showHero', e.target.checked)}
                    className="w-4 h-4 rounded accent-[#1A3147] cursor-pointer"
                  />
                  Mostrar banner
                </label>

                <div className="inline-flex items-center gap-1.5 text-xs">
                  <span className="font-semibold text-[#526273]">Imagem do banner:</span>
                  <select
                    value={draft.heroImageSide}
                    onChange={(e) =>
                      updateDraft('heroImageSide', e.target.value as HeroImageSideOption)
                    }
                    className="px-2.5 py-1.5 text-xs font-semibold bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg text-[#142333] cursor-pointer"
                  >
                    <option value="right">À direita</option>
                    <option value="left">À esquerda</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Subtítulo superior do banner
                </label>
                <input
                  type="text"
                  maxLength={120}
                  value={draft.heroEyebrow}
                  onChange={(e) => updateDraft('heroEyebrow', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Texto do botão principal do banner
                </label>
                <input
                  type="text"
                  required
                  maxLength={48}
                  value={draft.heroCtaLabel}
                  onChange={(e) => updateDraft('heroCtaLabel', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Título principal do banner
                </label>
                <input
                  type="text"
                  required
                  minLength={3}
                  maxLength={140}
                  value={draft.heroTitle}
                  onChange={(e) => updateDraft('heroTitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Descrição do banner
                </label>
                <textarea
                  rows={2}
                  maxLength={360}
                  value={draft.heroSubtitle}
                  onChange={(e) => updateDraft('heroSubtitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] resize-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Título da seção Vitrine
                </label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={draft.catalogTitle}
                  onChange={(e) => updateDraft('catalogTitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Subtítulo da Vitrine
                </label>
                <input
                  type="text"
                  maxLength={220}
                  value={draft.catalogSubtitle}
                  onChange={(e) => updateDraft('catalogSubtitle', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>
            </div>
          </div>

          {/* Card 4: How It Works & Footer */}
          <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 space-y-5">
            <div>
              <h2 className="font-display text-lg font-bold text-[#142333]">
                Página "Como Funciona" e Rodapé
              </h2>
              <p className="text-xs text-[#526273] mt-0.5">
                Edite o objetivo, as 5 regras principais da feira e a frase do rodapé.
              </p>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Texto do Objetivo
                </label>
                <textarea
                  rows={2}
                  maxLength={320}
                  value={draft.howItWorksObjective}
                  onChange={(e) => updateDraft('howItWorksObjective', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] resize-none"
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {(
                  [
                    { key: 'rule1', label: '1ª Regra' },
                    { key: 'rule2', label: '2ª Regra' },
                    { key: 'rule3', label: '3ª Regra' },
                    { key: 'rule4', label: '4ª Regra' },
                    { key: 'rule5', label: '5ª Regra' },
                  ] as const
                ).map((rule) => (
                  <div key={rule.key} className={rule.key === 'rule5' ? 'md:col-span-2' : ''}>
                    <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                      {rule.label}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={260}
                      value={draft[rule.key]}
                      onChange={(e) => updateDraft(rule.key, e.target.value)}
                      className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] resize-none"
                    />
                  </div>
                ))}
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Frase do Rodapé
                </label>
                <input
                  type="text"
                  maxLength={160}
                  value={draft.footerTagline}
                  onChange={(e) => updateDraft('footerTagline', e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333]"
                />
              </div>
            </div>
          </div>

          {/* Action Bar */}
          <div className="sticky bottom-[70px] lg:bottom-4 z-30 bg-white/95 backdrop-blur-sm border border-[#DFE4EA] rounded-xl px-4 sm:px-5 py-3.5 shadow-md flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-[#526273]">
              {hasUnsavedChanges ? (
                <span className="font-semibold text-[#C25B3A]">
                  Você tem alterações na prévia ainda não salvas.
                </span>
              ) : (
                <span>Todas as alterações da interface estão sincronizadas.</span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {hasUnsavedChanges && (
                <button
                  type="button"
                  onClick={handleDiscardChanges}
                  className="min-h-[42px] px-3.5 py-2 text-xs font-semibold text-[#526273] hover:text-[#142333] bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg cursor-pointer"
                >
                  Descartar
                </button>
              )}
              <button
                type="button"
                onClick={handleRestoreDefaults}
                className="inline-flex items-center gap-1.5 min-h-[42px] px-3.5 py-2 text-xs font-semibold text-[#1A3147] bg-[#EEF1F4] hover:bg-[#DFE4EA] rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Restaurar padrão
              </button>
              <button
                type="submit"
                disabled={saving}
                className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 min-h-[44px] px-5 py-2 text-xs sm:text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                <Save className="w-4 h-4" />
                {saving ? 'Salvando...' : 'Salvar alterações no site'}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* TAB 2: ALL CHAT CONVERSATIONS MONITOR */}
      {activeSubTab === 'chats' && (
        <div className="space-y-5">
          {/* KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
              <p className="text-xs text-[#526273]">Total de conversas</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#142333] tabular-nums">
                {chatStats.total}
              </p>
            </div>
            <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
              <p className="text-xs text-[#526273]">Em andamento (Pendentes)</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#A1681F] tabular-nums">
                {chatStats.pendentes}
              </p>
            </div>
            <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
              <p className="text-xs text-[#526273]">Trocas aceitas</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#1E6B4B] tabular-nums">
                {chatStats.aceitas}
              </p>
            </div>
            <div className="bg-white border border-[#DFE4EA] rounded-xl p-4">
              <p className="text-xs text-[#526273]">Recusadas / Canceladas</p>
              <p className="mt-1 font-display text-2xl font-bold text-[#526273] tabular-nums">
                {chatStats.encerradas}
              </p>
            </div>
          </div>

          {/* Search & Status Filters */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 text-[#526273] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={chatSearch}
                onChange={(e) => setChatSearch(e.target.value)}
                placeholder="Buscar por usuário, item ou mensagem..."
                className="w-full pl-10 pr-4 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'pendente', label: 'Pendentes' },
                  { id: 'aceita', label: 'Aceitas' },
                  { id: 'recusada', label: 'Recusadas' },
                  { id: 'cancelada', label: 'Canceladas' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setStatusFilter(tab.id)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                    statusFilter === tab.id
                      ? 'bg-[#1A3147] text-white'
                      : 'bg-white border border-[#DFE4EA] text-[#526273] hover:text-[#142333]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {chatsError && (
            <div
              role="alert"
              className="bg-amber-50 border border-amber-300 text-amber-950 rounded-xl p-4 text-xs sm:text-sm"
            >
              {chatsError}
            </div>
          )}

          {/* Split Master-Detail All Conversations Inspector */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left List: All Platform Threads */}
            <aside className="lg:col-span-5 bg-white border border-[#DFE4EA] rounded-xl overflow-hidden">
              <div className="px-4 py-3.5 border-b border-[#DFE4EA] bg-[#F7F8FA] flex items-center justify-between">
                <h2 className="text-xs font-semibold text-[#142333]">
                  Todas as negociações ({filteredProposals.length})
                </h2>
                <span className="text-[11px] text-[#526273]">Visão geral ao vivo</span>
              </div>

              {chatsLoading ? (
                <div className="p-6 text-center text-xs text-[#526273]">
                  Carregando todas as conversas do chat...
                </div>
              ) : filteredProposals.length === 0 ? (
                <div className="p-8 text-center space-y-1.5">
                  <p className="text-sm font-semibold text-[#142333]">
                    Nenhuma conversa encontrada
                  </p>
                  <p className="text-xs text-[#526273]">
                    Quando usuários iniciarem negociações no chat, todas aparecerão aqui em tempo
                    real.
                  </p>
                </div>
              ) : (
                <div className="divide-y divide-[#EEF1F4] max-h-[280px] lg:max-h-[580px] overflow-y-auto">
                  {filteredProposals.map((proposal) => {
                    const isSelected = activeProposal?.id === proposal.id;
                    return (
                      <button
                        key={proposal.id}
                        type="button"
                        onClick={() => setSelectedProposalId(proposal.id)}
                        className={`w-full text-left px-4 py-3.5 transition-colors cursor-pointer block ${
                          isSelected
                            ? 'bg-[#EEF1F4] border-l-4 border-[#C25B3A]'
                            : 'hover:bg-[#F7F8FA] border-l-4 border-transparent'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#142333] truncate">
                            {proposal.proposerName} → {proposal.targetOwnerName}
                          </span>
                          <ProposalStatusBadge status={proposal.status} />
                        </div>
                        <p className="mt-1 text-xs font-medium text-[#1A3147] truncate">
                          Item desejado: {proposal.targetItemTitle}
                        </p>
                        <p className="mt-0.5 text-xs text-[#526273] truncate">
                          Oferecido: {proposal.offeredItemTitle}
                        </p>
                        <p className="mt-1 text-[11px] text-[#526273] tabular-nums">
                          Atualizado em {formatDateTime(proposal.updatedAt ?? proposal.createdAt)}
                        </p>
                      </button>
                    );
                  })}
                </div>
              )}
            </aside>

            {/* Right Detail: Full Transcript of Selected Chat */}
            <div className="lg:col-span-7 bg-white border border-[#DFE4EA] rounded-xl overflow-hidden flex flex-col min-h-[540px]">
              {activeProposal ? (
                <>
                  <div className="px-5 py-4 border-b border-[#DFE4EA] bg-[#F7F8FA] space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wider text-[#C25B3A]">
                          Monitoramento Administrativo (Somente Leitura)
                        </p>
                        <h3 className="font-display text-base sm:text-lg font-bold text-[#142333]">
                          {activeProposal.proposerName} ↔ {activeProposal.targetOwnerName}
                        </h3>
                      </div>
                      <ProposalStatusBadge status={activeProposal.status} />
                    </div>

                    <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white border border-[#DFE4EA] rounded-lg px-3.5 py-2.5 text-xs">
                      <span className="font-semibold text-[#142333] truncate">
                        {activeProposal.offeredItemTitle}
                        <span className="font-normal text-[#526273]">
                          {' '}
                          ({CONDITION_LABELS[activeProposal.offeredItemCondition]})
                        </span>
                      </span>
                      <ArrowLeftRight className="w-3.5 h-3.5 text-[#C25B3A] shrink-0" />
                      <span className="font-semibold text-[#1A3147] truncate">
                        {activeProposal.targetItemTitle}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#526273]">
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#1A3147]" />
                        {activeProposal.meetupPreference}
                      </span>
                      <span className="tabular-nums">
                        Iniciada em {formatDateTime(activeProposal.createdAt)}
                      </span>
                    </div>
                  </div>

                  {/* Transcript Stream */}
                  <div className="flex-1 p-5 space-y-3 max-h-[440px] overflow-y-auto bg-white">
                    {/* Opening Proposal Bubble */}
                    <div className="max-w-[90%] p-3.5 rounded-xl text-sm bg-[#1A3147] text-white">
                      <div className="flex items-center justify-between gap-4 mb-1">
                        <span className="text-[11px] font-semibold text-white/85">
                          {activeProposal.proposerName} · Proponente (Mensagem inicial)
                        </span>
                        <span className="text-[11px] text-white/70 tabular-nums">
                          {formatDateTime(activeProposal.createdAt)}
                        </span>
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap">{activeProposal.message}</p>
                    </div>

                    {messagesLoading ? (
                      <p className="text-xs text-[#526273] py-2">Carregando mensagens...</p>
                    ) : messages.length === 0 ? (
                      <p className="text-xs text-[#526273] py-2">
                        Nenhuma mensagem adicional enviada após a proposta inicial.
                      </p>
                    ) : (
                      messages.map((msg) => {
                        const isProposer = msg.senderId === activeProposal.proposerId;
                        return (
                          <div
                            key={msg.id}
                            className={`max-w-[90%] p-3.5 rounded-xl text-sm ${
                              isProposer
                                ? 'bg-[#1A3147] text-white mr-auto'
                                : 'bg-[#F7F8FA] border border-[#DFE4EA] text-[#142333] ml-auto'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-4 mb-1">
                              <span
                                className={`text-[11px] font-semibold ${
                                  isProposer ? 'text-white/85' : 'text-[#526273]'
                                }`}
                              >
                                {msg.senderName} · {isProposer ? 'Proponente' : 'Anunciante'}
                              </span>
                              <span
                                className={`text-[11px] tabular-nums ${
                                  isProposer ? 'text-white/70' : 'text-[#526273]'
                                }`}
                              >
                                {formatDateTime(msg.createdAt)}
                              </span>
                            </div>
                            <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                          </div>
                        );
                      })
                    )}
                    <div ref={messagesEndRef} />
                  </div>
                </>
              ) : (
                <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-2">
                  <MessageSquare className="w-8 h-8 text-[#526273]" />
                  <p className="text-sm font-semibold text-[#142333]">
                    Selecione uma conversa à esquerda
                  </p>
                  <p className="text-xs text-[#526273] max-w-sm">
                    Você poderá acompanhar todas as mensagens trocadas entre os participantes da
                    Feira do Rolo.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
