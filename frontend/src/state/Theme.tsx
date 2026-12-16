import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { readJson, writeJson } from '../lib/storage';

export type Theme = 'light' | 'dark';
const KEY = 'careroute.theme';
const COLORS: Record<Theme, string> = { light: '#f4f7fb', dark: '#090b12' };

const systemTheme = (): Theme =>
  typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark';

const stored = (): Theme | null => {
  const value = readJson<string>('local', KEY, '');
  return value === 'light' || value === 'dark' ? value : null;
};

interface ThemeState {
  theme: Theme;
  toggle: () => void;
}

const Context = createContext<ThemeState | null>(null);

/** Applies data-theme on <html>. index.html sets it before first paint; this keeps React in step with it. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const [theme, setTheme] = useState<Theme>(() => stored() ?? systemTheme());
  const [chosen, setChosen] = useState(() => stored() !== null);

  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', COLORS[theme]);
  }, [theme]);

  // Until the visitor picks a theme, follow the operating system.
  useEffect(() => {
    if (chosen || typeof matchMedia !== 'function') return;
    const query = matchMedia('(prefers-color-scheme: light)');
    const follow = () => setTheme(query.matches ? 'light' : 'dark');
    query.addEventListener('change', follow);
    return () => query.removeEventListener('change', follow);
  }, [chosen]);

  const toggle = useCallback(() => {
    const next: Theme = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    setChosen(true);
    writeJson('local', KEY, next);
  }, [theme]);

  const value = useMemo(() => ({ theme, toggle }), [theme, toggle]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

export function useTheme(): ThemeState {
  const state = useContext(Context);
  if (!state) throw new Error('useTheme must be used inside ThemeProvider');
  return state;
}
