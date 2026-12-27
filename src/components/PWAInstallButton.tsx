import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Monitor, Share, Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import type { PwaPlatform } from '../utils/pwaInstallLogic';

interface PWAInstallButtonProps {
  variant?: 'header' | 'mobile-menu';
  onActionTriggered?: () => void;
}

const GUIDE_TABS: { id: PwaPlatform; label: string }[] = [
  { id: 'ios', label: 'iPhone / iPad' },
  { id: 'android', label: 'Android' },
  { id: 'desktop', label: 'Computadora' },
];

export function PWAInstallButton({
  variant = 'header',
  onActionTriggered,
}: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, platform, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [selectedGuideTab, setSelectedGuideTab] = useState<PwaPlatform>(platform);

  useEffect(() => {
    setSelectedGuideTab(platform);
  }, [platform]);

  useEffect(() => {
    if (!showGuide) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowGuide(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showGuide]);

  // Hide automatically whenever Parlour is already running as an installed standalone PWA
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
      onActionTriggered?.();
      return;
    }
    setSelectedGuideTab(platform);
    setShowGuide(true);
  };

  return (
    <>
      {variant === 'mobile-menu' ? (
        <button
          type="button"
          onClick={() => void handleClick()}
          className="w-full h-11 text-left text-sm font-medium text-[#003E1C] flex items-center justify-between gap-2"
        >
          <span className="inline-flex items-center gap-2">
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{isInstallable ? 'Instalar app de Parlour' : 'Cómo instalar como app'}</span>
          </span>
          <span className="text-xs font-semibold text-[#1E5631]">App</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void handleClick()}
          aria-label="Instalar Parlour como app"
          title="Instalar Parlour como app"
          className="inline-flex items-center justify-center gap-1.5 h-9 w-9 sm:w-auto sm:px-3 text-xs sm:text-sm font-medium text-[#003E1C] bg-[#F2F4F1] hover:bg-[#DCE5DA] border border-[#C0C9BE] rounded-lg whitespace-nowrap shrink-0 transition-colors"
        >
          <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Instalar app</span>
        </button>
      )}

      {showGuide &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="pwa-install-guide-title"
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#0F172A]/45 backdrop-blur-[2px] p-4"
            onClick={() => setShowGuide(false)}
          >
          <div
            className="w-full max-w-md rounded-2xl bg-[#F8FAF7] border border-[#C0C9BE] shadow-2xl overflow-hidden text-[#191C1B]"
            onClick={(event) => event.stopPropagation()}
          >
            {/* Header with Parlour brand icon */}
            <div className="px-5 pt-5 pb-4 bg-white border-b border-[#E1E3E0] flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <img
                  src="/pwa-192x192.png"
                  alt="Ícono oficial de Parlour"
                  className="w-12 h-12 rounded-xl shrink-0 shadow-xs"
                />
                <div className="min-w-0">
                  <h3
                    id="pwa-install-guide-title"
                    className="font-editorial text-lg font-semibold text-[#191C1B] leading-tight"
                  >
                    Instalar Parlour como app
                  </h3>
                  <p className="text-xs text-[#414941] mt-0.5">
                    Abre en pantalla completa con ícono propio y acceso rápido
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                aria-label="Cerrar guía de instalación"
                className="w-8 h-8 rounded-lg inline-flex items-center justify-center text-[#414941] hover:text-[#191C1B] hover:bg-[#ECEEEB] shrink-0 transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            {/* Platform selector */}
            <div className="px-5 pt-4">
              <div
                role="tablist"
                aria-label="Elegir dispositivo"
                className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#ECEEEB]"
              >
                {GUIDE_TABS.map((tab) => {
                  const active = selectedGuideTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedGuideTab(tab.id)}
                      className={`h-8 rounded-lg text-xs font-semibold transition-colors ${
                        active
                          ? 'bg-white text-[#003E1C] shadow-xs'
                          : 'text-[#414941] hover:text-[#191C1B]'
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Step-by-step instructions */}
            <div className="px-5 py-4 space-y-3 text-sm text-[#191C1B]">
              {selectedGuideTab === 'ios' && (
                <ol className="space-y-2.5 text-[13px] leading-relaxed text-[#414941]">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      Abre el enlace de <strong>Parlour</strong> en <strong>Safari</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <span>
                      Toca el botón{' '}
                      <strong className="inline-flex items-center gap-1 text-[#191C1B]">
                        <Share className="w-3.5 h-3.5" aria-hidden="true" />
                        Compartir
                      </strong>{' '}
                      en la barra inferior de Safari.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <span>
                      Desliza hacia abajo, elige <strong>Agregar a pantalla de inicio</strong> y
                      toca <strong>Agregar</strong>.
                    </span>
                  </li>
                </ol>
              )}

              {selectedGuideTab === 'android' && (
                <ol className="space-y-2.5 text-[13px] leading-relaxed text-[#414941]">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      Abre el enlace de <strong>Parlour</strong> en <strong>Google Chrome</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <span>
                      Toca el menú <strong>⋮</strong> en la esquina superior derecha (o el botón{' '}
                      <strong>Instalar app</strong> cuando aparezca).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <span>
                      Elige{' '}
                      <strong className="inline-flex items-center gap-1 text-[#191C1B]">
                        <Smartphone className="w-3.5 h-3.5" aria-hidden="true" />
                        Instalar aplicación
                      </strong>{' '}
                      para agregar el ícono a tu pantalla principal.
                    </span>
                  </li>
                </ol>
              )}

              {selectedGuideTab === 'desktop' && (
                <ol className="space-y-2.5 text-[13px] leading-relaxed text-[#414941]">
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      1
                    </span>
                    <span>
                      Abre la dirección directa de <strong>Parlour</strong> en una pestaña de{' '}
                      <strong>Chrome</strong> o <strong>Edge</strong>.
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      2
                    </span>
                    <span>
                      Haz clic en el ícono{' '}
                      <strong className="inline-flex items-center gap-1 text-[#191C1B]">
                        <Monitor className="w-3.5 h-3.5" aria-hidden="true" />
                        Instalar
                      </strong>{' '}
                      al extremo derecho de la barra de direcciones (o en el menú del navegador).
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <span className="w-5 h-5 rounded-full bg-[#DCE5DA] text-[#003E1C] text-xs font-semibold inline-flex items-center justify-center shrink-0 mt-0.5">
                      3
                    </span>
                    <span>
                      Confirma <strong>Instalar</strong> para abrir Parlour como ventana
                      independiente en tu escritorio.
                    </span>
                  </li>
                </ol>
              )}

              <p className="text-[11px] leading-relaxed text-[#414941] bg-[#ECEEEB]/75 rounded-xl px-3 py-2">
                Si estás viendo Parlour dentro de una vista previa integrada, abre la app en su
                propia pestaña del navegador para activar la instalación directa.
              </p>
            </div>

            <div className="px-5 pb-5">
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="w-full h-10 rounded-xl bg-[#003E1C] hover:bg-[#1E5631] text-white text-sm font-semibold transition-colors"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>,
          document.body,
        )}
    </>
  );
}
