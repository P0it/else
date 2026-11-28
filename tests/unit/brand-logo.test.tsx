import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { BrandLogo } from '@/brand/BrandLogo';

it('has accessible name else. and renders lowercase with period', () => {
   render(<BrandLogo />);
   const el = screen.getByRole('img', { name: 'else.' });
   expect(el).toHaveTextContent('else.');
   expect(el.textContent).toBe('else.');
});

it('signature only changes period tone; geometry classes identical', () => {
   const { container: a } = render(<BrandLogo variant="primary" />);
   const { container: b } = render(<BrandLogo variant="signature" />);
   expect(a.querySelector('[data-period]')!.getAttribute('data-tone')).toBe('mono');
   expect(b.querySelector('[data-period]')!.getAttribute('data-tone')).toBe('periwinkle');
   expect(a.firstElementChild!.className).toBe(b.firstElementChild!.className);
});

it('renders as link when href provided', () => {
   render(
      <MemoryRouter>
         <BrandLogo href="/today" />
      </MemoryRouter>
   );
   expect(screen.getByRole('link', { name: 'else. 홈' })).toHaveAttribute('href', '/today');
});

it('exposes size variant as data attribute', () => {
   render(<BrandLogo size="sm" />);
   expect(screen.getByRole('img', { name: 'else.' }).getAttribute('data-size')).toBe('sm');
});
