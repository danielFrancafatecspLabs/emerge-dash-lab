/**
 * Theme (light / dark) preference handling.
 *
 * Dark mode is the default and preserves the original tactical look. The active
 * theme is expressed as a class on <html>:
 *   - "dark"  -> default slate/cyan dark palette
 *   - "light" -> mirror palette defined in src/index.css (same hue family,
 *                inverted surface luminance so the design stays consistent)
 *
 * The inline bootstrap script in index.html applies the persisted value before
 * the first paint to avoid a flash of the wrong theme.
 */

import { useCallback, useEffect, useState } from 'react';

export type ThemeMode = 'dark' | 'light';

export const THEME_STORAGE_KEY = 'signal_dashboard_theme_v1';
export const DEFAULT_THEME: ThemeMode = 'dark';

function isThemeMode(value: unknown): value is ThemeMode {
  return value === 'dark' || value === 'light';
}

/** Reads the persisted preference, defaulting to dark mode. */
export function getStoredTheme(): ThemeMode {
  try {
    const stored = localStorage.getItem(THEME_STORAGE_KEY);
    if (isThemeMode(stored)) return stored;
  } catch {
    // Private browsing / storage disabled: stay on the default theme.
  }
  return DEFAULT_THEME;
}

/** Applies the theme to <html> and (optionally) persists the preference. */
export function applyTheme(mode: ThemeMode, persist: boolean = true): void {
  const root = document.documentElement;
  root.classList.toggle('dark', mode === 'dark');
  root.classList.toggle('light', mode === 'light');
  root.dataset.theme = mode;
  root.style.colorScheme = mode;

  if (persist) {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, mode);
    } catch {
      // Ignore storage failures (air-gapped / locked-down browsers).
    }
  }
}

/**
 * React hook exposing the active theme and a toggle. Keeps <html> in sync and
 * persists the choice so reloads & the pre-paint bootstrap script agree.
 */
export function useTheme() {
  const [theme, setTheme] = useState<ThemeMode>(() => getStoredTheme());

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const toggleTheme = useCallback(() => {
    setTheme((previous) => (previous === 'dark' ? 'light' : 'dark'));
  }, []);

  return { theme, setTheme, toggleTheme };
}
