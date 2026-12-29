'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  DEFAULT_THEME_PREFERENCE,
  THEME_OPTIONS,
  THEME_STORAGE_KEY,
  resolveTheme,
  type ThemeOption,
  type ThemePreference,
} from '@/lib/theme/themes';

interface ThemeContextValue {
  preference: ThemePreference;
  theme: ThemeOption;
  setPreference: (pref: ThemePreference) => void;
  themes: ThemeOption[];
}

const ThemeContext = createContext<ThemeContextValue>({
  preference: DEFAULT_THEME_PREFERENCE,
  theme: THEME_OPTIONS[0],
  setPreference: () => {},
  themes: THEME_OPTIONS,
});

function applyThemeToDOM(theme: ThemeOption) {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme', theme.id);
  root.setAttribute('data-mode', theme.mode);
  for (const [k, v] of Object.entries(theme.vars)) {
    root.style.setProperty(k, v);
  }
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) {
    metaTheme.setAttribute('content', theme.vars['--cp-surface'] || theme.vars['--cp-bg']);
  }
}

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [preference, setPrefState] = useState<ThemePreference>(DEFAULT_THEME_PREFERENCE);
  const [prefersDark, setPrefersDark] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    setPrefersDark(mq.matches);
    const saved = (window.localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference | null) ?? DEFAULT_THEME_PREFERENCE;
    setPrefState(saved);
    applyThemeToDOM(resolveTheme(saved, mq.matches));

    const onChange = (e: MediaQueryListEvent) => {
      setPrefersDark(e.matches);
      const current = (window.localStorage.getItem(THEME_STORAGE_KEY) as ThemePreference | null) ?? DEFAULT_THEME_PREFERENCE;
      if (current === 'system') {
        applyThemeToDOM(resolveTheme('system', e.matches));
      }
    };
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const setPreference = (pref: ThemePreference) => {
    setPrefState(pref);
    window.localStorage.setItem(THEME_STORAGE_KEY, pref);
    applyThemeToDOM(resolveTheme(pref, prefersDark));
  };

  const theme = resolveTheme(preference, prefersDark);

  return (
    <ThemeContext.Provider value={{ preference, theme, setPreference, themes: THEME_OPTIONS }}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  return useContext(ThemeContext);
}
