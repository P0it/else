import type { ReactNode } from 'react';
import { SidebarProvider } from '@/ui/sidebar';
import { Toaster } from '@/ui/sonner';
import { AppSidebar } from '@/layouts/AppSidebar';

/**
 * App chrome: sidebar + padded canvas + rounded bordered surface (Circle main-layout pattern, MEASURED 8px gap / 8px radius / 1px border).
 * Sidebar width 244px (MEASURED, Circle) / 48px collapsed (SOURCE). Values live in tokens.css SCALE.
 */
export function AppShell({ children }: { children: ReactNode }) {
   return (
      <SidebarProvider
         style={{ '--sidebar-width': 'var(--shell-sidebar-width)', '--sidebar-width-icon': 'var(--shell-sidebar-width-icon)' } as React.CSSProperties}
      >
         <AppSidebar />
         <div className="h-svh w-full min-w-0 overflow-hidden bg-canvas p-2 pl-0">
            <main
               id="main"
               className="flex h-full w-full min-w-0 flex-col overflow-hidden rounded-card border border-border-subtle bg-surface"
            >
               {children}
            </main>
         </div>
         <Toaster />
      </SidebarProvider>
   );
}
