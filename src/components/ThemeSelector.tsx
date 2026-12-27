import { useEffect, useRef, useState } from 'react';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import {
  THEME_OPTIONS,
  getThemeLabel,
  type ResolvedTheme,
  type ThemePreference,
} from '../utils/themeLogic';

interface ThemeSelectorProps {
  preference: ThemePreference;
  resolvedTheme: ResolvedTheme;
  systemPrefersDark: boolean;
  onSelect: (next: ThemePreference) => void;
  variant?: 'popover' | 'segmented';
}

function ThemeIcon({
  preference,
  resolvedTheme,
  className = 'w-4 h-4',
}: {
  preference: ThemePreference;
  resolvedTheme?: ResolvedTheme;
  className?: string;
}) {
  if (preference === 'dark') {
    return <Moon className={className} aria-hidden="true" />;
  }
  if (preference === 'light') {
    return <Sun className={className} aria-hidden="true" />;
  }
  if (resolvedTheme) {
    return <Monitor className={className} aria-hidden="true" />;
  }
  return <Monitor className={className} aria-hidden="true" />;
}

export function ThemeSelector({
  preference,
  resolvedTheme,
  systemPrefersDark,
  onSelect,
  variant = 'popover',
}: ThemeSelectorProps) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;

    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  if (variant === 'segmented') {
    return (
      <div className="py-3 flex flex-col gap-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-[#414941]">Tema visual</span>
          <span className="text-[11px] font-stitch-mono text-[#717970]">
            {resolvedTheme === 'dark' ? 'Modo nocturno' : 'Modo día'}
          </span>
        </div>
        <div
          role="radiogroup"
          aria-label="Seleccionar tema visual"
          className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-[#F2F4F1] border border-[#DCE5DA]"
        >
          {THEME_OPTIONS.map((option) => {
            const active = preference === option.id;
            return (
              <button
                key={option.id}
                type="button"
                role="radio"
                aria-checked={active}
                onClick={() => onSelect(option.id)}
                className={`h-8 px-2 rounded-lg text-xs font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-white text-[#003E1C] shadow-xs font-semibold'
                    : 'text-[#414941] hover:text-[#191C1B]'
                }`}
              >
                <ThemeIcon preference={option.id} className="w-3.5 h-3.5 shrink-0" />
                <span>{option.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  }

  const currentLabel = getThemeLabel(preference);

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Tema visual: ${currentLabel}`}
        title={`Tema visual: ${currentLabel}`}
        className="h-9 w-9 inline-flex items-center justify-center rounded-xl border border-[#C0C9BE] bg-[#F2F4F1] hover:bg-[#DCE5DA] text-[#191C1B] transition-colors shrink-0"
      >
        <ThemeIcon
          preference={preference}
          resolvedTheme={resolvedTheme}
          className="w-4 h-4 text-[#003E1C]"
        />
      </button>

      {open && (
        <div
          role="menu"
          aria-label="Opciones de tema visual"
          className="absolute right-0 mt-2 w-60 bg-white border border-[#DCE5DA] rounded-xl shadow-lg p-1.5 z-40"
        >
          <div className="px-2.5 pt-1.5 pb-1.5 border-b border-[#ECEEEB] flex items-center justify-between">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#717970]">
              Tema visual
            </span>
            <span className="text-[11px] font-stitch-mono text-[#003E1C]">
              {resolvedTheme === 'dark' ? 'Nocturno' : 'Claro'}
            </span>
          </div>

          <div className="mt-1 flex flex-col gap-0.5">
            {THEME_OPTIONS.map((option) => {
              const active = preference === option.id;
              const detail =
                option.id === 'system'
                  ? `Automático · ${systemPrefersDark ? 'Oscuro' : 'Claro'}`
                  : option.description;

              return (
                <button
                  key={option.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={active}
                  onClick={() => {
                    onSelect(option.id);
                    setOpen(false);
                  }}
                  className={`w-full px-2.5 py-2 rounded-lg text-left flex items-center justify-between gap-2.5 transition-colors ${
                    active
                      ? 'bg-[#EBF5EE] text-[#003E1C]'
                      : 'text-[#191C1B] hover:bg-[#F2F4F1]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <ThemeIcon
                      preference={option.id}
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[#003E1C]' : 'text-[#414941]'
                      }`}
                    />
                    <span className="min-w-0">
                      <span className="block text-xs font-semibold leading-tight">
                        {option.label}
                      </span>
                      <span className="block text-[11px] text-[#717970] leading-tight mt-0.5 truncate">
                        {detail}
                      </span>
                    </span>
                  </span>
                  {active && <Check className="w-3.5 h-3.5 text-[#003E1C] shrink-0" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
