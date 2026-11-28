import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/ui/button';
import { cn } from '@/lib/cn';

export function ErrorState({
   title,
   detail,
   onRetry,
   className,
}: {
   title: string;
   detail?: string;
   onRetry?: () => void;
   className?: string;
}) {
   return (
      <div
         role="alert"
         className={cn(
            'flex items-start gap-3 rounded-card border border-border-subtle bg-surface-raised p-4',
            className
         )}
      >
         <AlertTriangle className="mt-0.5 size-4 shrink-0 text-danger" aria-hidden />
         <div className="flex min-w-0 flex-1 flex-col gap-1">
            <p className="text-body-lg font-medium text-text-primary">{title}</p>
            {detail && <p className="text-body break-words text-text-secondary">{detail}</p>}
         </div>
         {onRetry && (
            <Button variant="outline" size="xs" onClick={onRetry}>
               <RotateCcw aria-hidden />
               다시 시도
            </Button>
         )}
      </div>
   );
}
