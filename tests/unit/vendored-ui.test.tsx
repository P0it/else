import { render, screen } from '@testing-library/react';
import { Button } from '@/ui/button';
import { SidebarProvider, Sidebar, SidebarMenuButton } from '@/ui/sidebar';

it('button renders with data-slot and size xs class h-7', () => {
   render(<Button size="xs">저장</Button>);
   const b = screen.getByRole('button', { name: '저장' });
   expect(b.dataset.slot).toBe('button');
   expect(b.className).toContain('h-7');
});

it('sidebar menu button renders inside provider', () => {
   render(
      <SidebarProvider>
         <Sidebar collapsible="icon">
            <SidebarMenuButton>오늘</SidebarMenuButton>
         </Sidebar>
      </SidebarProvider>
   );
   expect(screen.getByText('오늘')).toBeInTheDocument();
});

it('vendored primitives use tokens, not raw Tailwind palette colors (white label on destructive excepted)', async () => {
   const fs = await import('node:fs');
   const path = await import('node:path');
   const dir = 'src/ui';
   const raw =
      /\b(?:bg|text|border|ring|fill|stroke)-(?:slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|black|white)(?:-\d+)?(?:\/\d+)?\b/g;
   const offenders: string[] = [];
   for (const f of fs.readdirSync(dir).filter((n) => n.endsWith('.tsx'))) {
      const src = fs.readFileSync(path.join(dir, f), 'utf8');
      for (const m of src.matchAll(raw)) {
         const line = src.slice(0, m.index).split('\n').length;
         const ctx = src.split('\n')[line - 1];
         if (m[0] === 'text-white' && /bg-destructive/.test(ctx)) continue;
         offenders.push(`${f}:${line} ${m[0]}`);
      }
   }
   expect(offenders).toEqual([]);
});
