import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { AppShell } from '@/layouts/AppShell';
import { ThemeProvider } from '@/design/theme-provider';
import { NAV_ITEMS } from '@/app/nav';

const mount = () =>
   render(
      <MemoryRouter initialEntries={['/today']}>
         <ThemeProvider>
            <AppShell>
               <div>content</div>
            </AppShell>
         </ThemeProvider>
      </MemoryRouter>
   );

it('long korean label truncates and exposes title', () => {
   mount();
   const link = screen.getByRole('link', { name: '크리에이티브 레이더' });
   const label = link.querySelector('[data-nav-label]')!;
   expect(label.className).toContain('truncate');
   expect(label).toHaveAttribute('title', '크리에이티브 레이더');
});

it('nav exposes six primary items and brand logo link', () => {
   mount();
   const navLinks = screen
      .getAllByRole('link')
      .filter((l) => l.querySelector('[data-nav-label]') && NAV_ITEMS.some((n) => n.to === l.getAttribute('href')));
   expect(navLinks).toHaveLength(6);
   expect(screen.getByRole('link', { name: 'else. 홈' })).toBeInTheDocument();
});

it('current route item is marked aria-current', () => {
   mount();
   expect(screen.getByRole('link', { name: '오늘' })).toHaveAttribute('aria-current', 'page');
});

it('focusable nav link itself carries the menu-button styling (visible focus ring)', () => {
   mount();
   const link = screen.getByRole('link', { name: '프로젝트' });
   expect(link).toHaveAttribute('data-sidebar', 'menu-button');
   expect(link.className).toContain('focus-visible:ring-2');
});
