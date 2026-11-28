import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

export type Theme = 'dark' | 'light';
const STORAGE_KEY = 'else.theme';

type Ctx = { theme: Theme; setTheme: (t: Theme) => void; toggle: () => void };
const ThemeContext = createContext<Ctx | null>(null);

function readInitial(): Theme {
   if (typeof window === 'undefined') return 'dark';
   const q = new URLSearchParams(window.location.search).get('theme');
   if (q === 'light' || q === 'dark') return q;
   try {
      const s = window.localStorage.getItem(STORAGE_KEY);
      if (s === 'light' || s === 'dark') return s;
   } catch {
      /* storage unavailable */
   }
   return 'dark';
}

export function ThemeProvider({ children }: { children: ReactNode }) {
   const [theme, setThemeState] = useState<Theme>(readInitial);

   useEffect(() => {
      document.documentElement.dataset.theme = theme;
      try {
         window.localStorage.setItem(STORAGE_KEY, theme);
      } catch {
         /* ignore */
      }
   }, [theme]);

   const setTheme = useCallback((t: Theme) => setThemeState(t), []);
   const toggle = useCallback(() => setThemeState((t) => (t === 'dark' ? 'light' : 'dark')), []);
   const value = useMemo(() => ({ theme, setTheme, toggle }), [theme, setTheme, toggle]);
   return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Ctx {
   const ctx = useContext(ThemeContext);
   if (!ctx) throw new Error('useTheme must be used within <ThemeProvider>');
   return ctx;
}
