import { render } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router';
import type { ReactElement } from 'react';
import { ThemeProvider } from '@/design/theme-provider';
import { AppShell } from '@/layouts/AppShell';

/** Render a feature screen inside the real shell (sidebar, tooltip provider, theme) at a route. */
export function renderScreen(ui: ReactElement, { path = '/', at = '/' }: { path?: string; at?: string } = {}) {
   return render(
      <MemoryRouter initialEntries={[at]}>
         <ThemeProvider>
            <AppShell>
               <Routes>
                  <Route path={path} element={ui} />
               </Routes>
            </AppShell>
         </ThemeProvider>
      </MemoryRouter>
   );
}
