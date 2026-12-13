import { Award, CheckCircle2, MapPin, ShieldCheck, Star } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { COMMUNITY_REPUTATION } from '../data/showcaseItems';
import { loadUserProfile } from '../lib/firestoreService';
import type { TradeItem, TradeProposal, UserProfile } from '../types/feira';

interface ReputacaoViewProps {
  user: User | null;
  myItems: TradeItem[];
  receivedProposals: TradeProposal[];
  sentProposals: TradeProposal[];
  catalogItems: TradeItem[];
  onSignIn: () => void;
  onSelectItem: (item: TradeItem) => void;
}

const SIMULATED_REPUTATION = {
  rating: 5.0,
  totalReviews: 10,
  completedTrades: 10,
  acceptedProposals: 3,
  activeListings: 4,
  positiveRate: '100% positivas',
  recentFeedback: [
    {
      author: 'Henrique M.',
      item: 'Parafusadeira 20V Brushless',
      comment: 'Item exatamente como nas fotos e no vídeo enviado no chat. Encontro pontual no metrô.',
    },
    {
      author: 'Camila Rocha',
      item: 'Monitor IPS 27"',
      comment: 'Negociação rápida, equipamento testado na hora e em perfeito estado. Recomendo!',
    },
    {
      author: 'Rafael Nogueira',
      item: 'Interface de Áudio USB',
      comment: 'Comunicação super transparente desde a proposta até a conclusão da troca.',
    },
  ],
} as const;

function StarRow({ rating, size = 'md' }: { rating: number; size?: 'sm' | 'md' }) {
  const iconClass = size === 'sm' ? 'w-3.5 h-3.5' : 'w-4 h-4';
  const fullStars = Math.round(rating);
  return (
    <span
      className="inline-flex items-center gap-0.5"
      aria-label={`Avaliação ${rating.toFixed(1).replace('.', ',')} de 5 estrelas`}
    >
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={`${iconClass} ${
            n <= fullStars
              ? 'fill-[#D49545] text-[#D49545]'
              : 'fill-transparent text-[#CBD4DE]'
          }`}
        />
      ))}
    </span>
  );
}

