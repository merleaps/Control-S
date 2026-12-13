import { Menu, MessageSquare, ShieldCheck, X } from 'lucide-react';
import { useState } from 'react';
import type { User } from 'firebase/auth';
import { isAdminUser, type SiteConfig } from '../lib/siteConfig';
import { SouzaLogo } from './SouzaLogo';

export type ActiveTab = 'inicio' | 'como-funciona' | 'feira' | 'chat' | 'admin';

interface HeaderProps {
  activeTab: ActiveTab;
  onNavigate: (tab: ActiveTab) => void;
  onOpenPublish: () => void;
  onOpenRegistration: () => void;
  activeChatCount?: number;
  user: User | null;
  siteConfig: SiteConfig;
}

export function Header({
  activeTab,
  onNavigate,
  onOpenPublish,
  onOpenRegistration,
  activeChatCount = 0,
  user,
  siteConfig,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const userIsAdmin = isAdminUser(user);

  const navItems: { id: 'inicio' | 'como-funciona' | 'feira'; label: string }[] = [
    { id: 'inicio', label: siteConfig.navInicioLabel },
    { id: 'como-funciona', label: siteConfig.navComoFuncionaLabel },
    { id: 'feira', label: siteConfig.navFeiraLabel },
  ];

  const logoHeightClass =
    siteConfig.logoSize === 'compact'
      ? 'h-9 sm:h-12 lg:h-14'
      : siteConfig.logoSize === 'large'
        ? 'h-11 sm:h-16 lg:h-[84px]'
        : 'h-10 sm:h-14 lg:h-[72px]';

  const handleNavClick = (tab: ActiveTab) => {
    onNavigate(tab);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      {siteConfig.announcementEnabled && siteConfig.announcementText.trim() !== '' && (
        <div className="bg-[#1A3147] text-white text-xs sm:text-sm font-medium text-center px-4 py-2">
          {siteConfig.announcementText}
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-sm border-b border-[#DFE4EA]">
        <div className="max-w-[1200px] mx-auto px-3 sm:px-6 h-14 sm:h-20 lg:h-24 flex items-center justify-between gap-2 sm:gap-5">
          {/* Zone 1: Animated Souza Feira do Rolo Logo */}
          <button
            type="button"
            onClick={() => handleNavClick('inicio')}
            aria-label="Souza Feira do Rolo — Voltar ao início"
            className="flex items-center shrink-0 min-h-[44px] focus-visible:outline-2 focus-visible:outline-offset-2 rounded-md cursor-pointer"
          >
            <SouzaLogo className={logoHeightClass} />
          </button>

          {/* Zone 2: Clean Single-Line Navigation Links */}
          <nav className="hidden lg:flex items-center gap-6" aria-label="Navegação principal">
            {navItems.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`text-sm font-medium transition-colors whitespace-nowrap shrink-0 py-1.5 border-b-2 cursor-pointer ${
                    isActive
                      ? 'text-[#1A3147] border-[#C25B3A] font-semibold'
                      : 'text-[#526273] border-transparent hover:text-[#1A3147] hover:border-[#DFE4EA]'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Chat + Anunciar Troca + Cadastro + Admin */}
          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleNavClick('chat')}
              aria-label="Abrir espaço de chat para negociação"
              aria-current={activeTab === 'chat' ? 'page' : undefined}
              className={`hidden sm:inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#C25B3A] text-white'
                  : 'bg-[#EEF1F4] text-[#1A3147] hover:bg-[#DFE4EA]'
              }`}
            >
              <MessageSquare className="w-4 h-4 shrink-0" />
              <span>Chat</span>
              {activeChatCount > 0 && (
                <span
                  className={`px-1.5 py-0.5 text-[11px] leading-none font-bold rounded tabular-nums ${
                    activeTab === 'chat'
                      ? 'bg-white/20 text-white'
                      : 'bg-[#C25B3A] text-white'
                  }`}
                >
                  {activeChatCount}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenPublish}
              className="px-3 sm:px-4 py-2 sm:py-2.5 min-h-[40px] sm:min-h-[42px] text-xs sm:text-sm font-semibold text-white bg-[#1A3147] hover:bg-[#122334] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {siteConfig.publishButtonLabel}
            </button>

            <button
              type="button"
              onClick={onOpenRegistration}
              className="hidden sm:inline-flex items-center px-3 sm:px-3.5 py-2.5 min-h-[42px] text-xs sm:text-sm font-semibold text-[#1A3147] bg-white border border-[#1A3147] hover:bg-[#EEF1F4] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {user ? 'Meu Cadastro' : 'Cadastrar'}
            </button>

            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              aria-label="Painel do Administrador"
              aria-current={activeTab === 'admin' ? 'page' : undefined}
              title={userIsAdmin ? 'Painel Administrador (Edilson)' : 'Login Administrador'}
              className={`hidden md:inline-flex items-center gap-1.5 px-3 py-2.5 min-h-[42px] text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-[#1A3147] text-white border-[#1A3147]'
                  : userIsAdmin
                    ? 'bg-[#1E6B4B]/10 text-[#1E6B4B] border-[#1E6B4B]/30 hover:bg-[#1E6B4B]/15'
                    : 'bg-[#F7F8FA] text-[#526273] border-[#DFE4EA] hover:text-[#1A3147] hover:border-[#1A3147]'
              }`}
            >
              <ShieldCheck className="w-4 h-4 shrink-0" />
              <span>Admin</span>
            </button>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              className="lg:hidden min-w-[44px] min-h-[44px] flex items-center justify-center text-[#1A3147] hover:bg-[#EEF1F4] rounded-lg transition-colors cursor-pointer"
              aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-[#DFE4EA] px-4 py-3 space-y-1 shadow-lg max-h-[75dvh] overflow-y-auto">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`flex items-center w-full text-left px-3.5 min-h-[44px] text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                  activeTab === item.id
                    ? 'bg-[#EEF1F4] text-[#1A3147] font-semibold'
                    : 'text-[#526273] hover:bg-[#F7F8FA] hover:text-[#1A3147]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => handleNavClick('chat')}
              className={`flex items-center justify-between w-full text-left px-3.5 min-h-[44px] text-sm font-medium rounded-lg transition-colors cursor-pointer ${
                activeTab === 'chat'
                  ? 'bg-[#EEF1F4] text-[#1A3147] font-semibold'
                  : 'text-[#526273] hover:bg-[#F7F8FA] hover:text-[#1A3147]'
              }`}
            >
              <span>Chat de Negociação</span>
              {activeChatCount > 0 && (
                <span className="px-2 py-0.5 text-xs font-semibold bg-[#C25B3A] text-white rounded tabular-nums">
                  {activeChatCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleNavClick('admin')}
              className={`flex items-center gap-2 w-full text-left px-3.5 min-h-[44px] text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                activeTab === 'admin'
                  ? 'bg-[#1A3147] text-white'
                  : 'text-[#1A3147] hover:bg-[#F7F8FA]'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>{userIsAdmin ? 'Painel Admin (Edilson)' : 'Login Administrador'}</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenRegistration();
              }}
              className="sm:hidden flex items-center w-full text-left px-3.5 min-h-[44px] text-sm font-semibold text-[#C25B3A] hover:bg-[#F7F8FA] rounded-lg cursor-pointer"
            >
              {user ? 'Meu Cadastro' : 'Cadastrar usuário'}
            </button>
          </div>
        )}
      </header>
    </>
  );
}
