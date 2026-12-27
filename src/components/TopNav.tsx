import { useEffect, useRef, useState } from 'react';
import { Cloud, Loader2, LogIn, LogOut, Menu, X } from 'lucide-react';
import type { User } from 'firebase/auth';
import type { AppTab } from '../types/language';
import { PWAInstallButton } from './PWAInstallButton';
import { ThemeSelector } from './ThemeSelector';
import type { ResolvedTheme, ThemePreference } from '../utils/themeLogic';

interface TopNavProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  themePreference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemPrefersDark: boolean;
  onSelectTheme: (next: ThemePreference) => void;
  user: User | null;
  authReady: boolean;
  authBusy: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
}

const NAV_ITEMS: { id: AppTab; label: string }[] = [
  { id: 'phonetics', label: 'Fonética' },
  { id: 'shadowing', label: 'Shadowing' },
  { id: 'phrasebook', label: 'Phrasal verbs' },
  { id: 'game', label: 'Juego' },
  { id: 'progress', label: 'Progreso' },
];

function getUserInitial(user: User): string {
  const source = user.displayName?.trim() || user.email?.trim() || 'U';
  return source.charAt(0).toUpperCase();
}

export function TopNav({
  activeTab,
  onSelectTab,
  themePreference,
  resolvedTheme,
  systemPrefersDark,
  onSelectTheme,
  user,
  authReady,
  authBusy,
  onSignIn,
  onSignOut,
}: TopNavProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!accountMenuOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [accountMenuOpen]);

  const handleSelect = (tab: AppTab) => {
    onSelectTab(tab);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-30 bg-[#FFFFFF]/95 backdrop-blur-sm border-b border-[#DCE5DA]">
      <div className="max-w-[1360px] mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-8">
        {/* Zone 1: Single-line brand mark + wordmark */}
        <a
          href="#phonetics"
          onClick={(e) => {
            e.preventDefault();
            handleSelect('phonetics');
          }}
          className="inline-flex items-center gap-2 font-display text-xl font-semibold tracking-tight text-[#191C1B] whitespace-nowrap shrink-0"
        >
          <img
            src="/icon.svg"
            alt=""
            width={28}
            height={28}
            className="w-7 h-7 rounded-[7px] shrink-0"
          />
          <span>Parlour</span>
        </a>

        {/* Zone 2: Clean single-line text navigation on desktop */}
        <nav aria-label="Navegación principal" className="hidden md:flex items-center gap-7">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelect(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 transition-colors duration-150 ${
                  isActive ? 'text-[#003E1C] font-semibold' : 'text-[#414941] hover:text-[#191C1B]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[#003E1C]"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Theme selector + install app + account control + mobile menu trigger */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ThemeSelector
            preference={themePreference}
            resolvedTheme={resolvedTheme}
            systemPrefersDark={systemPrefersDark}
            onSelect={onSelectTheme}
            variant="popover"
          />
          <PWAInstallButton variant="header" />
          {authReady && !user && (
            <button
              type="button"
              onClick={onSignIn}
              disabled={authBusy}
              className="inline-flex items-center gap-1.5 h-9 px-3 sm:px-3.5 text-xs sm:text-sm font-medium text-white bg-[#003E1C] hover:bg-[#1E5631] rounded-xl disabled:opacity-60 whitespace-nowrap shrink-0 transition-colors"
            >
              {authBusy ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogIn className="w-4 h-4" aria-hidden="true" />
              )}
              <span>Entrar</span>
            </button>
          )}

          {authReady && user && (
            <div ref={accountMenuRef} className="relative">
              <button
                type="button"
                onClick={() => setAccountMenuOpen((v) => !v)}
                aria-expanded={accountMenuOpen}
                aria-haspopup="menu"
                aria-label="Menú de cuenta"
                className="h-9 px-2 sm:px-2.5 inline-flex items-center gap-2 rounded-xl border border-[#C0C9BE] bg-white hover:bg-[#F2F4F1] text-sm font-medium text-[#191C1B] whitespace-nowrap transition-colors"
              >
                {user.photoURL ? (
                  <img
                    src={user.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <span className="w-6 h-6 rounded-full bg-[#003E1C] text-white text-xs font-semibold inline-flex items-center justify-center shrink-0">
                    {getUserInitial(user)}
                  </span>
                )}
                <span className="hidden sm:inline max-w-[110px] truncate">
                  {user.displayName?.split(' ')[0] || 'Mi cuenta'}
                </span>
              </button>

              {accountMenuOpen && (
                <div
                  role="menu"
                  className="absolute right-0 mt-2 w-64 bg-white border border-[#DCE5DA] rounded-xl shadow-lg p-3.5 z-40"
                >
                  <div className="pb-3 border-b border-[#ECEEEB]">
                    <p className="text-sm font-semibold text-[#191C1B] truncate">
                      {user.displayName || 'Cuenta de Parlour'}
                    </p>
                    {user.email && (
                      <p className="text-xs text-[#717970] truncate mt-0.5">{user.email}</p>
                    )}
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-medium text-[#003E1C]">
                      <Cloud className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Progreso sincronizado</span>
                    </p>
                  </div>

                  <button
                    type="button"
                    role="menuitem"
                    disabled={authBusy}
                    onClick={() => {
                      setAccountMenuOpen(false);
                      onSignOut();
                    }}
                    className="mt-1.5 w-full h-9 px-2.5 rounded-lg text-left text-xs font-medium text-[#414941] hover:text-[#BA1A1A] hover:bg-[#FFDAD6]/40 inline-flex items-center gap-2 transition-colors"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-expanded={mobileMenuOpen}
            aria-label={mobileMenuOpen ? 'Cerrar menú de navegación' : 'Abrir menú de navegación'}
            className="md:hidden h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#C0C9BE] text-[#191C1B] hover:bg-[#F2F4F1]"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <nav
          aria-label="Navegación móvil"
          className="md:hidden border-t border-[#DCE5DA] bg-white px-4 py-2"
        >
          <div className="flex flex-col divide-y divide-[#ECEEEB]">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleSelect(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`h-11 text-left text-sm font-medium flex items-center justify-between ${
                    isActive ? 'text-[#003E1C] font-semibold' : 'text-[#414941]'
                  }`}
                >
                  <span>{item.label}</span>
                  {isActive && <span className="text-xs text-[#003E1C]">Activa</span>}
                </button>
              );
            })}

            <ThemeSelector
              preference={themePreference}
              resolvedTheme={resolvedTheme}
              systemPrefersDark={systemPrefersDark}
              onSelect={onSelectTheme}
              variant="segmented"
            />

            {authReady && (
              <div className="py-3">
                {user ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#191C1B] truncate">
                        {user.displayName || 'Mi cuenta'}
                      </p>
                      <p className="text-xs text-[#003E1C] inline-flex items-center gap-1 mt-0.5">
                        <Cloud className="w-3 h-3" aria-hidden="true" />
                        <span>Progreso sincronizado</span>
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={authBusy}
                      onClick={() => {
                        setMobileMenuOpen(false);
                        onSignOut();
                      }}
                      className="h-9 px-3 rounded-xl border border-[#C0C9BE] text-xs font-medium text-[#414941] hover:text-[#BA1A1A] whitespace-nowrap"
                    >
                      Cerrar sesión
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    disabled={authBusy}
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onSignIn();
                    }}
                    className="w-full h-10 px-4 rounded-xl bg-[#003E1C] text-sm font-medium text-white inline-flex items-center justify-center gap-2"
                  >
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Iniciar sesión con Google</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </nav>
      )}
    </header>
  );
}
