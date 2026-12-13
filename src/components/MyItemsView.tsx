import { CheckCircle2, Edit3, LogOut, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BRAZIL_STATES,
  CATEGORY_LABELS,
  CONDITION_LABELS,
  FIELD_LIMITS,
  ITEM_STATUS_LABELS,
  formatBRLValue,
  type ItemStatus,
} from '../lib/validation';
import {
  deleteTradeItem,
  loadPrivateContact,
  loadUserProfile,
  savePrivateContact,
  saveUserProfile,
  updateTradeItemStatus,
} from '../lib/firestoreService';
import type { TradeItem, TradePreference } from '../types/feira';
import { ItemImage } from './ItemImage';

interface MyItemsViewProps {
  user: User | null;
  myItems: TradeItem[];
  onSignIn: () => void;
  onSignOut: () => void;
  onOpenPublish: () => void;
  onEditItem: (item: TradeItem) => void;
  onNotify: (msg: string) => void;
  onProfileCityChange: (city: string, state: string) => void;
}

export function MyItemsView({
  user,
  myItems,
  onSignIn,
  onSignOut,
  onOpenPublish,
  onEditItem,
  onNotify,
  onProfileCityChange,
}: MyItemsViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmTradedId, setConfirmTradedId] = useState<string | null>(null);

  // Public trader profile state
  const [profileExists, setProfileExists] = useState(false);
  const [displayName, setDisplayName] = useState('');
  const [city, setCity] = useState('São Paulo');
  const [state, setState] = useState('SP');
  const [bio, setBio] = useState('');
  const [interest, setInterest] = useState('');
  const [tradePreference, setTradePreference] = useState<TradePreference>('trocas');

  // Private contact state (isolated subcollection)
  const [contactExists, setContactExists] = useState(false);
  const [whatsapp, setWhatsapp] = useState('');
  const [cep, setCep] = useState('');
  const [preferredNeighborhood, setPreferredNeighborhood] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const load = async () => {
      try {
        const [prof, priv] = await Promise.all([
          loadUserProfile(user.uid),
          loadPrivateContact(user.uid),
        ]);
        if (!active) return;
        if (prof) {
          setProfileExists(true);
          setDisplayName(prof.displayName);
          setCity(prof.city);
          setState(prof.state);
          setBio(prof.bio);
          setInterest(prof.interest ?? '');
          setTradePreference(prof.tradePreference ?? 'trocas');
          onProfileCityChange(prof.city, prof.state);
        } else {
          setProfileExists(false);
          setDisplayName(user.displayName || 'Participante da Feira');
        }
        if (priv) {
          setContactExists(true);
          setWhatsapp(priv.whatsapp);
          setCep(priv.cep ?? '');
          setPreferredNeighborhood(priv.preferredNeighborhood);
        } else {
          setContactExists(false);
        }
      } catch (err) {
        console.error(err);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [user, onProfileCityChange]);

  if (!user) {
    return (
      <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-16">
        <div className="max-w-xl mx-auto bg-white border border-[#DFE4EA] rounded-xl p-10 text-center">
          <h1 className="font-display text-2xl font-bold text-[#142333]">
            Cadastro de participante
          </h1>
          <p className="mt-3 text-sm text-[#526273] leading-relaxed">
            Entre com sua conta Google para concluir seu cadastro, publicar objetos e equipamentos
            usados para troca e gerenciar seus anúncios.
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

  const handleStatusChange = async (itemId: string, nextStatus: ItemStatus) => {
    setBusyId(itemId);
    try {
      await updateTradeItemStatus(itemId, nextStatus);
      setConfirmTradedId(null);
      onNotify(
        nextStatus === 'trocado'
          ? 'Item marcado como trocado com sucesso!'
          : `Status atualizado para ${ITEM_STATUS_LABELS[nextStatus]}.`
      );
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao atualizar status.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (itemId: string) => {
    setBusyId(itemId);
    try {
      await deleteTradeItem(itemId);
      setConfirmDeleteId(null);
      onNotify('Anúncio removido.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao excluir anúncio.');
    } finally {
      setBusyId(null);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await Promise.all([
        saveUserProfile(
          user.uid,
          { displayName, city, state, bio, interest, tradePreference },
          profileExists
        ),
        savePrivateContact(
          user.uid,
          {
            email: user.email || 'contato@feiradorolo.local',
            whatsapp,
            cep,
            preferredNeighborhood,
          },
          contactExists
        ),
      ]);
      setProfileExists(true);
      setContactExists(true);
      onProfileCityChange(city, state);
      onNotify('Perfil de trocador salvo.');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Não foi possível salvar seu perfil.');
    } finally {
      setSavingProfile(false);
    }
  };

  return (
    <section className="max-w-[1200px] mx-auto px-4 sm:px-6 py-10 pb-20 space-y-12">
      {/* Header Row */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-6 border-b border-[#DFE4EA]">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#142333]">Cadastro e meus itens</h1>
          <p className="mt-1 text-sm text-[#526273]">
            Conectado como {user.displayName || user.email}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onOpenPublish}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#C25B3A] hover:bg-[#A64B2E] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Novo anúncio
          </button>
          <button
            type="button"
            onClick={onSignOut}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-[#526273] hover:text-[#142333] bg-white border border-[#DFE4EA] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            Sair
          </button>
        </div>
      </div>

      {/* User's Trade Listings */}
      {myItems.length === 0 ? (
        <div className="bg-white border border-[#DFE4EA] rounded-xl p-12 text-center">
          <p className="font-display text-xl font-bold text-[#142333]">
            Você ainda não anunciou nenhum objeto usado
          </p>
          <p className="mt-2 text-sm text-[#526273] max-w-md mx-auto">
            Publique ferramentas, eletrônicos, instrumentos ou equipamentos parados em casa e
            comece a receber propostas de troca direta.
          </p>
          <button
            type="button"
            onClick={onOpenPublish}
            className="mt-6 px-5 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors cursor-pointer"
          >
            Publicar primeiro item
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {myItems.map((item) => {
            const isTraded = item.status === 'trocado';
            const isBusy = busyId === item.id;
            return (
              <article
                key={item.id}
                className="bg-white border border-[#DFE4EA] rounded-xl overflow-hidden flex flex-col"
              >
                <div className="relative aspect-[4/3] w-full bg-[#EEF1F4] overflow-hidden">
                  <ItemImage src={item.imageUrl} alt={item.title} category={item.category} />
                  <span className="absolute top-3 right-3 px-3 py-1 text-xs font-semibold text-white bg-[#1A3147]/95 rounded-lg tabular-nums">
                    Ref. {formatBRLValue(item.estimatedValue)}
                  </span>
                  <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/50 to-transparent pt-8 pb-2.5 px-3.5">
                    <p className="text-xs text-white/95 line-clamp-2 leading-snug">
                      {item.description}
                    </p>
                  </div>
                </div>
                <div className="p-5 flex-1 flex flex-col justify-between space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-[#526273]">
                        {CATEGORY_LABELS[item.category]} · {CONDITION_LABELS[item.condition]}
                      </span>
                      <span
                        className={`font-semibold ${
                          isTraded ? 'text-[#1E6B4B]' : 'text-[#1A3147]'
                        }`}
                      >
                        {ITEM_STATUS_LABELS[item.status]}
                      </span>
                    </div>

                    <h2 className="mt-2 font-display text-base font-bold text-[#142333] line-clamp-2">
                      {item.title}
                    </h2>
                    <p className="mt-2 text-xs text-[#526273] line-clamp-2">
                      Aceita na troca: <span className="text-[#142333]">{item.wantedInTrade}</span>
                    </p>
                  </div>

                  {isTraded ? (
                    <div className="pt-3 border-t border-[#EEF1F4] flex items-center gap-2 text-xs font-medium text-[#1E6B4B]">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      Troca concluída e registrada no histórico
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-[#EEF1F4] space-y-2.5">
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => onEditItem(item)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#1A3147] bg-[#EEF1F4] hover:bg-[#DFE4EA] rounded-lg transition-colors cursor-pointer"
                        >
                          <Edit3 className="w-3.5 h-3.5" />
                          Editar
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() =>
                            handleStatusChange(
                              item.id,
                              item.status === 'disponivel' ? 'em_negociacao' : 'disponivel'
                            )
                          }
                          className="flex-1 px-3 py-2 text-xs font-semibold text-[#142333] border border-[#DFE4EA] hover:border-[#1A3147] rounded-lg transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {item.status === 'disponivel' ? 'Pausar em rolo' : 'Reativar'}
                        </button>
                      </div>

                      {confirmTradedId === item.id ? (
                        <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-3 space-y-2">
                          <p className="text-xs text-[#142333] font-medium">
                            Confirmar troca concluída? Essa ação encerra o anúncio definitivamente.
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleStatusChange(item.id, 'trocado')}
                              className="flex-1 py-1.5 text-xs font-semibold text-white bg-[#1E6B4B] rounded-md cursor-pointer"
                            >
                              Sim, foi trocado
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmTradedId(null)}
                              className="px-3 py-1.5 text-xs font-medium text-[#526273] cursor-pointer"
                            >
                              Voltar
                            </button>
                          </div>
                        </div>
                      ) : confirmDeleteId === item.id ? (
                        <div className="bg-[#F7F8FA] border border-[#DFE4EA] rounded-lg p-3 space-y-2">
                          <p className="text-xs text-[#142333] font-medium">
                            Remover este anúncio da vitrine?
                          </p>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => handleDelete(item.id)}
                              className="flex-1 py-1.5 text-xs font-semibold text-white bg-[#C25B3A] rounded-md cursor-pointer"
                            >
                              Excluir
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="px-3 py-1.5 text-xs font-medium text-[#526273] cursor-pointer"
                            >
                              Voltar
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-between gap-2 pt-1">
                          <button
                            type="button"
                            onClick={() => setConfirmTradedId(item.id)}
                            className="text-xs font-semibold text-[#1E6B4B] hover:underline cursor-pointer"
                          >
                            Marcar como trocado
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(item.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#526273] hover:text-[#C25B3A] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Excluir
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Trader Profile & Isolated Private Preferences */}
      <div className="bg-white border border-[#DFE4EA] rounded-xl p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 pb-6 border-b border-[#DFE4EA]">
          <div>
            <h2 className="font-display text-xl font-bold text-[#142333]">
              Perfil de trocador e preferências
            </h2>
            <p className="mt-1 text-sm text-[#526273]">
              Sua cidade padrão preenche novos anúncios automaticamente. Dados privados ficam
              visíveis apenas para você.
            </p>
          </div>
          <ShieldCheck className="w-5 h-5 text-[#1A3147] shrink-0" />
        </div>

        <form onSubmit={handleSaveProfile} className="mt-6 grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold text-[#1A3147]">Informações públicas</p>
            <div>
              <label htmlFor="prof-name" className="block text-xs font-semibold text-[#142333] mb-1.5">
                Nome exibido nos anúncios
              </label>
              <input
                id="prof-name"
                type="text"
                required
                minLength={FIELD_LIMITS.ownerName.min}
                maxLength={FIELD_LIMITS.ownerName.max}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label htmlFor="prof-city" className="block text-xs font-semibold text-[#142333] mb-1.5">
                  Cidade
                </label>
                <input
                  id="prof-city"
                  type="text"
                  required
                  minLength={FIELD_LIMITS.city.min}
                  maxLength={FIELD_LIMITS.city.max}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                />
              </div>
              <div>
                <label htmlFor="prof-state" className="block text-xs font-semibold text-[#142333] mb-1.5">
                  UF
                </label>
                <select
                  id="prof-state"
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
                >
                  {BRAZIL_STATES.map((uf) => (
                    <option key={uf} value={uf}>
                      {uf}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="prof-bio" className="block text-xs font-semibold text-[#142333] mb-1.5">
                O que você costuma colecionar ou trocar
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                maxLength={FIELD_LIMITS.bioMax}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Ex.: Curto ferramentas elétricas, câmeras antigas e equipamentos de café."
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none resize-none"
              />
            </div>
          </div>

          <div className="space-y-4">
            <p className="text-xs font-semibold text-[#1A3147]">
              Preferências privadas (somente você visualiza)
            </p>
            <div>
              <label htmlFor="priv-whatsapp" className="block text-xs font-semibold text-[#142333] mb-1.5">
                WhatsApp / Telefone de referência (opcional)
              </label>
              <input
                id="priv-whatsapp"
                type="text"
                maxLength={FIELD_LIMITS.whatsappMax}
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(11) 99999-9999"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
              />
            </div>

            <div>
              <label htmlFor="priv-spot" className="block text-xs font-semibold text-[#142333] mb-1.5">
                Local público preferido para trocas presenciais
              </label>
              <input
                id="priv-spot"
                type="text"
                maxLength={FIELD_LIMITS.neighborhoodMax}
                value={preferredNeighborhood}
                onChange={(e) => setPreferredNeighborhood(e.target.value)}
                placeholder="Ex.: Shopping perto do metrô, praça central"
                className="w-full px-3.5 py-2.5 text-sm bg-white border border-[#DFE4EA] rounded-lg text-[#142333] focus:border-[#1A3147] focus:outline-none"
              />
            </div>

            <div className="pt-4">
              <button
                type="submit"
                disabled={savingProfile}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
              >
                {savingProfile ? 'Salvando...' : 'Salvar perfil'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </section>
  );
}
