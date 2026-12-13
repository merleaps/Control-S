import React, { useState } from 'react';
import { Download, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../lib/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'sidebar' | 'header';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'sidebar' }) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);

  // Automatically hide when already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      return;
    }
    setShowGuide(true);
  };

  // On Chromium / Android / Desktop when prompt is ready OR on iOS Safari, show install button.
  // Also allow opening the quick install guide on mobile/desktop browsers where prompt hasn't fired yet.
  const buttonLabel = isInstallable
    ? 'Instalar aplicativo'
    : isIOS
      ? 'Instalar no iPhone'
      : 'Instalar app (PWA)';

  return (
    <>
      {variant === 'header' ? (
        <button
          type="button"
          onClick={handleClick}
          title={buttonLabel}
          aria-label={buttonLabel}
          className="lg:hidden min-h-[38px] px-2.5 rounded-lg bg-[#1A3147] text-white text-xs font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Instalar</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          className="w-full min-h-[40px] px-3.5 py-2 rounded-xl bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 shrink-0" />
          <span>{buttonLabel}</span>
        </button>
      )}

      {showGuide && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pwa-install-guide-title"
          onClick={() => setShowGuide(false)}
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-white border border-[#DFE4EA] p-5 shadow-2xl space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <span className="w-9 h-9 rounded-xl bg-[#1A3147] text-white inline-flex items-center justify-center shrink-0">
                  <Smartphone className="w-4 h-4" />
                </span>
                <div>
                  <h3
                    id="pwa-install-guide-title"
                    className="text-sm font-bold text-[#142333] leading-tight"
                  >
                    Instalar Control-S no aparelho
                  </h3>
                  <p className="text-[11px] text-[#526273]">
                    Funciona em tela cheia com ícone próprio
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Fechar instruções"
                className="p-1.5 rounded-lg text-[#64748B] hover:text-[#142333] hover:bg-[#EEF1F4] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-[#142333] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#EEF1F4] text-[#142333] font-bold text-[11px] inline-flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Abra o Control-S no <strong>Safari</strong> e toque no botão{' '}
                    <strong className="inline-flex items-center gap-1">
                      Compartilhar <Share className="w-3 h-3 inline" />
                    </strong>{' '}
                    na barra inferior.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#EEF1F4] text-[#142333] font-bold text-[11px] inline-flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    Role para baixo e toque em <strong>Adicionar à Tela de Início</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#EEF1F4] text-[#142333] font-bold text-[11px] inline-flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    Toque em <strong>Adicionar</strong> no canto superior direito.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-[#142333] leading-relaxed">
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#EEF1F4] text-[#142333] font-bold text-[11px] inline-flex items-center justify-center shrink-0 mt-0.5">
                    1
                  </span>
                  <span>
                    Abra o link do Control-S diretamente no navegador (Chrome, Edge ou Safari) fora de janelas embutidas.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#EEF1F4] text-[#142333] font-bold text-[11px] inline-flex items-center justify-center shrink-0 mt-0.5">
                    2
                  </span>
                  <span>
                    No Android, toque no menu <strong>⋮</strong> do Chrome e escolha{' '}
                    <strong>Instalar aplicativo</strong> ou <strong>Adicionar à tela inicial</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <span className="w-5 h-5 rounded-full bg-[#EEF1F4] text-[#142333] font-bold text-[11px] inline-flex items-center justify-center shrink-0 mt-0.5">
                    3
                  </span>
                  <span>
                    No computador, clique no ícone de instalação na barra de endereço do navegador.
                  </span>
                </li>
              </ol>
            )}

            <button
              type="button"
              onClick={() => setShowGuide(false)}
              className="w-full min-h-[42px] rounded-xl bg-[#1A3147] hover:bg-[#122334] text-white text-xs font-semibold cursor-pointer"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </>
  );
};