export function ReputacaoView({
  user,
  myItems,
  receivedProposals,
  sentProposals,
  catalogItems,
  onSignIn,
  onSelectItem,
}: ReputacaoViewProps) {
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [simulating, setSimulating] = useState(true);

  useEffect(() => {
    if (!user) {
      setProfile(null);
      return;
    }
    let active = true;
    void loadUserProfile(user.uid)
      .then((loaded) => {
        if (active) setProfile(loaded);
      })
      .catch(() => {
        // Keep fallback displayName from Firebase Auth
      });
    return () => {
      active = false;
    };
  }, [user]);

  const realCompletedTrades = myItems.filter((i) => i.status === 'trocado').length;
  const realAcceptedProposals = [...receivedProposals, ...sentProposals].filter(
    (p) => p.status === 'aceita'
  ).length;
  const realActiveListings = myItems.filter((i) => i.status !== 'trocado').length;

  const completedTrades = simulating ? SIMULATED_REPUTATION.completedTrades : realCompletedTrades;
  const acceptedProposals = simulating ? SIMULATED_REPUTATION.acceptedProposals : realAcceptedProposals;
  const activeListings = simulating ? SIMULATED_REPUTATION.activeListings : realActiveListings;
  const rating = simulating ? SIMULATED_REPUTATION.rating : realCompletedTrades > 0 ? 5.0 : 0;

  const displayName =
    profile?.displayName?.trim() || user?.displayName?.trim() || 'Seu Cadastro';
  const displayLocation =
    profile?.city && profile?.state ? `${profile.city}, ${profile.state}` : null;

  const userLevel =
    completedTrades >= 10
      ? 'Trocador Destaque · 5 Estrelas'
      : completedTrades >= 5
        ? 'Trocador Experiente'
        : completedTrades >= 1
          ? 'Trocador Verificado'
          : 'Iniciante na Feira';

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 pb-20 space-y-12">
      <div className="pb-6 border-b border-[#DFE4EA]">
        <p className="text-xs font-semibold text-[#C25B3A] mb-2">Confiança na comunidade</p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#142333]">
          Reputação de trocadores
        </h1>
        <p className="mt-2 text-sm sm:text-base text-[#526273] max-w-2xl leading-relaxed">
          Na Feira do Rolo, a reputação nasce da transparência: descrever o estado real dos itens,
          cumprir o combinado e registrar trocas concluídas.
        </p>
      </div>

      {/* User's Own Reputation Overview */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 sm:p-8">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#EEF1F4]">
          <div className="flex items-start sm:items-center gap-3.5">
            <div className="w-11 h-11 rounded-lg bg-[#1A3147] text-[#D49545] flex items-center justify-center shrink-0">
              <Award className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
                <h2 className="font-display text-xl font-bold text-[#142333]">
                  {displayName}
                </h2>
                {simulating && (
                  <span className="text-xs font-semibold text-[#C25B3A]">
                    · Simulação ativa
                  </span>
                )}
              </div>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#526273]">
                {rating > 0 ? (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#142333] tabular-nums">
                    <StarRow rating={rating} />
                    <span>{rating.toFixed(1).replace('.', ',')}</span>
                    <span className="font-normal text-[#526273]">
                      ({completedTrades} {completedTrades === 1 ? 'avaliação' : 'avaliações'})
                    </span>
                  </span>
                ) : (
                  <span>Sem avaliações registradas ainda</span>
                )}
                <span aria-hidden="true">·</span>
                <span>{userLevel}</span>
                {displayLocation && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      {displayLocation}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setSimulating((prev) => !prev)}
              className="px-4 py-2 text-xs font-semibold text-[#1A3147] bg-[#EEF1F4] hover:bg-[#DFE4EA] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
            >
              {simulating ? 'Ver dados reais da conta' : 'Simular reputação 5★'}
            </button>

            {!user && (
              <button
                type="button"
                onClick={onSignIn}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                Entrar com Google
              </button>
            )}
          </div>
        </div>

        {/* Reputation Metric Cards */}
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-6">
          <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-5">
            <p className="text-xs text-[#526273]">Anúncios finalizados</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#1A3147] tabular-nums">
              {completedTrades}
            </p>
            <p className="mt-1 text-xs text-[#526273]">Trocas concluídas com sucesso</p>
          </div>

          <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-5">
            <p className="text-xs text-[#526273]">Propostas aceitas</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#1A3147] tabular-nums">
              {acceptedProposals}
            </p>
            <p className="mt-1 text-xs text-[#526273]">Acordos firmados entre trocadores</p>
          </div>

          <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-5">
            <p className="text-xs text-[#526273]">Itens ativos na vitrine</p>
            <p className="mt-1 font-display text-3xl font-bold text-[#1A3147] tabular-nums">
              {activeListings}
            </p>
            <p className="mt-1 text-xs text-[#526273]">Disponíveis ou em negociação</p>
          </div>
        </div>

        {/* Recent 5-Star Feedback Preview when Simulating */}
        {simulating && (
          <div className="mt-6 pt-6 border-t border-[#EEF1F4]">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <p className="text-xs font-semibold text-[#142333]">
                Avaliações recentes de trocas finalizadas
              </p>
              <span className="text-xs font-medium text-[#1E6B4B]">
                {SIMULATED_REPUTATION.positiveRate} · Trocas verificadas
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {SIMULATED_REPUTATION.recentFeedback.map((review) => (
                <div
                  key={review.author}
                  className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-4 space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#142333]">{review.author}</span>
                    <StarRow rating={5} size="sm" />
                  </div>
                  <p className="text-xs text-[#526273] leading-relaxed">{review.comment}</p>
                  <p className="text-[11px] font-medium text-[#1A3147] pt-1 border-t border-[#EEF1F4]">
                    Troca: {review.item}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Community Trusted Traders Directory */}
      <div>
        <div className="mb-6">
          <h2 className="font-display text-2xl font-bold text-[#142333]">
            Trocadores ativos da comunidade
          </h2>
          <p className="mt-1 text-sm text-[#526273]">
            Participantes com histórico consistente de trocas diretas e transparência nas descrições.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {COMMUNITY_REPUTATION.map((trader) => {
            const linkedItem = catalogItems.find((i) => i.id === trader.showcaseItemId);
            return (
              <article
                key={trader.name}
                className="bg-white border border-[#DFE4EA] rounded-xl p-6 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h3 className="font-display text-base font-bold text-[#142333]">
                        {trader.name}
                      </h3>
                      <p className="mt-0.5 text-xs text-[#526273] inline-flex items-center gap-1">
                        <MapPin className="w-3.5 h-3.5" />
                        {trader.city}, {trader.state} · Desde {trader.memberSince}
                      </p>
                    </div>
                    <CheckCircle2 className="w-4 h-4 text-[#1E6B4B] shrink-0" />
                  </div>

                  <div className="mt-2.5 flex items-center gap-1.5">
                    <StarRow rating={5} size="sm" />
                    <span className="text-xs font-semibold text-[#142333] tabular-nums">5,0</span>
                  </div>

                  <p className="mt-2.5 text-sm text-[#526273] leading-relaxed">
                    {trader.specialty}
                  </p>
                </div>

                <div className="mt-5 pt-4 border-t border-[#EEF1F4] flex items-center justify-between gap-3 text-xs">
                  <span className="text-[#142333] font-medium tabular-nums">
                    {trader.completedTrades} trocas · {trader.positiveFeedbackRate}
                  </span>
                  {linkedItem && (
                    <button
                      type="button"
                      onClick={() => onSelectItem(linkedItem)}
                      className="font-semibold text-[#C25B3A] hover:text-[#1A3147] whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      Ver item →
                    </button>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </div>

      {/* Criteria Guide */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-[#1A3147] mb-4">
          <ShieldCheck className="w-5 h-5 shrink-0" />
          <h2 className="font-display text-xl font-bold text-[#142333]">
            Boas práticas que elevam sua reputação
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 text-sm text-[#526273]">
          <div>
            <p className="font-semibold text-[#142333]">Fotos reais e descrição fiel</p>
            <p className="mt-1 leading-relaxed">
              Mostre desgastes, acessórios originais e informe o valor de referência coerente com o
              mercado de usados.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#142333]">Comunicação clara nas propostas</p>
            <p className="mt-1 leading-relaxed">
              Responda propostas recebidas com agilidade e use o chat interno para alinhar horário e
              local público de teste.
            </p>
          </div>
          <div>
            <p className="font-semibold text-[#142333]">Conclusão registrada</p>
            <p className="mt-1 leading-relaxed">
              Após realizar a permuta, marque o anúncio como trocado na aba Cadastro para atualizar
              seu histórico.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
