import {
  ArrowLeft,
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  MapPin,
  MessageSquare,
  Plus,
  Send,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CONDITION_LABELS,
  DELIVERY_LABELS,
  FIELD_LIMITS,
  NEGOTIATION_MODES,
  PROPOSAL_STATUS_LABELS,
  VALID_CONDITIONS,
  type ItemCondition,
  type NegotiationMode,
  type ProposalStatus,
} from '../lib/validation';
import {
  createTradeProposal,
  sendProposalMessage,
  subscribeToProposalMessages,
  updateProposalStatus,
} from '../lib/firestoreService';
import type { ProposalMessage, TradeItem, TradeProposal } from '../types/feira';

interface ChatNegotiationViewProps {
  user: User | null;
  receivedProposals: TradeProposal[];
  sentProposals: TradeProposal[];
  catalogItems: TradeItem[];
  myItems: TradeItem[];
  initialProposalId: string | null;
  initialTargetItem: TradeItem | null;
  initialOfferedOwnItemId?: string | null;
  onClearInitialSelection: () => void;
  onBackToUsers?: () => void;
  onSignIn: () => void;
  onGoCatalog: () => void;
  onNotify: (msg: string) => void;
}

const QUICK_PROMPTS = [
  'Pode enviar mais detalhes, fotos e um vídeo do item funcionando?',
  'Podemos combinar a troca em uma estação de metrô ou local público?',
  'Qual dia e horário ficam melhores para você?',
] as const;

