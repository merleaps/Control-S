import {
  ChevronRight,
  MapPin,
  MessageSquare,
  Package,
  Search,
  Star,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { getInitials, type DirectoryTrader } from '../lib/traderDirectory';

interface ChatUsersDirectoryViewProps {
  traders: DirectoryTrader[];
  activeChatCount: number;
  onSelectTrader: (trader: DirectoryTrader) => void;
  onOpenDirectChatRoom: () => void;
}

function StarRatingDisplay({ rating }: { rating: number }) {
  const rounded = Math.round(rating);
  return (
    <div
      className="inline-flex items-center gap-1"
      aria-label={`Reputação ${rating.toFixed(1).replace('.', ',')} de 5 estrelas`}
    >
      <div className="flex items-center gap-0.5 text-[#D97706]">
        {Array.from({ length: 5 }).map((_, idx) => (
          <Star
            key={idx}
            className={`w-4 h-4 ${
              idx < rounded ? 'fill-[#D97706] text-[#D97706]' : 'text-[#DFE4EA]'
            }`}
          />
        ))}
      </div>
      <span className="ml-1 text-sm font-bold text-[#142333] tabular-nums">
        {rating.toFixed(1).replace('.', ',')}
      </span>
    </div>
  );
}

export function ChatUsersDirectoryView({
  traders,
  activeChatCount,
  onSelectTrader,
  onOpenDirectChatRoom,
}: ChatUsersDirectoryViewProps) {
  const [searchQuery, setSearchQuery] = useState('');

  const filteredTraders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return traders;
    return traders.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.city.toLowerCase().includes(q) ||
        t.state.toLowerCase().includes(q) ||
        t.specialty.toLowerCase().includes(q)
    );
  }, [traders, searchQuery]);

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 pb-20 space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-5 border-b border-[#DFE4EA]">
        <div>
          <p className="text-xs font-semibold text-[#C25B3A] mb-1">
            Chat e negociação direta
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#142333]">
            Usuários da Feira do Rolo
          </h1>
          <p className="mt-1.5 text-sm text-[#526273] max-w-2xl">
            Selecione um usuário abaixo para abrir o perfil completo, visualizar a localização no
            mapa, calcular a distância até você e consultar seu catálogo de itens anunciados.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenDirectChatRoom}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold text-[#1A3147] bg-white border border-[#DFE4EA] hover:border-[#1A3147] hover:bg-[#EEF1F4] rounded-lg transition-colors whitespace-nowrap self-start sm:self-auto cursor-pointer"
        >
          <MessageSquare className="w-4 h-4 text-[#C25B3A]" />
          <span>Minhas conversas</span>
          {activeChatCount > 0 && (
            <span className="inline-flex items-center justify-center min-w-5 h-5 px-1.5 text-[11px] font-bold bg-[#C25B3A] text-white rounded-md tabular-nums">
              {activeChatCount}
            </span>
          )}
        </button>
      </div>

      {/* Search & Counter Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#526273] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Buscar usuário por nome, cidade ou interesse..."
            className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
          />
        </div>

        <div className="inline-flex items-center gap-2 text-xs font-medium text-[#526273]">
          <Users className="w-4 h-4 text-[#1A3147]" />
          <span className="tabular-nums">
            {filteredTraders.length}{' '}
            {filteredTraders.length === 1 ? 'usuário disponível' : 'usuários disponíveis'}
          </span>
        </div>
      </div>

      {/* Users List with Star Reputation */}
      {filteredTraders.length === 0 ? (
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-[#142333]">Nenhum usuário encontrado</p>
          <p className="text-sm text-[#526273]">
            Tente limpar a busca ou procurar por outra cidade.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden divide-y divide-[#EEF1F4]">
          {/* Table-like Column Header (Desktop) */}
          <div className="hidden md:grid md:grid-cols-12 gap-4 px-5 py-3 bg-[#F7F8FA] text-[11px] font-semibold uppercase tracking-wider text-[#526273]">
            <div className="col-span-5">Usuário e localização</div>
            <div className="col-span-4">Status de reputação</div>
            <div className="col-span-3 text-right">Perfil e mapa</div>
          </div>

          {filteredTraders.map((trader) => (
            <button
              key={trader.id}
              type="button"
              onClick={() => onSelectTrader(trader)}
              className="w-full text-left px-5 py-4 hover:bg-[#F7F8FA] transition-colors grid grid-cols-1 md:grid-cols-12 gap-4 items-center group cursor-pointer"
            >
              {/* User Info */}
              <div className="md:col-span-5 flex items-center gap-3.5 min-w-0">
                <div className="w-11 h-11 rounded-lg bg-[#1A3147] text-white font-display font-bold text-sm flex items-center justify-center shrink-0">
                  {getInitials(trader.name)}
                </div>
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-bold text-[#142333] group-hover:text-[#C25B3A] transition-colors truncate">
                      {trader.name}
                    </span>
                    {trader.activeThreadsCount > 0 && (
                      <span className="text-[11px] font-semibold text-[#C25B3A] bg-[#C25B3A]/10 px-2 py-0.5 rounded-md">
                        {trader.activeThreadsCount}{' '}
                        {trader.activeThreadsCount === 1 ? 'chat ativo' : 'chats ativos'}
                      </span>
                    )}
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526273]">
                    <span className="inline-flex items-center gap-1 font-medium text-[#1A3147]">
                      <MapPin className="w-3.5 h-3.5 text-[#C25B3A] shrink-0" />
                      {trader.city} / {trader.state}
                    </span>
                    <span className="truncate">{trader.specialty}</span>
                  </div>
                </div>
              </div>

              {/* Reputation Stars Status */}
              <div className="md:col-span-4 flex flex-col gap-1">
                <StarRatingDisplay rating={trader.rating} />
                <p className="text-xs text-[#526273] tabular-nums">
                  {trader.completedTrades}{' '}
                  {trader.completedTrades === 1 ? 'troca concluída' : 'trocas concluídas'} ·{' '}
                  <span className="font-medium text-[#1E6B4B]">{trader.positiveFeedbackRate}</span>
                </p>
              </div>

              {/* Right Action */}
              <div className="md:col-span-3 flex items-center justify-between md:justify-end gap-3">
                <span className="inline-flex items-center gap-1.5 text-xs text-[#526273]">
                  <Package className="w-3.5 h-3.5 text-[#1A3147]" />
                  {trader.items.length} {trader.items.length === 1 ? 'item' : 'itens'}
                </span>
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#1A3147] group-hover:text-[#C25B3A] transition-colors whitespace-nowrap">
                  Ver perfil
                  <ChevronRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
