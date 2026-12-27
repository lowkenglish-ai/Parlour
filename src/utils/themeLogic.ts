export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_STORAGE_KEY = 'parlour_theme_preference_v1';

export const THEME_META_COLORS: Record<ResolvedTheme, string> = {
  light: '#003E1C',
  dark: '#0E1311',
};

export interface ThemeOptionSpec {
  id: ThemePreference;
  label: string;
  description: string;
}

export const THEME_OPTIONS: ThemeOptionSpec[] = [
  {
    id: 'light',
    label: 'Claro',
    description: 'Luz de día · papel suave',
  },
  {
    id: 'dark',
    label: 'Oscuro',
    description: 'Estudio nocturno · bajo brillo',
  },
  {
    id: 'system',
    label: 'Sistema',
    description: 'Ajuste automático del equipo',
  },
];

export function parseThemePreference(raw: unknown): ThemePreference {
  if (raw === 'light' || raw === 'dark' || raw === 'system') {
    return raw;
  }
  return 'system';
}

export function resolveTheme(
  preference: ThemePreference,
  systemPrefersDark: boolean,
): ResolvedTheme {
  if (preference === 'dark') return 'dark';
  if (preference === 'light') return 'light';
  return systemPrefersDark ? 'dark' : 'light';
}

export function getThemeMetaColor(resolved: ResolvedTheme): string {
  return THEME_META_COLORS[resolved];
}

export function getThemeLabel(preference: ThemePreference): string {
  const match = THEME_OPTIONS.find((item) => item.id === preference);
  return match ? match.label : 'Sistema';
}
