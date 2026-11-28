import type { ReactNode } from 'react';
import { SidebarTrigger } from '@/ui/sidebar';
import { cn } from '@/lib/cn';

export type PageHeaderProps = {
   title: string;
   count?: number;
   /** Right-aligned actions on the first row. */
   actions?: ReactNode;
   /** Optional second 40px row (filters, view options). */
   options?: ReactNode;
   /** Breadcrumb / leading content before the title. */
   leading?: ReactNode;
   className?: string;
};

/** Header rows are 40px each (MEASURED, Circle header-nav / header-options). */
export function PageHeader({ title, count, actions, options, leading, className }: PageHeaderProps) {
   return (
      <header className={cn('w-full shrink-0', className)}>
         <div className="flex h-(--header-row) w-full items-center justify-between gap-2 border-b border-border-subtle px-4">
            <div className="flex min-w-0 items-center gap-2">
               <SidebarTrigger aria-label="사이드바 토글" />
               {leading}
               <h1 className="text-body-lg truncate font-medium">{title}</h1>
               {typeof count === 'number' && (
                  <span className="text-meta rounded-control bg-surface-selected px-1.5 py-0.5 text-text-secondary tabular-nums">
                     {count}
                  </span>
               )}
            </div>
            {actions && <div className="flex shrink-0 items-center gap-2">{actions}</div>}
         </div>
         {options && (
            <div className="flex h-(--header-row) w-full items-center justify-between gap-2 border-b border-border-subtle px-4">
               {options}
            </div>
         )}
      </header>
   );
}
