export type CasaTheme = 'light' | 'dark';

const STORAGE_KEY = 'casa-theme';
const DARK_QUERY = '(prefers-color-scheme: dark)';

const THEME_COLORS: Record<CasaTheme, string> = {
  light: '#f6f5f2',
  dark: '#171716'
};

export const casaThemePreference = {
  storageKey: STORAGE_KEY,
  query: DARK_QUERY
} as const;

export function storedTheme(): CasaTheme | null {
  try {
    const value = window.localStorage.getItem(STORAGE_KEY);
    return value === 'light' || value === 'dark' ? value : null;
  } catch {
    return null;
  }
}

export function systemTheme(): CasaTheme {
  return window.matchMedia?.(DARK_QUERY).matches ? 'dark' : 'light';
}

export function resolveTheme(): CasaTheme {
  return storedTheme() ?? systemTheme();
}

export function applyTheme(theme: CasaTheme) {
  document.documentElement.dataset.theme = theme;
  document.documentElement.style.colorScheme = theme;
  document
    .querySelector<HTMLMetaElement>('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLORS[theme]);
}

export function initialiseTheme(): CasaTheme {
  const theme = resolveTheme();
  applyTheme(theme);
  return theme;
}

export function persistTheme(theme: CasaTheme) {
  try {
    window.localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Theme still applies for the current session when storage is unavailable.
  }
  applyTheme(theme);
}
