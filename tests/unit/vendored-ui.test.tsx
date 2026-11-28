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
