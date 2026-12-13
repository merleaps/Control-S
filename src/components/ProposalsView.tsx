import {
  ArrowLeftRight,
  CheckCircle2,
  Clock,
  MessageSquare,
  Send,
  XCircle,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  CONDITION_LABELS,
  FIELD_LIMITS,
  PROPOSAL_STATUS_LABELS,
  type ProposalStatus,
} from '../lib/validation';
import {
  sendProposalMessage,
  subscribeToProposalMessages,
  updateProposalStatus,
} from '../lib/firestoreService';
import type { ProposalMessage, TradeProposal } from '../types/feira';

interface ProposalsViewProps {
  user: User | null;
  receivedProposals: TradeProposal[];
  sentProposals: TradeProposal[];
  onSignIn: () => void;
  onGoCatalog: () => void;
  onOpenChatRoom: (proposalId: string) => void;
  onNotify: (msg: string) => void;
}

function StatusLabel({ status }: { status: ProposalStatus }) {
  if (status === 'aceita') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E6B4B]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        {PROPOSAL_STATUS_LABELS[status]}
      </span>
    );
  }
  if (status === 'pendente') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#A1681F]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        {PROPOSAL_STATUS_LABELS[status]}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#526273]">
      <XCircle className="w-3.5 h-3.5 shrink-0" />
      {PROPOSAL_STATUS_LABELS[status]}
    </span>
  );
}

function ProposalChatThread({
  proposal,
  user,
  onNotify,
}: {
  proposal: TradeProposal;
  user: User;
  onNotify: (msg: string) => void;
}) {
  const [messages, setMessages] = useState<ProposalMessage[]>([]);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    const unsub = subscribeToProposalMessages(proposal.id, setMessages);
    return unsub;
  }, [proposal.id]);

  const canSend = proposal.status === 'pendente' || proposal.status === 'aceita';

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = text.trim();
    if (!trimmed || !canSend) return;
    setSending(true);
    try {
      await sendProposalMessage(
        proposal.id,
        user.displayName || 'Participante da Feira',
        trimmed
      );
      setText('');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao enviar mensagem.');
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="mt-5 pt-5 border-t border-[#DFE4EA] space-y-4">
      <div className="space-y-2.5 max-h-60 overflow-y-auto pr-1">
        {messages.length === 0 ? (
          <p className="text-xs text-[#526273]">
            Nenhuma mensagem ainda. Combine o local público de encontro e o teste dos itens aqui.
          </p>
        ) : (
          messages.map((msg) => {
            const isMine = msg.senderId === user.uid;
            return (
              <div
                key={msg.id}
                className={`p-3 rounded-lg text-sm ${
                  isMine
                    ? 'bg-[#1A3147] text-white ml-8'
                    : 'bg-[#F7F8FA] border border-[#DFE4EA] text-[#142333] mr-8'
                }`}
              >
                <p
                  className={`text-[11px] font-semibold mb-1 ${
                    isMine ? 'text-white/75' : 'text-[#526273]'
                  }`}
                >
                  {msg.senderName}
                </p>
                <p className="leading-relaxed whitespace-pre-wrap">{msg.text}</p>
              </div>
            );
          })
        )}
      </div>

      {canSend ? (
        <form onSubmit={handleSend} className="flex gap-2">
          <input
            type="text"
            value={text}
            maxLength={FIELD_LIMITS.chatMessage.max}
            onChange={(e) => setText(e.target.value)}
            placeholder="Escreva uma mensagem para combinar a troca..."
            className="flex-1 px-3.5 py-2 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
          />
          <button
            type="submit"
            disabled={sending || text.trim().length === 0}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Send className="w-4 h-4" />
            Enviar
          </button>
        </form>
      ) : (
        <p className="text-xs text-[#526273]">
          Esta negociação foi encerrada e não aceita novas mensagens.
        </p>
      )}
    </div>
  );
}

