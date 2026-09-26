import { useEffect, useState } from 'react';
import {
  applyTheme,
  casaThemePreference,
  persistTheme,
  resolveTheme,
  storedTheme,
  type CasaTheme
} from '../theme';

export function ThemeSetting() {
  const [theme, setTheme] = useState<CasaTheme>(() => resolveTheme());

  useEffect(() => {
    if (!window.matchMedia) return;
    const media = window.matchMedia(casaThemePreference.query);
    const onSystemThemeChange = (event: MediaQueryListEvent) => {
      if (storedTheme()) return;
      const next: CasaTheme = event.matches ? 'dark' : 'light';
      setTheme(next);
      applyTheme(next);
    };

    media.addEventListener('change', onSystemThemeChange);
    return () => media.removeEventListener('change', onSystemThemeChange);
  }, []);

  return (
    <section className="settings-section">
      <div className="settings-title">
        <h2>Appearance</h2>
      </div>
      <label className="toggle-row appearance-toggle">
        <span>Dark mode</span>
        <input
          type="checkbox"
          checked={theme === 'dark'}
          aria-label="Dark mode"
          onChange={(event) => {
            const next: CasaTheme = event.target.checked ? 'dark' : 'light';
            setTheme(next);
            persistTheme(next);
          }}
        />
      </label>
    </section>
  );
}
