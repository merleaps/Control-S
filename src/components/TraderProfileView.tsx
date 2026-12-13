import {
  ArrowLeft,
  ArrowLeftRight,
  Calendar,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  ShieldCheck,
  Star,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { getInitials, type DirectoryTrader } from '../lib/traderDirectory';
import {
  CATEGORY_LABELS,
  CONDITION_LABELS,
  DELIVERY_LABELS,
  ITEM_STATUS_LABELS,
} from '../lib/validation';
import type { TradeItem } from '../types/feira';
import { TraderLocationMap } from './TraderLocationMap';

interface TraderProfileViewProps {
  trader: DirectoryTrader;
  user: User | null;
  myItems: TradeItem[];
  onBackToUsers: () => void;
  onStartChatWithTrader: (targetItem: TradeItem | null, offeredOwnItemId?: string | null) => void;
  onOpenExistingThread: (proposalId: string) => void;
  onSelectItem: (item: TradeItem) => void;
  onOpenPublish: () => void;
  onSignIn: () => void;
}

const BRL_FORMATTER = new Intl.NumberFormat('pt-BR', {
  style: 'currency',
  currency: 'BRL',
  maximumFractionDigits: 0,
});

export function TraderProfileView({
  trader,
  user,
  myItems,
  onBackToUsers,
  onStartChatWithTrader,
  onOpenExistingThread,
  onSelectItem,
  onOpenPublish,
  onSignIn,
}: TraderProfileViewProps) {
  const primaryTraderItem = trader.items[0] ?? null;
  const roundedStars = Math.round(trader.rating);

  const handlePrimaryChatClick = () => {
    if (trader.activeThreadId) {
      onOpenExistingThread(trader.activeThreadId);
    } else {
      onStartChatWithTrader(primaryTraderItem, null);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 pb-20 space-y-8">
      {/* Top Back Navigation */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button
          type="button"
          onClick={onBackToUsers}
          className="inline-flex items-center gap-2 text-xs sm:text-sm font-semibold text-[#1A3147] hover:text-[#C25B3A] transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          Voltar para lista de usuários
        </button>

        <span className="text-xs text-[#526273]">Perfil do negociador</span>
      </div>

      {/* Trader Profile Header Card */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="flex flex-col sm:flex-row sm:items-center gap-4 min-w-0">
          <div className="w-16 h-16 rounded-xl bg-[#1A3147] text-white font-display font-bold text-xl flex items-center justify-center shrink-0">
            {getInitials(trader.name)}
          </div>

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142333]">
                {trader.name}
              </h1>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E6B4B] bg-[#1E6B4B]/10 px-2.5 py-0.5 rounded-md">
                <ShieldCheck className="w-3.5 h-3.5" />
                {trader.positiveFeedbackRate}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs sm:text-sm text-[#526273]">
              <span className="inline-flex items-center gap-1 font-medium text-[#1A3147]">
                <MapPin className="w-4 h-4 text-[#C25B3A]" />
                {trader.city} / {trader.state}
              </span>
              <span className="inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-[#1A3147]" />
                Na feira desde {trader.memberSince}
              </span>
              <span>{trader.specialty}</span>
            </div>

            {/* Star Reputation Strip */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <div
                className="inline-flex items-center gap-1"
                aria-label={`Reputação ${trader.rating.toFixed(1).replace('.', ',')} de 5 estrelas`}
              >
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    className={`w-4 h-4 ${
                      idx < roundedStars ? 'fill-[#D97706] text-[#D97706]' : 'text-[#DFE4EA]'
                    }`}
                  />
                ))}
                <span className="ml-1 text-sm font-bold text-[#142333] tabular-nums">
                  {trader.rating.toFixed(1).replace('.', ',')}
                </span>
              </div>
              <span className="text-xs text-[#526273] tabular-nums">
                {trader.completedTrades}{' '}
                {trader.completedTrades === 1 ? 'troca finalizada' : 'trocas finalizadas'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0 w-full lg:w-auto">
          <button
            type="button"
            onClick={handlePrimaryChatClick}
            className="w-full lg:w-auto min-h-[46px] inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors cursor-pointer"
          >
            <MessageSquare className="w-4 h-4" />
            {trader.activeThreadId ? 'Abrir conversa ativa' : `Conversar com ${trader.name}`}
          </button>
        </div>
      </div>

      {/* Location Map & Distance Relative to Current User */}
      <TraderLocationMap
        traderName={trader.name}
        traderCity={trader.city}
        traderState={trader.state}
      />

      {/* Catalog of ALL items YOU are announcing */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-[#DFE4EA]">
          <div>
            <p className="text-xs font-semibold text-[#C25B3A] mb-1">
              Seu catálogo para troca
            </p>
            <h2 className="font-display text-xl sm:text-2xl font-bold text-[#142333]">
              Todos os itens que você está anunciando ({myItems.length})
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#526273]">
              Escolha qualquer item do seu catálogo abaixo para oferecer diretamente na negociação
              com {trader.name}.
            </p>
          </div>

          <button
            type="button"
            onClick={onOpenPublish}
            className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            Anunciar novo item
          </button>
        </div>

        {!user ? (
          <div className="bg-white border border-[#DFE4EA] rounded-xl p-8 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#EEF1F4] text-[#1A3147] flex items-center justify-center mx-auto">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#142333]">
                Entre para exibir seus itens anunciados
              </h3>
              <p className="mt-1 text-sm text-[#526273] max-w-md mx-auto">
                Faça login com sua conta Google para listar aqui todos os objetos que você publicou
                e oferecê-los para {trader.name}.
              </p>
            </div>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
            >
              Entrar com Google
            </button>
          </div>
        ) : myItems.length === 0 ? (
          <div className="bg-white border border-[#DFE4EA] rounded-xl p-8 text-center space-y-4">
            <div className="w-11 h-11 rounded-xl bg-[#EEF1F4] text-[#1A3147] flex items-center justify-center mx-auto">
              <Package className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-[#142333]">
                Você ainda não tem itens anunciados
              </h3>
              <p className="mt-1 text-sm text-[#526273] max-w-md mx-auto">
                Anuncie seus objetos usados para que eles apareçam aqui e fiquem prontos para propor
                trocas com {trader.name}.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPublish}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Anunciar meu primeiro item
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {myItems.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden flex flex-col hover:border-[#1A3147]/40 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="aspect-[4/3] w-full bg-[#EEF1F4] overflow-hidden relative block cursor-pointer group"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    loading="lazy"
                  />
                  <span
                    className={`absolute top-2.5 left-2.5 px-2.5 py-1 text-[11px] font-semibold rounded-md ${
                      item.status === 'disponivel'
                        ? 'bg-[#1E6B4B] text-white'
                        : item.status === 'em_negociacao'
                          ? 'bg-[#A1681F] text-white'
                          : 'bg-[#142333] text-white'
                    }`}
                  >
                    {ITEM_STATUS_LABELS[item.status]}
                  </span>
                </button>

                <div className="p-4 flex-1 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#526273]">
                    <span>
                      {CATEGORY_LABELS[item.category]} · {CONDITION_LABELS[item.condition]}
                    </span>
                    {typeof item.estimatedValue === 'number' && item.estimatedValue > 0 && (
                      <span className="text-[#1A3147] tabular-nums">
                        Ref. {BRL_FORMATTER.format(item.estimatedValue)}
                      </span>
                    )}
                  </div>

                  <h3 className="font-display text-base font-bold text-[#142333] line-clamp-2">
                    {item.title}
                  </h3>

                  <p className="text-xs text-[#526273] line-clamp-2 flex-1">
                    {item.description}
                  </p>

                  <div className="pt-2 border-t border-[#EEF1F4] space-y-2">
                    <p className="text-[11px] text-[#526273] truncate">
                      <span className="font-semibold text-[#142333]">Aceita: </span>
                      {item.wantedInTrade}
                    </p>
                    <p className="text-[11px] text-[#526273]">
                      <span className="font-semibold text-[#142333]">Entrega: </span>
                      {DELIVERY_LABELS[item.deliveryMode]} · {item.city}/{item.state}
                    </p>
                  </div>

                  {item.status !== 'trocado' && (
                    <button
                      type="button"
                      onClick={() => onStartChatWithTrader(primaryTraderItem, item.id)}
                      className="mt-1 w-full inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      Oferecer este item para {trader.name}
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>

      {/* Trader's Own Announced Items */}
      {trader.items.length > 0 && (
        <div className="space-y-4 pt-2">
          <div className="pb-3 border-b border-[#DFE4EA]">
            <p className="text-xs font-semibold text-[#526273] mb-1">
              Vitrine de {trader.name}
            </p>
            <h2 className="font-display text-lg sm:text-xl font-bold text-[#142333]">
              Itens anunciados por {trader.name} ({trader.items.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {trader.items.map((item) => (
              <article
                key={item.id}
                className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden flex flex-col hover:border-[#C25B3A]/50 transition-colors"
              >
                <button
                  type="button"
                  onClick={() => onSelectItem(item)}
                  className="aspect-[4/3] w-full bg-[#EEF1F4] overflow-hidden block cursor-pointer group"
                >
                  <img
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    loading="lazy"
                  />
                </button>
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#526273]">
                    <span>
                      {CATEGORY_LABELS[item.category]} · {CONDITION_LABELS[item.condition]}
                    </span>
                    {typeof item.estimatedValue === 'number' && item.estimatedValue > 0 && (
                      <span className="text-[#1A3147] tabular-nums">
                        Ref. {BRL_FORMATTER.format(item.estimatedValue)}
                      </span>
                    )}
                  </div>
                  <h3 className="font-display text-base font-bold text-[#142333] line-clamp-2">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#526273] line-clamp-2 flex-1">
                    Aceita na troca: {item.wantedInTrade}
                  </p>
                  <div className="flex items-center gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => onSelectItem(item)}
                      className="flex-1 px-3 py-2 text-xs font-semibold text-[#1A3147] bg-[#F7F8FA] border border-[#DFE4EA] hover:border-[#1A3147] rounded-lg transition-colors cursor-pointer"
                    >
                      Ver detalhes
                    </button>
                    <button
                      type="button"
                      onClick={() => onStartChatWithTrader(item, null)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Negociar
                    </button>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
