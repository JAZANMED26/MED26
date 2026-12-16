import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';

interface ThemeContextValue {
  theme: 'dark';
  toggleTheme: () => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    document.documentElement.classList.add('dark');
    try { localStorage.setItem('med26-theme', 'dark'); } catch { /* Storage may be unavailable. */ }
  }, []);

  const value = useMemo<ThemeContextValue>(() => ({
    theme: 'dark',
    toggleTheme: () => undefined,
  }), []);

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within ThemeProvider');
  return ctx;
}