function formatMessageTime(ts?: { toDate?: () => Date } | Date | null): string {
  if (!ts) return '';
  const date = 'toDate' in ts && typeof ts.toDate === 'function' ? ts.toDate() : ts instanceof Date ? ts : null;
  if (!date) return '';
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

function StatusBadge({ status }: { status: ProposalStatus }) {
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

export function ChatNegotiationView({
  user,
  receivedProposals,
  sentProposals,
  catalogItems,
  myItems,
  initialProposalId,
  initialTargetItem,
  initialOfferedOwnItemId = null,
  onClearInitialSelection,
  onBackToUsers,
  onSignIn,
  onGoCatalog,
  onNotify,
}: ChatNegotiationViewProps) {
  const allThreads = useMemo(() => {
    const combined = [...receivedProposals, ...sentProposals];
    const unique = new Map<string, TradeProposal>();
    for (const p of combined) {
      unique.set(p.id, p);
    }
    const list = Array.from(unique.values());
    list.sort((a, b) => {
      const aMs =
        a.updatedAt && 'toMillis' in a.updatedAt && typeof a.updatedAt.toMillis === 'function'
          ? a.updatedAt.toMillis()
          : 0;
      const bMs =
        b.updatedAt && 'toMillis' in b.updatedAt && typeof b.updatedAt.toMillis === 'function'
          ? b.updatedAt.toMillis()
          : 0;
      return bMs - aMs;
    });
    return list;
  }, [receivedProposals, sentProposals]);

  const negotiables = useMemo(
    () =>
      catalogItems.filter(
        (item) => item.status !== 'trocado' && (!user || item.ownerId !== user.uid)
      ),
    [catalogItems, user]
  );

  const availableOwnItems = useMemo(
    () => myItems.filter((i) => i.status !== 'trocado'),
    [myItems]
  );

  const [selectedId, setSelectedId] = useState<string | null>(initialProposalId);
  const [composerOpen, setComposerOpen] = useState<boolean>(Boolean(initialTargetItem));
  const [mobileShowRoom, setMobileShowRoom] = useState<boolean>(
    Boolean(initialProposalId || initialTargetItem)
  );

  // New negotiation composer state
  const [targetItemId, setTargetItemId] = useState<string>(
    initialTargetItem?.id ?? negotiables[0]?.id ?? ''
  );
  const [offeredOwnId, setOfferedOwnId] = useState<string>('');
  const [offeredCustomTitle, setOfferedCustomTitle] = useState('');
  const [offeredCondition, setOfferedCondition] = useState<ItemCondition>('bom_estado');
  const [negotiationMode, setNegotiationMode] = useState<NegotiationMode>('metro');
  const [meetupDetail, setMeetupDetail] = useState('');
  const [openingMessage, setOpeningMessage] = useState('');
  const [creatingThread, setCreatingThread] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);

  // Active thread messages state
  const [messages, setMessages] = useState<ProposalMessage[]>([]);
  const [draftText, setDraftText] = useState('');
  const [sendingMessage, setSendingMessage] = useState(false);
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  // Sync external navigation targets (from ItemDetailModal, ProposalsView, or TraderProfileView)
  useEffect(() => {
    if (initialProposalId) {
      setSelectedId(initialProposalId);
      setComposerOpen(false);
      setMobileShowRoom(true);
      onClearInitialSelection();
    } else if (initialTargetItem || initialOfferedOwnItemId) {
      if (initialTargetItem) {
        setTargetItemId(initialTargetItem.id);
        const isNewMode = (NEGOTIATION_MODES as readonly string[]).includes(
          initialTargetItem.deliveryMode
        );
        setNegotiationMode(isNewMode ? (initialTargetItem.deliveryMode as NegotiationMode) : 'metro');
      }
      if (initialOfferedOwnItemId) {
        setOfferedOwnId(initialOfferedOwnItemId);
        setOfferedCustomTitle('');
      }
      setComposerOpen(true);
      setMobileShowRoom(true);
      onClearInitialSelection();
    }
  }, [initialProposalId, initialTargetItem, initialOfferedOwnItemId, onClearInitialSelection]);

  // Auto-select first thread if nothing selected and composer is closed
  useEffect(() => {
    if (!composerOpen && !selectedId && allThreads.length > 0) {
      setSelectedId(allThreads[0].id);
    }
  }, [allThreads, selectedId, composerOpen]);

  // Ensure targetItemId stays valid when negotiables load
  useEffect(() => {
    if (!targetItemId && negotiables.length > 0) {
      setTargetItemId(negotiables[0].id);
    }
  }, [negotiables, targetItemId]);

  const activeThread = useMemo(
    () => allThreads.find((t) => t.id === selectedId) ?? null,
    [allThreads, selectedId]
  );

  // Subscribe to real-time messages for the active negotiation thread
  useEffect(() => {
    if (!user || !activeThread) {
      setMessages([]);
      return;
    }
    const unsub = subscribeToProposalMessages(activeThread.id, setMessages);
    return unsub;
  }, [user, activeThread]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }, [messages.length, activeThread?.id]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !activeThread) return;
    const trimmed = draftText.trim();
    if (!trimmed) return;

    setSendingMessage(true);
    try {
      await sendProposalMessage(
        activeThread.id,
        user.displayName || 'Participante da Feira',
        trimmed
      );
      setDraftText('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Não foi possível enviar a mensagem.');
    } finally {
      setSendingMessage(false);
    }
  };

  const handleThreadStatus = async (nextStatus: Exclude<ProposalStatus, 'pendente'>) => {
    if (!activeThread) return;
    setUpdatingStatus(true);
    try {
      await updateProposalStatus(activeThread.id, nextStatus);
      onNotify(
        nextStatus === 'aceita'
          ? 'Troca aceita! Combine os detalhes finais do encontro aqui no chat.'
          : nextStatus === 'recusada'
            ? 'Negociação recusada.'
            : 'Proposta cancelada.'
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar negociação.');
    } finally {
      setUpdatingStatus(false);
    }
  };

  const handleStartNewNegotiation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }
    setCreateError(null);

    const targetItem = negotiables.find((i) => i.id === targetItemId);
    if (!targetItem) {
      setCreateError('Selecione um item anunciado para iniciar a negociação.');
      return;
    }

    let finalOfferedId = '';
    let finalOfferedTitle = offeredCustomTitle.trim();
    let finalOfferedCondition: ItemCondition = offeredCondition;

    if (offeredOwnId) {
      const own = availableOwnItems.find((i) => i.id === offeredOwnId);
      if (own) {
        finalOfferedId = own.id;
        finalOfferedTitle = own.title;
        finalOfferedCondition = own.condition;
      }
    }

    if (finalOfferedTitle.length < FIELD_LIMITS.title.min) {
      setCreateError('Informe qual item você oferece na troca (mínimo 3 caracteres).');
      return;
    }

    const modeLabel = DELIVERY_LABELS[negotiationMode];
    const cleanDetail = meetupDetail.trim();
    const formattedMeetup = (cleanDetail ? `${modeLabel} — ${cleanDetail}` : modeLabel).slice(
      0,
      FIELD_LIMITS.meetupPreference.max
    );

    setCreatingThread(true);
    try {
      const newProposalId = await createTradeProposal({
        proposerName: user.displayName || 'Participante da Feira',
        targetItemId: targetItem.id,
        targetItemTitle: targetItem.title,
        targetOwnerId: targetItem.ownerId,
        targetOwnerName: targetItem.ownerName,
        offeredItemId: finalOfferedId,
        offeredItemTitle: finalOfferedTitle,
        offeredItemCondition: finalOfferedCondition,
        message: openingMessage.trim(),
        meetupPreference: formattedMeetup,
      });

      setOfferedCustomTitle('');
      setOfferedOwnId('');
      setMeetupDetail('');
      setOpeningMessage('');
      setComposerOpen(false);
      setSelectedId(newProposalId);
      setMobileShowRoom(true);
      onNotify('Conversa de negociação iniciada com sucesso!');
    } catch (err) {
      setCreateError(
        err instanceof Error ? err.message : 'Não foi possível iniciar a negociação.'
      );
    } finally {
      setCreatingThread(false);
    }
  };

  if (!user) {
    return (
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-12 pb-20 space-y-6">
        {onBackToUsers && (
          <button
            type="button"
            onClick={onBackToUsers}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1A3147] hover:text-[#C25B3A] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para lista de usuários
          </button>
        )}
        <div className="max-w-2xl mx-auto bg-white border border-[#DFE4EA] rounded-xl p-8 sm:p-10 text-center space-y-5">
          <div className="w-12 h-12 rounded-xl bg-[#1A3147] text-white flex items-center justify-center mx-auto">
            <MessageSquare className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold text-[#C25B3A] mb-1.5">
              Espaço de negociação direta
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142333]">
              Chat entre as partes interessadas
            </h1>
            <p className="mt-3 text-sm text-[#526273] leading-relaxed">
              Converse diretamente dentro da Souza Feira do Rolo para tirar dúvidas, pedir mais
              fotos e vídeos do item e combinar o local seguro da troca.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={onSignIn}
              className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
            >
              Entrar com Google para abrir o chat
            </button>
            <button
              type="button"
              onClick={onGoCatalog}
              className="px-5 py-2.5 text-sm font-semibold text-[#1A3147] hover:underline cursor-pointer"
            >
              Explorar itens na vitrine
            </button>
          </div>
        </div>
      </section>
    );
  }

  const canSendInActive =
    activeThread && (activeThread.status === 'pendente' || activeThread.status === 'aceita');
  const isActiveOwner = activeThread ? activeThread.targetOwnerId === user.uid : false;

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 pb-20 space-y-6">
      {onBackToUsers && (
        <div>
          <button
            type="button"
            onClick={onBackToUsers}
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1A3147] hover:text-[#C25B3A] transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            Voltar para lista de usuários
          </button>
        </div>
      )}

      {/* Top Bar */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DFE4EA]">
        <div>
          <p className="text-xs font-semibold text-[#C25B3A] mb-1">
            Espaço interno de negociação
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142333]">
            Chat de Negociação
          </h1>
          <p className="mt-1 text-sm text-[#526273]">
            Negocie diretamente com a outra parte interessada, solicite fotos ou vídeos e combine a
            troca com segurança.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setComposerOpen(true);
            setMobileShowRoom(true);
          }}
          className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[44px] px-4 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors whitespace-nowrap sm:self-auto cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Nova conversa de troca
        </button>
      </div>

      {/* Two-Column Chat Workspace (Master-Detail on Smartphones) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Sidebar: Conversations List */}
        <aside
          className={`lg:col-span-4 bg-white border border-[#DFE4EA] rounded-xl overflow-hidden ${
            mobileShowRoom && (composerOpen || activeThread) ? 'hidden lg:block' : 'block'
          }`}
        >
          <div className="px-4 py-3.5 border-b border-[#DFE4EA] flex items-center justify-between gap-2 bg-[#F7F8FA]">
            <h2 className="text-xs font-semibold text-[#142333]">
              Suas conversas ({allThreads.length})
            </h2>
            <span className="text-[11px] text-[#526273]">Tempo real</span>
          </div>

          {allThreads.length === 0 ? (
            <div className="p-6 text-center space-y-3">
              <p className="text-sm font-semibold text-[#142333]">Nenhuma conversa aberta ainda</p>
              <p className="text-xs text-[#526273] leading-relaxed">
                Clique em <strong>Nova conversa de troca</strong> para escolher um item anunciado e
                conversar diretamente com o dono.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-[#EEF1F4] max-h-[65dvh] lg:max-h-[560px] overflow-y-auto">
              {allThreads.map((thread) => {
                const isSelected = !composerOpen && activeThread?.id === thread.id;
                const isOwner = thread.targetOwnerId === user.uid;
                const counterpartName = isOwner ? thread.proposerName : thread.targetOwnerName;

                return (
                  <button
                    key={thread.id}
                    type="button"
                    onClick={() => {
                      setComposerOpen(false);
                      setSelectedId(thread.id);
                      setMobileShowRoom(true);
                    }}
                    className={`w-full text-left px-4 py-3.5 min-h-[68px] transition-colors cursor-pointer block ${
                      isSelected
                        ? 'bg-[#EEF1F4] border-l-4 border-[#C25B3A]'
                        : 'hover:bg-[#F7F8FA] border-l-4 border-transparent'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#142333] truncate">
                        {counterpartName}
                      </span>
                      <StatusBadge status={thread.status} />
                    </div>
                    <p className="mt-1 text-xs font-medium text-[#1A3147] truncate">
                      {thread.targetItemTitle}
                    </p>
                    <p className="mt-0.5 text-xs text-[#526273] truncate">
                      Oferta: {thread.offeredItemTitle}
                    </p>
                  </button>
                );
              })}
            </div>
          )}
        </aside>

        {/* Right Panel: New Negotiation Composer OR Active Chat Room */}
        <div
          className={`lg:col-span-8 bg-white border border-[#DFE4EA] rounded-xl overflow-hidden flex-col min-h-[480px] lg:min-h-[540px] ${
            !mobileShowRoom && allThreads.length > 0 && !composerOpen ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {composerOpen ? (
            <form onSubmit={handleStartNewNegotiation} className="p-4 sm:p-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EEF1F4]">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#142333]">
                    Iniciar negociação no chat
                  </h2>
                  <p className="text-xs text-[#526273] mt-0.5">
                    Escolha o item de interesse e envie a primeira mensagem para abrir a sala de
                    conversa.
                  </p>
                </div>
                {allThreads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      setComposerOpen(false);
                      setMobileShowRoom(false);
                    }}
                    className="min-h-[40px] px-2 text-xs font-semibold text-[#526273] hover:text-[#142333] cursor-pointer"
                  >
                    Voltar às conversas
                  </button>
                )}
              </div>

              <div>
                <label
                  htmlFor="chat-target-item"
                  className="block text-xs font-semibold text-[#142333] mb-1.5"
                >
                  Qual item anunciado você quer negociar?
                </label>
                <select
                  id="chat-target-item"
                  required
                  value={targetItemId}
                  onChange={(e) => setTargetItemId(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none cursor-pointer"
                >
                  {negotiables.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.title} — {item.ownerName}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-3">
                {availableOwnItems.length > 0 && (
                  <div>
                    <label
                      htmlFor="chat-own-item"
                      className="block text-xs font-semibold text-[#142333] mb-1.5"
                    >
                      Usar um dos seus itens anunciados (opcional)
                    </label>
                    <select
                      id="chat-own-item"
                      value={offeredOwnId}
                      onChange={(e) => {
                        setOfferedOwnId(e.target.value);
                        if (e.target.value) setOfferedCustomTitle('');
                      }}
                      className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none cursor-pointer"
                    >
                      <option value="">Ou descreva outro item abaixo...</option>
                      {availableOwnItems.map((own) => (
                        <option key={own.id} value={own.id}>
                          {own.title}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {!offeredOwnId && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="sm:col-span-2">
                      <label
                        htmlFor="chat-offered-title"
                        className="block text-xs font-semibold text-[#142333] mb-1.5"
                      >
                        Item que você oferece na troca
                      </label>
                      <input
                        id="chat-offered-title"
                        type="text"
                        required
                        minLength={FIELD_LIMITS.title.min}
                        maxLength={FIELD_LIMITS.title.max}
                        value={offeredCustomTitle}
                        onChange={(e) => setOfferedCustomTitle(e.target.value)}
                        placeholder="Ex.: Notebook Dell i5 ou Guitarra Tagima"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="chat-offered-cond"
                        className="block text-xs font-semibold text-[#142333] mb-1.5"
                      >
                        Estado
                      </label>
                      <select
                        id="chat-offered-cond"
                        value={offeredCondition}
                        onChange={(e) => setOfferedCondition(e.target.value as ItemCondition)}
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none cursor-pointer"
                      >
                        {VALID_CONDITIONS.map((c) => (
                          <option key={c} value={c}>
                            {CONDITION_LABELS[c]}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                )}
              </div>

              <div className="space-y-2.5">
                <p id="chat-neg-mode-label" className="text-xs font-semibold text-[#142333]">
                  Forma de negociação (troca)
                </p>
                <div
                  role="radiogroup"
                  aria-labelledby="chat-neg-mode-label"
                  className="flex flex-wrap gap-1.5"
                >
                  {NEGOTIATION_MODES.map((mode) => {
                    const active = negotiationMode === mode;
                    return (
                      <button
                        key={mode}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setNegotiationMode(mode)}
                        className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer ${
                          active
                            ? 'bg-[#1A3147] text-white'
                            : 'bg-[#F7F8FA] border border-[#DFE4EA] text-[#526273] hover:text-[#142333] hover:border-[#1A3147]'
                        }`}
                      >
                        {DELIVERY_LABELS[mode]}
                      </button>
                    );
                  })}
                </div>
                <input
                  type="text"
                  maxLength={90}
                  value={meetupDetail}
                  onChange={(e) => setMeetupDetail(e.target.value)}
                  placeholder="Estação, local ou ponto de referência (opcional)"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="chat-opening-msg" className="text-xs font-semibold text-[#142333]">
                    Mensagem inicial para a outra parte
                  </label>
                  <span className="text-xs text-[#526273] tabular-nums">
                    {openingMessage.length}/{FIELD_LIMITS.proposalMessage.max}
                  </span>
                </div>
                <textarea
                  id="chat-opening-msg"
                  rows={3}
                  required
                  minLength={FIELD_LIMITS.proposalMessage.min}
                  maxLength={FIELD_LIMITS.proposalMessage.max}
                  value={openingMessage}
                  onChange={(e) => setOpeningMessage(e.target.value)}
                  placeholder="Olá! Tenho interesse na troca. Pode enviar mais fotos ou um vídeo do item?"
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none resize-none"
                />
              </div>

              {createError && (
                <p role="alert" className="text-xs font-medium text-[#C25B3A]">
                  {createError}
                </p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                {allThreads.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setComposerOpen(false)}
                    className="px-4 py-2.5 text-sm font-medium text-[#526273] hover:text-[#142333] cursor-pointer"
                  >
                    Cancelar
                  </button>
                )}
                <button
                  type="submit"
                  disabled={creatingThread}
                  className="inline-flex items-center gap-2 px-6 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                  {creatingThread ? 'Abrindo sala...' : 'Iniciar conversa de negociação'}
                </button>
              </div>
            </form>
          ) : activeThread ? (
            <>
              {/* Active Negotiation Room Header */}
              <div className="px-4 sm:px-5 py-3.5 sm:py-4 border-b border-[#DFE4EA] bg-[#F7F8FA] space-y-3">
                <button
                  type="button"
                  onClick={() => setMobileShowRoom(false)}
                  className="lg:hidden inline-flex items-center gap-1.5 text-xs font-semibold text-[#1A3147] hover:text-[#C25B3A] min-h-[36px] cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Todas as conversas ({allThreads.length})
                </button>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-base sm:text-lg font-bold text-[#142333]">
                        {isActiveOwner ? activeThread.proposerName : activeThread.targetOwnerName}
                      </h2>
                      <span className="text-xs text-[#526273]">
                        ({isActiveOwner ? 'Interessado' : 'Anunciante'})
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-[#526273] inline-flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-[#1A3147]" />
                      {activeThread.meetupPreference}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <StatusBadge status={activeThread.status} />
                    {activeThread.status === 'pendente' && (
                      <>
                        {isActiveOwner ? (
                          <>
                            <button
                              type="button"
                              disabled={updatingStatus}
                              onClick={() => handleThreadStatus('recusada')}
                              className="px-3 py-1.5 text-xs font-semibold text-[#526273] hover:text-[#142333] bg-white border border-[#DFE4EA] rounded-lg cursor-pointer disabled:opacity-50"
                            >
                              Recusar
                            </button>
                            <button
                              type="button"
                              disabled={updatingStatus}
                              onClick={() => handleThreadStatus('aceita')}
                              className="px-3 py-1.5 text-xs font-semibold text-white bg-[#1E6B4B] hover:bg-[#165339] rounded-lg cursor-pointer disabled:opacity-50"
                            >
                              Aceitar troca
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            disabled={updatingStatus}
                            onClick={() => handleThreadStatus('cancelada')}
                            className="px-3 py-1.5 text-xs font-semibold text-[#C25B3A] bg-white border border-[#DFE4EA] hover:bg-[#EEF1F4] rounded-lg cursor-pointer disabled:opacity-50"
                          >
                            Cancelar proposta
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Swap Item Comparison Strip */}
                <div className="flex flex-col sm:flex-row sm:items-center gap-2 bg-white border border-[#DFE4EA] rounded-lg px-3.5 py-2.5 text-xs">
                  <span className="font-semibold text-[#142333] truncate">
                    {activeThread.offeredItemTitle}
                    <span className="font-normal text-[#526273]">
                      {' '}
                      ({CONDITION_LABELS[activeThread.offeredItemCondition]})
                    </span>
                  </span>
                  <ArrowLeftRight className="w-3.5 h-3.5 text-[#C25B3A] shrink-0" />
                  <span className="font-semibold text-[#1A3147] truncate">
                    {activeThread.targetItemTitle}
                  </span>
                </div>
              </div>

              {/* Rule 5 Safety Hint */}
              <div className="px-5 py-2.5 bg-[#EEF1F4]/60 border-b border-[#DFE4EA] flex items-center gap-2 text-xs text-[#526273]">
                <ShieldCheck className="w-4 h-4 text-[#1A3147] shrink-0" />
                <span>
                  Peça descrição detalhada, mais fotos e um vídeo do item antes de confirmar o
                  encontro.
                </span>
              </div>

              {/* Messages Stream */}
              <div className="flex-1 p-5 space-y-3 max-h-[380px] overflow-y-auto bg-white">
                {/* Initial Proposal Message Bubble */}
                <div
                  className={`max-w-[85%] p-3.5 rounded-xl text-sm ${
                    activeThread.proposerId === user.uid
                      ? 'bg-[#1A3147] text-white ml-auto'
                      : 'bg-[#F7F8FA] border border-[#DFE4EA] text-[#142333] mr-auto'
                  }`}
                >
                  <div className="flex items-center justify-between gap-4 mb-1">
                    <span
                      className={`text-[11px] font-semibold ${
                        activeThread.proposerId === user.uid ? 'text-white/80' : 'text-[#526273]'
                      }`}
                    >
                      {activeThread.proposerName} · Proposta inicial
                    </span>
                    <span
                      className={`text-[11px] tabular-nums ${
                        activeThread.proposerId === user.uid ? 'text-white/65' : 'text-[#526273]'
                      }`}
                    >
                      {formatMessageTime(activeThread.createdAt)}
                    </span>
                  </div>
                  <p className="leading-relaxed whitespace-pre-wrap">{activeThread.message}</p>
                </div>

                {/* Live Subcollection Messages */}
                {messages.map((msg) => {
                  const isMine = msg.senderId === user.uid;
                  return (
                    <div
                      key={msg.id}
                      className={`max-w-[85%] p-3.5 rounded-xl text-sm ${
                        isMine
                          ? 'bg-[#1A3147] text-white ml-auto'
                          : 'bg-[#F7F8FA] border border-[#DFE4EA] text-[#142333] mr-auto'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-4 mb-1">
                        <span
                          className={`text-[11px] font-semibold ${
                            isMine ? 'text-white/80' : 'text-[#526273]'
                          }`}
                        >
                          {msg.senderName}
                        </span>
                        <span
                          className={`text-[11px] tabular-nums ${
                            isMine ? 'text-white/65' : 'text-[#526273]'
                          }`}
                        >
                          {formatMessageTime(msg.createdAt)}
                        </span>
                      </div>
                      <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Message Composer Footer */}
              <div className="p-3.5 sm:p-4 border-t border-[#DFE4EA] bg-[#F7F8FA] space-y-2.5">
                {canSendInActive ? (
                  <>
                    <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar sm:flex-wrap pb-0.5">
                      {QUICK_PROMPTS.map((prompt) => (
                        <button
                          key={prompt}
                          type="button"
                          onClick={() => setDraftText(prompt)}
                          className="px-2.5 py-1.5 min-h-[34px] text-[11px] font-medium text-[#1A3147] bg-white border border-[#DFE4EA] hover:border-[#1A3147] rounded-md transition-colors whitespace-nowrap sm:whitespace-normal shrink-0 cursor-pointer"
                        >
                          {prompt}
                        </button>
                      ))}
                    </div>

                    <form onSubmit={handleSendMessage} className="flex gap-2">
                      <input
                        type="text"
                        value={draftText}
                        maxLength={FIELD_LIMITS.chatMessage.max}
                        onChange={(e) => setDraftText(e.target.value)}
                        placeholder="Escreva sua mensagem..."
                        className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                      />
                      <button
                        type="submit"
                        disabled={sendingMessage || draftText.trim().length === 0}
                        className="inline-flex items-center justify-center gap-1.5 min-h-[44px] px-4 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <Send className="w-4 h-4" />
                        <span className="hidden sm:inline">Enviar</span>
                      </button>
                    </form>
                  </>
                ) : (
                  <p className="text-xs text-[#526273] text-center py-1">
                    Esta negociação foi encerrada e não aceita novas mensagens.
                  </p>
                )}
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center p-10 text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-[#EEF1F4] text-[#1A3147] flex items-center justify-center">
                <MessageSquare className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-display text-lg font-bold text-[#142333]">
                  Selecione uma conversa ou inicie uma nova negociação
                </h2>
                <p className="mt-1 text-sm text-[#526273] max-w-md mx-auto">
                  Todas as suas tratativas de troca ficam organizadas aqui para combinar detalhes
                  com a outra parte interessada.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Iniciar conversa de troca
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
