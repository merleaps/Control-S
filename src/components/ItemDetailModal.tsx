import { ArrowLeftRight, CheckCircle2, MapPin, MessageSquare, Package, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  DELIVERY_LABELS,
  FIELD_LIMITS,
  ITEM_STATUS_LABELS,
  NEGOTIATION_MODES,
  VALID_CONDITIONS,
  formatBRLValue,
  type ItemCondition,
  type NegotiationMode,
} from '../lib/validation';
import { createTradeProposal } from '../lib/firestoreService';
import type { TradeItem } from '../types/feira';
import { ItemImage } from './ItemImage';

interface ItemDetailModalProps {
  item: TradeItem | null;
  onClose: () => void;
  user: User | null;
  userItems: TradeItem[];
  onSignIn: () => void;
  onEditOwnItem: (item: TradeItem) => void;
  onOpenChatWithItem: (item: TradeItem) => void;
  onOpenChatProposal: (proposalId: string) => void;
  onProposalSubmitted: () => void;
}

export function ItemDetailModal({
  item,
  onClose,
  user,
  userItems,
  onSignIn,
  onEditOwnItem,
  onOpenChatWithItem,
  onOpenChatProposal,
  onProposalSubmitted,
}: ItemDetailModalProps) {
  const availableUserItems = userItems.filter((i) => i.status !== 'trocado' && i.id !== item?.id);

  const [offerMode, setOfferMode] = useState<'meu_item' | 'descrever'>(
    availableUserItems.length > 0 ? 'meu_item' : 'descrever'
  );
  const [selectedOfferedId, setSelectedOfferedId] = useState<string>(
    availableUserItems[0]?.id ?? ''
  );
  const [customTitle, setCustomTitle] = useState('');
  const [customCondition, setCustomCondition] = useState<ItemCondition>('bom_estado');
  const [negotiationMode, setNegotiationMode] = useState<NegotiationMode>('metro');
  const [meetupDetail, setMeetupDetail] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdProposalId, setCreatedProposalId] = useState<string | null>(null);

  useEffect(() => {
    if (!item) return;
    setError(null);
    setCreatedProposalId(null);
    setMessage('');
    setCustomTitle('');
    setMeetupDetail('');
    const isNewMode = (NEGOTIATION_MODES as readonly string[]).includes(item.deliveryMode);
    setNegotiationMode(isNewMode ? (item.deliveryMode as NegotiationMode) : 'metro');
    const ownActive = userItems.filter((i) => i.status !== 'trocado' && i.id !== item.id);
    if (ownActive.length > 0) {
      setOfferMode('meu_item');
      setSelectedOfferedId(ownActive[0].id);
    } else {
      setOfferMode('descrever');
      setSelectedOfferedId('');
    }
  }, [item, userItems]);

  useEffect(() => {
    if (!item) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [item, onClose]);

  if (!item) return null;

  const isOwnItem = Boolean(user && item.ownerId === user.uid);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) {
      onSignIn();
      return;
    }

    setError(null);

    let offeredItemId = '';
    let offeredItemTitle = customTitle.trim();
    let offeredItemCondition: ItemCondition = customCondition;

    if (offerMode === 'meu_item') {
      const picked = availableUserItems.find((i) => i.id === selectedOfferedId);
      if (!picked) {
        setError('Selecione um dos seus itens anunciados ou descreva outro objeto.');
        return;
      }
      offeredItemId = picked.id;
      offeredItemTitle = picked.title;
      offeredItemCondition = picked.condition;
    }

    const modeLabel = DELIVERY_LABELS[negotiationMode];
    const cleanDetail = meetupDetail.trim();
    const formattedMeetup = (cleanDetail ? `${modeLabel} — ${cleanDetail}` : modeLabel).slice(
      0,
      FIELD_LIMITS.meetupPreference.max
    );

    setSubmitting(true);
    try {
      const proposalId = await createTradeProposal({
        proposerName: user.displayName || 'Participante da Feira',
        targetItemId: item.id,
        targetItemTitle: item.title,
        targetOwnerId: item.ownerId,
        targetOwnerName: item.ownerName,
        offeredItemId,
        offeredItemTitle,
        offeredItemCondition,
        message,
        meetupPreference: formattedMeetup,
      });
      setCreatedProposalId(proposalId);
      onProposalSubmitted();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar sua proposta.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#142333]/60 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="item-detail-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white border border-[#DFE4EA] rounded-t-2xl sm:rounded-xl max-w-4xl w-full max-h-[92dvh] overflow-y-auto sm:my-auto pb-safe">
        {/* Top Modal Bar */}
        <div className="sticky top-0 z-10 bg-white border-b border-[#DFE4EA] px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3">
          <div className="text-xs text-[#526273] truncate">
            <span className="font-semibold text-[#1A3147]">{CATEGORY_LABELS[item.category]}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{CONDITION_LABELS[item.condition]}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>{ITEM_STATUS_LABELS[item.status]}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-[#526273] hover:text-[#142333] hover:bg-[#EEF1F4] rounded-lg transition-colors cursor-pointer shrink-0 -mr-1.5"
            aria-label="Fechar detalhes"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contiguous Two-Column Content */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 p-4 sm:p-6">
          {/* Left: Photo & Specs */}
          <div className="lg:col-span-6 space-y-5">
            <div className="relative aspect-[4/3] w-full rounded-lg overflow-hidden bg-[#EEF1F4] border border-[#DFE4EA]">
              <ItemImage src={item.imageUrl} alt={item.title} category={item.category} />
              <span className="absolute top-3 right-3 px-3 py-1.5 text-xs font-semibold text-white bg-[#1A3147]/95 rounded-lg tabular-nums">
                Ref. {formatBRLValue(item.estimatedValue)}
              </span>
            </div>

            <div>
              <h2
                id="item-detail-title"
                className="font-display text-2xl font-bold text-[#142333] leading-tight"
              >
                {item.title}
              </h2>
              <p className="mt-3 text-sm text-[#526273] leading-relaxed whitespace-pre-line">
                {item.description}
              </p>
            </div>

            <dl className="pt-4 border-t border-[#DFE4EA] grid grid-cols-2 gap-4 text-sm">
              <div>
                <dt className="text-xs text-[#526273]">Anunciante</dt>
                <dd className="mt-0.5 font-medium text-[#142333]">{item.ownerName}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#526273]">Localização</dt>
                <dd className="mt-0.5 font-medium text-[#142333] inline-flex items-center gap-1">
                  <MapPin className="w-3.5 h-3.5 text-[#526273]" />
                  {item.city}, {item.state}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#526273]">Valor de referência</dt>
                <dd className="mt-0.5 font-semibold text-[#1A3147] tabular-nums">
                  {formatBRLValue(item.estimatedValue)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#526273]">Forma de negociação</dt>
                <dd className="mt-0.5 font-medium text-[#142333] inline-flex items-center gap-1">
                  <Package className="w-3.5 h-3.5 text-[#526273]" />
                  {DELIVERY_LABELS[item.deliveryMode]}
                </dd>
              </div>
            </dl>
          </div>

          {/* Right: Contiguous Barter Proposal Module */}
          <div className="lg:col-span-6 flex flex-col gap-5">
            {/* Wanted in Trade Box */}
            <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#1A3147]">
                <ArrowLeftRight className="w-4 h-4 text-[#C25B3A]" />
                <span>O que o dono procura na troca</span>
              </div>
              <p className="mt-2 text-sm font-medium text-[#142333] leading-relaxed">
                {item.wantedInTrade}
              </p>
              <p className="mt-2.5 text-xs text-[#526273]">
                Categorias de interesse:{' '}
                <span className="text-[#1A3147] font-medium">
                  {item.wantedCategories.map((c) => CATEGORY_LABELS[c]).join(' · ')}
                </span>
              </p>
            </div>

            {/* Action Area */}
            {isOwnItem ? (
              <div className="bg-white border border-[#DFE4EA] rounded-lg p-5 space-y-3">
                <p className="text-sm font-semibold text-[#142333]">Este anúncio é seu</p>
                <p className="text-sm text-[#526273]">
                  Você pode atualizar a descrição, ajustar o que aceita na troca ou marcar o item
                  como trocado em Meus Itens.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onEditOwnItem(item);
                  }}
                  className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
                >
                  Editar anúncio
                </button>
              </div>
            ) : item.status === 'trocado' ? (
              <div className="bg-[#EEF1F4] border border-[#DFE4EA] rounded-lg p-5">
                <p className="text-sm font-semibold text-[#142333]">Troca já concluída</p>
                <p className="mt-1 text-sm text-[#526273]">
                  Este item já foi trocado e não recebe mais propostas.
                </p>
              </div>
            ) : createdProposalId ? (
              <div className="bg-white border border-[#DFE4EA] rounded-lg p-6 space-y-4">
                <div className="flex items-center gap-2.5 text-[#1A3147]">
                  <CheckCircle2 className="w-5 h-5 text-[#2E7D5B] shrink-0" />
                  <h3 className="font-display text-lg font-bold">Proposta de troca enviada</h3>
                </div>
                <p className="text-sm text-[#526273] leading-relaxed">
                  Sua proposta foi registrada. Continue a negociação diretamente no{' '}
                  <strong className="text-[#142333]">Chat de Negociação</strong> para pedir fotos,
                  vídeo e combinar o encontro.
                </p>
                <div className="flex flex-col sm:flex-row gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const targetId = createdProposalId;
                      onClose();
                      onOpenChatProposal(targetId);
                    }}
                    className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors cursor-pointer"
                  >
                    <MessageSquare className="w-4 h-4" />
                    Abrir chat da negociação
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="py-2.5 px-4 text-sm font-semibold text-[#1A3147] bg-[#EEF1F4] hover:bg-[#DFE4EA] rounded-lg transition-colors cursor-pointer"
                  >
                    Voltar
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-[#142333]">
                      Propor uma troca direta
                    </h3>
                    <p className="text-xs text-[#526273] mt-0.5">
                      Apenas permuta entre objetos usados — sem valores em dinheiro.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenChatWithItem(item);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[40px] text-xs font-semibold text-[#1A3147] bg-[#EEF1F4] hover:bg-[#DFE4EA] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    Ir para o chat
                  </button>
                </div>

                {!user ? (
                  <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-5 space-y-3">
                    <p className="text-sm text-[#526273]">
                      Entre com sua conta Google para enviar propostas, acompanhar respostas e
                      combinar trocas com segurança.
                    </p>
                    <button
                      type="button"
                      onClick={onSignIn}
                      className="w-full py-2.5 px-4 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
                    >
                      Entrar com Google para propor troca
                    </button>
                  </div>
                ) : (
                  <>
                    {/* Offer Mode Segmented Switch */}
                    <div className="grid grid-cols-2 gap-1 p-1 bg-[#EEF1F4] rounded-lg">
                      <button
                        type="button"
                        onClick={() => setOfferMode('meu_item')}
                        disabled={availableUserItems.length === 0}
                        className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap truncate cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
                          offerMode === 'meu_item'
                            ? 'bg-white text-[#142333] shadow-xs'
                            : 'text-[#526273] hover:text-[#142333]'
                        }`}
                      >
                        Usar meu anúncio ({availableUserItems.length})
                      </button>
                      <button
                        type="button"
                        onClick={() => setOfferMode('descrever')}
                        className={`py-2 px-3 text-xs font-semibold rounded-md transition-colors whitespace-nowrap truncate cursor-pointer ${
                          offerMode === 'descrever'
                            ? 'bg-white text-[#142333] shadow-xs'
                            : 'text-[#526273] hover:text-[#142333]'
                        }`}
                      >
                        Descrever outro item
                      </button>
                    </div>

                    {offerMode === 'meu_item' && availableUserItems.length > 0 ? (
                      <div>
                        <label
                          htmlFor="offered-item-select"
                          className="block text-xs font-semibold text-[#142333] mb-1.5"
                        >
                          Qual item seu você oferece na troca?
                        </label>
                        <select
                          id="offered-item-select"
                          value={selectedOfferedId}
                          onChange={(e) => setSelectedOfferedId(e.target.value)}
                          className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                        >
                          {availableUserItems.map((own) => (
                            <option key={own.id} value={own.id}>
                              {own.title} ({CONDITION_LABELS[own.condition]})
                            </option>
                          ))}
                        </select>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div>
                          <label
                            htmlFor="custom-offer-title"
                            className="block text-xs font-semibold text-[#142333] mb-1.5"
                          >
                            Objeto usado que você oferece
                          </label>
                          <input
                            id="custom-offer-title"
                            type="text"
                            required
                            minLength={FIELD_LIMITS.title.min}
                            maxLength={FIELD_LIMITS.title.max}
                            value={customTitle}
                            onChange={(e) => setCustomTitle(e.target.value)}
                            placeholder="Ex.: Serra tico-tico Bosch usada com maleta"
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="custom-offer-condition"
                            className="block text-xs font-semibold text-[#142333] mb-1.5"
                          >
                            Estado do objeto oferecido
                          </label>
                          <select
                            id="custom-offer-condition"
                            value={customCondition}
                            onChange={(e) => setCustomCondition(e.target.value as ItemCondition)}
                            className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                          >
                            {VALID_CONDITIONS.map((cond) => (
                              <option key={cond} value={cond}>
                                {CONDITION_LABELS[cond]}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    )}

                    <div className="space-y-2.5">
                      <p id="proposal-negotiation-label" className="text-xs font-semibold text-[#142333]">
                        Forma de negociação (troca)
                      </p>
                      <div
                        role="radiogroup"
                        aria-labelledby="proposal-negotiation-label"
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
                        id="meetup-pref-detail"
                        type="text"
                        maxLength={90}
                        value={meetupDetail}
                        onChange={(e) => setMeetupDetail(e.target.value)}
                        placeholder="Detalhe da estação, local ou ponto de referência (opcional)"
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                      />
                    </div>

                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label
                          htmlFor="proposal-message"
                          className="text-xs font-semibold text-[#142333]"
                        >
                          Detalhes da proposta
                        </label>
                        <span className="text-xs text-[#526273] tabular-nums">
                          {message.length}/{FIELD_LIMITS.proposalMessage.max}
                        </span>
                      </div>
                      <textarea
                        id="proposal-message"
                        rows={3}
                        required
                        minLength={FIELD_LIMITS.proposalMessage.min}
                        maxLength={FIELD_LIMITS.proposalMessage.max}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder="Conte o estado real do seu item, acessórios inclusos e quando pode encontrar."
                        className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none resize-none"
                      />
                    </div>

                    {error && (
                      <p role="alert" className="text-xs font-medium text-[#C25B3A]">
                        {error}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full min-h-[48px] py-3 px-4 text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                    >
                      {submitting ? 'Enviando proposta...' : 'Enviar proposta de troca'}
                    </button>
                  </>
                )}
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
