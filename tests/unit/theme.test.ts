import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyTheme,
  casaThemePreference,
  persistTheme,
  resolveTheme,
  storedTheme
} from '../../src/theme';

function installMatchMedia(matches: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn().mockImplementation((query: string) => ({
      matches,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn()
    }))
  });
}

describe('Casa theme', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.style.colorScheme = '';
    document.head.innerHTML = '<meta name="theme-color" content="#f6f5f2" />';
    installMatchMedia(false);
  });

  it('follows the system preference when there is no saved choice', () => {
    installMatchMedia(true);

    expect(storedTheme()).toBeNull();
    expect(resolveTheme()).toBe('dark');
    expect(window.matchMedia).toHaveBeenCalledWith(casaThemePreference.query);
  });

  it('prefers a saved choice over the system preference', () => {
    installMatchMedia(true);
    window.localStorage.setItem(casaThemePreference.storageKey, 'light');

    expect(resolveTheme()).toBe('light');
  });

  it('applies theme state and browser theme colour', () => {
    applyTheme('dark');

    expect(document.documentElement.dataset.theme).toBe('dark');
    expect(document.documentElement.style.colorScheme).toBe('dark');
    expect(document.querySelector('meta[name="theme-color"]')).toHaveAttribute(
      'content',
      '#171716'
    );
  });

  it('persists an explicit choice and applies it immediately', () => {
    persistTheme('dark');

    expect(window.localStorage.getItem(casaThemePreference.storageKey)).toBe('dark');
    expect(document.documentElement.dataset.theme).toBe('dark');
  });
});
