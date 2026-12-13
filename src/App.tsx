import { onAuthStateChanged, type User } from 'firebase/auth';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminPanelView } from './components/AdminPanelView';
import { CatalogView } from './components/CatalogView';
import { ChatNegotiationView } from './components/ChatNegotiationView';
import { ChatUsersDirectoryView } from './components/ChatUsersDirectoryView';
import { Header, type ActiveTab } from './components/Header';
import { HowItWorksView } from './components/HowItWorksView';
import { ItemDetailModal } from './components/ItemDetailModal';
import { MobileBottomNav } from './components/MobileBottomNav';
import { MyItemsView } from './components/MyItemsView';
import { ProposalsView } from './components/ProposalsView';
import { PublishItemModal } from './components/PublishItemModal';
import { ReputacaoView } from './components/ReputacaoView';
import { SouzaLogo } from './components/SouzaLogo';
import { TraderProfileView } from './components/TraderProfileView';
import { UserRegistrationModal } from './components/UserRegistrationModal';
import { SHOWCASE_ITEMS } from './data/showcaseItems';
import { auth, signInWithGoogle, signOutUser } from './lib/firebase';
import {
  fetchPublicCatalogItems,
  subscribeToReceivedProposals,
  subscribeToSentProposals,
  subscribeToSiteConfig,
  subscribeToUserItems,
} from './lib/firestoreService';
import { GMP_QUOTA_EVENT } from './lib/mapsQuota';
import {
  DEFAULT_SITE_CONFIG,
  applySiteConfigThemeToDocument,
  type SiteConfig,
} from './lib/siteConfig';
import { buildTraderDirectory, type DirectoryTrader } from './lib/traderDirectory';
import type { TradeItem, TradeProposal } from './types/feira';

