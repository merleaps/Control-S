import { ArrowLeftRight, Home, MessageSquare, PlusCircle, UserCircle } from 'lucide-react';
import type { ActiveTab } from './Header';

interface MobileBottomNavProps {
  activeTab: ActiveTab;
  activeChatCount: number;
  pendingProposalsCount: number;
  isSignedIn: boolean;
  onNavigate: (tab: ActiveTab) => void;
  onOpenPublish: () => void;
  onOpenRegistration: () => void;
}

export function MobileBottomNav({
  activeTab,
  activeChatCount,
  pendingProposalsCount,
  isSignedIn,
  onNavigate,
  onOpenPublish,
  onOpenRegistration,
}: MobileBottomNavProps) {
  return (
    <nav
      aria-label="Navegação rápida no celular"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#DFE4EA] pb-safe"
    >
      <div className="grid grid-cols-5 items-center h-[58px] max-w-lg mx-auto px-1">
        <button
          type="button"
          onClick={() => onNavigate('inicio')}
          aria-current={activeTab === 'inicio' ? 'page' : undefined}
          className={`flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-colors cursor-pointer ${
            activeTab === 'inicio' ? 'text-[#C25B3A] font-semibold' : 'text-[#526273]'
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] leading-tight tracking-tight">Início</span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('feira')}
          aria-current={activeTab === 'feira' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-colors cursor-pointer ${
            activeTab === 'feira' ? 'text-[#C25B3A] font-semibold' : 'text-[#526273]'
          }`}
        >
          <span className="relative inline-flex">
            <ArrowLeftRight className="w-5 h-5" />
            {pendingProposalsCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-[#C25B3A] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {pendingProposalsCount}
              </span>
            )}
          </span>
          <span className="text-[10px] leading-tight tracking-tight">Feira</span>
        </button>

        <button
          type="button"
          onClick={onOpenPublish}
          aria-label="Anunciar troca"
          className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[#1A3147] cursor-pointer"
        >
          <span className="w-8 h-8 rounded-full bg-[#C25B3A] text-white flex items-center justify-center shadow-xs">
            <PlusCircle className="w-5 h-5" />
          </span>
          <span className="text-[10px] leading-tight font-semibold text-[#C25B3A] tracking-tight">
            Anunciar
          </span>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('chat')}
          aria-current={activeTab === 'chat' ? 'page' : undefined}
          className={`relative flex flex-col items-center justify-center min-h-[44px] gap-0.5 transition-colors cursor-pointer ${
            activeTab === 'chat' ? 'text-[#C25B3A] font-semibold' : 'text-[#526273]'
          }`}
        >
          <span className="relative inline-flex">
            <MessageSquare className="w-5 h-5" />
            {activeChatCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 min-w-4 h-4 px-1 rounded-full bg-[#C25B3A] text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {activeChatCount}
              </span>
            )}
          </span>
          <span className="text-[10px] leading-tight tracking-tight">Chat</span>
        </button>

        <button
          type="button"
          onClick={onOpenRegistration}
          className="flex flex-col items-center justify-center min-h-[44px] gap-0.5 text-[#526273] hover:text-[#1A3147] transition-colors cursor-pointer"
        >
          <UserCircle className="w-5 h-5" />
          <span className="text-[10px] leading-tight tracking-tight">
            {isSignedIn ? 'Conta' : 'Cadastrar'}
          </span>
        </button>
      </div>
    </nav>
  );
}