export function ProposalsView({
  user,
  receivedProposals,
  sentProposals,
  onSignIn,
  onGoCatalog,
  onOpenChatRoom,
  onNotify,
}: ProposalsViewProps) {
  const [box, setBox] = useState<'recebidas' | 'enviadas'>('recebidas');
  const [openChatId, setOpenChatId] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  if (!user) {
    return (
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-xl mx-auto bg-white border border-[#DFE4EA] rounded-xl p-10 text-center">
          <h1 className="font-display text-2xl font-bold text-[#142333]">
            Suas propostas de troca
          </h1>
          <p className="mt-3 text-sm text-[#526273] leading-relaxed">
            Entre com sua conta Google para visualizar propostas recebidas nos seus anúncios,
            acompanhar propostas enviadas e conversar para combinar o encontro.
          </p>
          <button
            type="button"
            onClick={onSignIn}
            className="mt-6 px-6 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
          >
            Entrar com Google
          </button>
        </div>
      </section>
    );
  }

  const activeList = box === 'recebidas' ? receivedProposals : sentProposals;

  const handleStatusChange = async (
    proposalId: string,
    status: Exclude<ProposalStatus, 'pendente'>
  ) => {
    setBusyId(proposalId);
    try {
      await updateProposalStatus(proposalId, status);
      const label =
        status === 'aceita'
          ? 'Proposta aceita! Use as mensagens para combinar a entrega.'
          : status === 'recusada'
            ? 'Proposta recusada.'
            : 'Proposta cancelada.';
      onNotify(label);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar proposta.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 pb-20 space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DFE4EA]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#142333]">Propostas de troca</h1>
          <p className="mt-1 text-sm text-[#526273]">
            Negocie permutas diretas, aceite ofertas compatíveis e combine a entrega pelo chat.
          </p>
        </div>

        <div className="inline-flex p-1 bg-[#EEF1F4] rounded-lg self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setBox('recebidas')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              box === 'recebidas'
                ? 'bg-white text-[#142333] shadow-xs'
                : 'text-[#526273] hover:text-[#142333]'
            }`}
          >
            Recebidas ({receivedProposals.length})
          </button>
          <button
            type="button"
            onClick={() => setBox('enviadas')}
            className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
              box === 'enviadas'
                ? 'bg-white text-[#142333] shadow-xs'
                : 'text-[#526273] hover:text-[#142333]'
            }`}
          >
            Enviadas ({sentProposals.length})
          </button>
        </div>
      </div>

      {activeList.length === 0 ? (
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-12 text-center">
          <p className="font-display text-lg font-bold text-[#142333]">
            {box === 'recebidas'
              ? 'Nenhuma proposta recebida ainda'
              : 'Você ainda não enviou propostas de troca'}
          </p>
          <p className="mt-2 text-sm text-[#526273] max-w-md mx-auto">
            {box === 'recebidas'
              ? 'Quando outros participantes tiverem interesse em trocar pelos seus objetos anunciados, as propostas aparecerão aqui.'
              : 'Explore o catálogo da Feira do Rolo e clique em qualquer item para enviar sua primeira oferta de troca.'}
          </p>
          <button
            type="button"
            onClick={onGoCatalog}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
          >
            Ir para o catálogo
          </button>
        </div>
      ) : (
        <div className="space-y-5">
          {activeList.map((prop) => {
            const isReceived = box === 'recebidas';
            const isExpanded = openChatId === prop.id;
            const isBusy = busyId === prop.id;

            return (
              <article
                key={prop.id}
                className="bg-white border border-[#DFE4EA] rounded-xl p-6"
              >
                <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[#EEF1F4]">
                  <div className="text-xs text-[#526273]">
                    {isReceived ? (
                      <span>
                        Proposta de <strong className="text-[#142333]">{prop.proposerName}</strong>
                      </span>
                    ) : (
                      <span>
                        Enviada para{' '}
                        <strong className="text-[#142333]">{prop.targetOwnerName}</strong>
                      </span>
                    )}
                    <span className="mx-2" aria-hidden="true">·</span>
                    <span>{prop.meetupPreference}</span>
                  </div>
                  <StatusLabel status={prop.status} />
                </div>

                {/* Swap Pair Comparison */}
                <div className="mt-4 grid grid-cols-1 md:grid-cols-11 gap-4 items-center">
                  <div className="md:col-span-5 bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-4">
                    <p className="text-xs text-[#526273]">Item oferecido na troca</p>
                    <p className="mt-1 font-display text-base font-bold text-[#142333]">
                      {prop.offeredItemTitle}
                    </p>
                    <p className="mt-1 text-xs text-[#526273]">
                      Estado: {CONDITION_LABELS[prop.offeredItemCondition]}
                    </p>
                  </div>

                  <div className="md:col-span-1 flex justify-center text-[#C25B3A]">
                    <ArrowLeftRight className="w-5 h-5" />
                  </div>

                  <div className="md:col-span-5 bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-4">
                    <p className="text-xs text-[#526273]">Item desejado</p>
                    <p className="mt-1 font-display text-base font-bold text-[#142333]">
                      {prop.targetItemTitle}
                    </p>
                    <p className="mt-1 text-xs text-[#526273]">
                      Anunciante: {prop.targetOwnerName}
                    </p>
                  </div>
                </div>

                <p className="mt-4 text-sm text-[#526273] leading-relaxed">
                  “{prop.message}”
                </p>

                <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onOpenChatRoom(prop.id)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                      Abrir no espaço de chat
                    </button>
                    <button
                      type="button"
                      onClick={() => setOpenChatId(isExpanded ? null : prop.id)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-semibold text-[#1A3147] bg-[#EEF1F4] hover:bg-[#DFE4EA] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                    >
                      {isExpanded ? 'Ocultar prévia' : 'Ver mensagens aqui'}
                    </button>
                  </div>

                  {prop.status === 'pendente' && (
                    <div className="flex items-center gap-2">
                      {isReceived ? (
                        <>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(prop.id, 'recusada')}
                            className="px-4 py-2 text-xs font-semibold text-[#526273] hover:text-[#142333] border border-[#DFE4EA] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Recusar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleStatusChange(prop.id, 'aceita')}
                            className="px-4 py-2 text-xs font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                          >
                            Aceitar troca
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handleStatusChange(prop.id, 'cancelada')}
                          className="px-4 py-2 text-xs font-semibold text-[#C25B3A] hover:bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
                        >
                          Cancelar proposta
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {isExpanded && (
                  <ProposalChatThread proposal={prop} user={user} onNotify={onNotify} />
                )}
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