type FeiraSubTab = 'vitrine' | 'cadastro' | 'propostas' | 'reputacao';
type ChatViewMode = 'directory' | 'profile' | 'room';

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('inicio');
  const [feiraSubTab, setFeiraSubTab] = useState<FeiraSubTab>('vitrine');

  const [firestoreItems, setFirestoreItems] = useState<TradeItem[]>([]);
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [myItems, setMyItems] = useState<TradeItem[]>([]);
  const [receivedProposals, setReceivedProposals] = useState<TradeProposal[]>([]);
  const [sentProposals, setSentProposals] = useState<TradeProposal[]>([]);

  const [selectedItem, setSelectedItem] = useState<TradeItem | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [registrationOpen, setRegistrationOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<TradeItem | null>(null);
  const [chatViewMode, setChatViewMode] = useState<ChatViewMode>('directory');
  const [selectedTraderId, setSelectedTraderId] = useState<string | null>(null);
  const [chatInitialProposalId, setChatInitialProposalId] = useState<string | null>(null);
  const [chatInitialTargetItem, setChatInitialTargetItem] = useState<TradeItem | null>(null);
  const [chatInitialOfferedOwnItemId, setChatInitialOfferedOwnItemId] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [savedSiteConfig, setSavedSiteConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [previewSiteConfig, setPreviewSiteConfig] = useState<SiteConfig | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const effectiveSiteConfig = previewSiteConfig ?? savedSiteConfig;

  const [defaultCity, setDefaultCity] = useState('São Paulo');
  const [defaultState, setDefaultState] = useState('SP');

  const notify = useCallback((message: string) => {
    setToast(message);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toast]);

  // Listen for Google Maps Platform Demo Key quota exceeded events
  useEffect(() => {
    const onQuotaExceeded = () => setMapsQuotaExceeded(true);
    window.addEventListener(GMP_QUOTA_EVENT, onQuotaExceeded);
    return () => window.removeEventListener(GMP_QUOTA_EVENT, onQuotaExceeded);
  }, []);

  // Subscribe to persistent site-wide interface configuration
  useEffect(() => {
    const unsub = subscribeToSiteConfig(setSavedSiteConfig);
    return unsub;
  }, []);

  // Apply dynamic theme CSS variables whenever saved or preview config changes
  useEffect(() => {
    applySiteConfigThemeToDocument(effectiveSiteConfig);
  }, [effectiveSiteConfig]);

  // Auth Readiness Gate
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  // One-time / refreshable public catalog fetch
  const refreshCatalog = useCallback(async () => {
    setCatalogLoading(true);
    try {
      const liveItems = await fetchPublicCatalogItems();
      setFirestoreItems(liveItems);
    } catch (err) {
      console.error('Erro ao carregar catálogo:', err);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshCatalog();
  }, [refreshCatalog]);

  // Live subscriptions gated strictly on authReady & user.uid
  const uid = user?.uid ?? null;
  useEffect(() => {
    if (!authReady || !uid) {
      setMyItems([]);
      setReceivedProposals([]);
      setSentProposals([]);
      return;
    }

    const unsubMyItems = subscribeToUserItems(uid, setMyItems);
    const unsubReceived = subscribeToReceivedProposals(uid, setReceivedProposals);
    const unsubSent = subscribeToSentProposals(uid, setSentProposals);

    return () => {
      unsubMyItems();
      unsubReceived();
      unsubSent();
    };
  }, [authReady, uid]);

  const catalogItems = useMemo(() => {
    const liveIds = new Set(firestoreItems.map((i) => i.id));
    const curated = SHOWCASE_ITEMS.filter((s) => !liveIds.has(s.id));
    return [...firestoreItems, ...curated];
  }, [firestoreItems]);

  const pendingReceivedCount = useMemo(
    () => receivedProposals.filter((p) => p.status === 'pendente').length,
    [receivedProposals]
  );

  const activeChatCount = useMemo(() => {
    const ids = new Set<string>();
    for (const p of [...receivedProposals, ...sentProposals]) {
      if (p.status === 'pendente' || p.status === 'aceita') {
        ids.add(p.id);
      }
    }
    return ids.size;
  }, [receivedProposals, sentProposals]);

  const directoryTraders = useMemo(
    () => buildTraderDirectory(catalogItems, receivedProposals, sentProposals, uid),
    [catalogItems, receivedProposals, sentProposals, uid]
  );

  const selectedTrader = useMemo(
    () => directoryTraders.find((t) => t.id === selectedTraderId) ?? null,
    [directoryTraders, selectedTraderId]
  );

  const handleNavigate = useCallback((tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === 'feira') {
      setFeiraSubTab('vitrine');
    } else if (tab === 'chat') {
      setChatViewMode('directory');
      setSelectedTraderId(null);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSelectTrader = useCallback((trader: DirectoryTrader) => {
    setSelectedTraderId(trader.id);
    setChatViewMode('profile');
    setActiveTab('chat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleOpenChatWithItem = useCallback(
    (item: TradeItem | null, offeredOwnItemId: string | null = null) => {
      setChatInitialProposalId(null);
      setChatInitialTargetItem(item);
      setChatInitialOfferedOwnItemId(offeredOwnItemId);
      setChatViewMode('room');
      setActiveTab('chat');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    []
  );

  const handleOpenChatProposal = useCallback((proposalId: string) => {
    setChatInitialTargetItem(null);
    setChatInitialOfferedOwnItemId(null);
    setChatInitialProposalId(proposalId);
    setChatViewMode('room');
    setActiveTab('chat');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleClearChatInitialSelection = useCallback(() => {
    setChatInitialProposalId(null);
    setChatInitialTargetItem(null);
    setChatInitialOfferedOwnItemId(null);
  }, []);

  const handleSignIn = useCallback(async () => {
    try {
      await signInWithGoogle();
      notify('Login realizado com sucesso.');
    } catch (err) {
      if (err instanceof Error && !err.message.includes('popup-closed-by-user')) {
        notify('Não foi possível concluir o login com Google.');
      }
    }
  }, [notify]);

  const handleSignOut = useCallback(async () => {
    try {
      await signOutUser();
      setActiveTab('inicio');
      notify('Você saiu da sua conta.');
    } catch {
      notify('Erro ao sair da conta.');
    }
  }, [notify]);

  const handleOpenPublish = useCallback(() => {
    setEditingItem(null);
    setPublishOpen(true);
  }, []);

  const handleEditItem = useCallback((item: TradeItem) => {
    setEditingItem(item);
    setPublishOpen(true);
  }, []);

  const handleProfileCityChange = useCallback((city: string, state: string) => {
    setDefaultCity(city);
    setDefaultState(state);
  }, []);

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[#F7F8FA] text-[#142333] overflow-x-clip">
      {mapsQuotaExceeded && (
        <div
          role="alert"
          className="sticky top-0 z-50 bg-amber-50 border-b border-amber-300 text-amber-950 px-4 py-3 text-xs sm:text-sm"
        >
          <div className="max-w-[1200px] mx-auto flex items-center justify-between gap-4">
            <p>
              <strong>Map quota reached.</strong> This app is using a free Google Maps demo key,
              which has reached its daily request limit. Try again tomorrow, or switch to a personal
              Google Maps API key to remove this limit.{' '}
              <a
                href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
                target="_blank"
                rel="noopener noreferrer"
                className="underline font-semibold hover:text-amber-800"
              >
                Learn more
              </a>
            </p>
            <button
              type="button"
              onClick={() => setMapsQuotaExceeded(false)}
              className="text-xs font-semibold px-2 py-1 rounded hover:bg-amber-200/60 shrink-0 cursor-pointer"
              aria-label="Fechar aviso de cota"
            >
              Fechar
            </button>
          </div>
        </div>
      )}

      <Header
        activeTab={activeTab}
        onNavigate={handleNavigate}
        onOpenPublish={handleOpenPublish}
        onOpenRegistration={() => setRegistrationOpen(true)}
        activeChatCount={activeChatCount}
        user={user}
        siteConfig={effectiveSiteConfig}
      />

      <main className="flex-1">
        {activeTab === 'inicio' && (
          <CatalogView
            items={catalogItems}
            loading={catalogLoading}
            onSelectItem={setSelectedItem}
            onOpenPublish={handleOpenPublish}
            onGoHowItWorks={() => setActiveTab('como-funciona')}
            showHero
            siteConfig={effectiveSiteConfig}
          />
        )}

        {activeTab === 'como-funciona' && (
          <HowItWorksView
            onOpenPublish={handleOpenPublish}
            onGoCatalog={() => {
              setActiveTab('inicio');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            siteConfig={effectiveSiteConfig}
          />
        )}

        {activeTab === 'feira' && (
          <div>
            {/* Workspace Toolbar for Feira do Rolo Sub-sections */}
            <div className="bg-white border-b border-[#DFE4EA]">
              <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-4 overflow-x-auto no-scrollbar">
                <div
                  className="inline-flex items-center gap-1 p-1 bg-[#EEF1F4] rounded-lg shrink-0"
                  role="tablist"
                  aria-label="Seções da Feira do Rolo"
                >
                  {(
                    [
                      { id: 'vitrine', label: 'Vitrine de Trocas' },
                      { id: 'cadastro', label: 'Cadastro e Meus Itens' },
                      {
                        id: 'propostas',
                        label:
                          pendingReceivedCount > 0
                            ? `Propostas (${pendingReceivedCount})`
                            : 'Propostas',
                      },
                      { id: 'reputacao', label: 'Reputação' },
                    ] as const
                  ).map((sub) => (
                    <button
                      key={sub.id}
                      type="button"
                      role="tab"
                      aria-selected={feiraSubTab === sub.id}
                      onClick={() => setFeiraSubTab(sub.id)}
                      className={`px-3.5 py-2 min-h-[40px] text-xs font-semibold rounded-md transition-colors whitespace-nowrap tabular-nums cursor-pointer ${
                        feiraSubTab === sub.id
                          ? 'bg-white text-[#142333] shadow-xs'
                          : 'text-[#526273] hover:text-[#142333]'
                      }`}
                    >
                      {sub.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {feiraSubTab === 'vitrine' && (
              <CatalogView
                items={catalogItems}
                loading={catalogLoading}
                onSelectItem={setSelectedItem}
                onOpenPublish={handleOpenPublish}
                onGoHowItWorks={() => setActiveTab('como-funciona')}
                showHero={false}
                siteConfig={effectiveSiteConfig}
              />
            )}

            {feiraSubTab === 'cadastro' && (
              <MyItemsView
                user={user}
                myItems={myItems}
                onSignIn={handleSignIn}
                onSignOut={handleSignOut}
                onOpenPublish={handleOpenPublish}
                onEditItem={handleEditItem}
                onNotify={notify}
                onProfileCityChange={handleProfileCityChange}
              />
            )}

            {feiraSubTab === 'propostas' && (
              <ProposalsView
                user={user}
                receivedProposals={receivedProposals}
                sentProposals={sentProposals}
                onSignIn={handleSignIn}
                onGoCatalog={() => setFeiraSubTab('vitrine')}
                onOpenChatRoom={handleOpenChatProposal}
                onNotify={notify}
              />
            )}

            {feiraSubTab === 'reputacao' && (
              <ReputacaoView
                user={user}
                myItems={myItems}
                receivedProposals={receivedProposals}
                sentProposals={sentProposals}
                catalogItems={catalogItems}
                onSignIn={handleSignIn}
                onSelectItem={setSelectedItem}
              />
            )}
          </div>
        )}

        {activeTab === 'chat' && chatViewMode === 'directory' && (
          <ChatUsersDirectoryView
            traders={directoryTraders}
            activeChatCount={activeChatCount}
            onSelectTrader={handleSelectTrader}
            onOpenDirectChatRoom={() => {
              setChatViewMode('room');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        )}

        {activeTab === 'chat' && chatViewMode === 'profile' && selectedTrader && (
          <TraderProfileView
            trader={selectedTrader}
            user={user}
            myItems={myItems}
            onBackToUsers={() => {
              setChatViewMode('directory');
              setSelectedTraderId(null);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onStartChatWithTrader={(targetItem, offeredOwnItemId) =>
              handleOpenChatWithItem(targetItem, offeredOwnItemId ?? null)
            }
            onOpenExistingThread={handleOpenChatProposal}
            onSelectItem={setSelectedItem}
            onOpenPublish={handleOpenPublish}
            onSignIn={handleSignIn}
          />
        )}

        {activeTab === 'chat' &&
          (chatViewMode === 'room' || (chatViewMode === 'profile' && !selectedTrader)) && (
            <ChatNegotiationView
              user={user}
              receivedProposals={receivedProposals}
              sentProposals={sentProposals}
              catalogItems={catalogItems}
              myItems={myItems}
              initialProposalId={chatInitialProposalId}
              initialTargetItem={chatInitialTargetItem}
              initialOfferedOwnItemId={chatInitialOfferedOwnItemId}
              onClearInitialSelection={handleClearChatInitialSelection}
              onBackToUsers={() => {
                setChatViewMode('directory');
                setSelectedTraderId(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onSignIn={handleSignIn}
              onGoCatalog={() => {
                setActiveTab('inicio');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              onNotify={notify}
            />
          )}

        {activeTab === 'admin' && (
          <AdminPanelView
            user={user}
            savedConfig={savedSiteConfig}
            onPreviewConfig={setPreviewSiteConfig}
            onSignIn={handleSignIn}
            onSignOut={handleSignOut}
            onGoHome={() => handleNavigate('inicio')}
            onNotify={notify}
          />
        )}
      </main>

      {/* Clean Editorial Footer */}
      <footer className="bg-white border-t border-[#DFE4EA] pb-20 lg:pb-0">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-6 py-8 sm:py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 sm:gap-4">
            <SouzaLogo className="h-11 sm:h-14" />
            <p className="text-xs text-[#526273] max-w-xs">
              {effectiveSiteConfig.footerTagline}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-x-5 gap-y-2.5 text-xs text-[#526273]">
            <button
              type="button"
              onClick={() => handleNavigate('inicio')}
              className="hover:text-[#1A3147] transition-colors cursor-pointer"
            >
              {effectiveSiteConfig.navInicioLabel}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('como-funciona')}
              className="hover:text-[#1A3147] transition-colors cursor-pointer"
            >
              {effectiveSiteConfig.navComoFuncionaLabel}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('feira')}
              className="hover:text-[#1A3147] transition-colors cursor-pointer"
            >
              {effectiveSiteConfig.navFeiraLabel}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('chat')}
              className="hover:text-[#1A3147] transition-colors cursor-pointer"
            >
              Chat de Negociação
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('admin')}
              className="hover:text-[#1A3147] font-semibold transition-colors cursor-pointer"
            >
              Admin
            </button>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <ItemDetailModal
        item={selectedItem}
        onClose={() => setSelectedItem(null)}
        user={user}
        userItems={myItems}
        onSignIn={handleSignIn}
        onEditOwnItem={handleEditItem}
        onOpenChatWithItem={handleOpenChatWithItem}
        onOpenChatProposal={handleOpenChatProposal}
        onProposalSubmitted={() => notify('Proposta de troca registrada!')}
      />

      <PublishItemModal
        open={publishOpen}
        editingItem={editingItem}
        userItems={myItems}
        announcedItems={catalogItems}
        onSelectEditingItem={setEditingItem}
        onClose={() => {
          setPublishOpen(false);
          setEditingItem(null);
        }}
        user={user}
        defaultCity={defaultCity}
        defaultState={defaultState}
        onSignIn={handleSignIn}
        onSaved={() => {
          void refreshCatalog();
          notify(editingItem ? 'Anúncio atualizado com sucesso.' : 'Item publicado na vitrine de trocas!');
        }}
      />

      <UserRegistrationModal
        open={registrationOpen}
        onClose={() => setRegistrationOpen(false)}
        user={user}
        onSignOut={handleSignOut}
        onSaved={(city, state) => {
          handleProfileCityChange(city, state);
          notify('Cadastro de usuário salvo com sucesso!');
        }}
      />

      {/* Mobile Thumb-Zone Bottom Navigation */}
      <MobileBottomNav
        activeTab={activeTab}
        activeChatCount={activeChatCount}
        pendingProposalsCount={pendingReceivedCount}
        isSignedIn={Boolean(user)}
        onNavigate={handleNavigate}
        onOpenPublish={handleOpenPublish}
        onOpenRegistration={() => setRegistrationOpen(true)}
      />

      {/* Accessible Status Toast */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 bg-[#1A3147] text-white text-sm font-medium px-4 py-3 rounded-lg shadow-lg sm:max-w-sm text-center sm:text-left"
        >
          {toast}
        </div>
      )}
    </div>
  );
}
