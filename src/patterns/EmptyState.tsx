import type { ReactNode } from 'react';
import type { LucideIcon } from 'lucide-react';
import { cn } from '@/lib/cn';

export function EmptyState({
   icon: Icon,
   title,
   description,
   action,
   className,
}: {
   icon?: LucideIcon;
   title: string;
   description?: string;
   action?: ReactNode;
   className?: string;
}) {
   return (
      <div className={cn('flex flex-col items-center justify-center gap-3 px-6 py-16 text-center', className)}>
         {Icon && (
            <div className="flex size-10 items-center justify-center rounded-card border border-border-subtle bg-surface-raised text-text-muted">
               <Icon className="size-5" aria-hidden />
            </div>
         )}
         <div className="flex max-w-sm flex-col gap-1">
            <h2 className="text-body-lg font-medium text-text-primary">{title}</h2>
            {description && <p className="text-body text-text-secondary">{description}</p>}
         </div>
         {action && <div className="mt-1">{action}</div>}
      </div>
   );
}
