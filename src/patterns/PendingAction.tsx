import { useId } from 'react';
import type { LucideIcon } from 'lucide-react';
import { Button } from '@/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/tooltip';
import { cn } from '@/lib/cn';

export type Milestone = 'M2' | 'M3' | 'P1';

/**
 * A control for a feature that is not wired yet. Never pretends to work:
 * aria-disabled + an accessible description saying which milestone connects it.
 * Stays focusable (aria-disabled, not disabled) so keyboard users can discover the reason.
 */
export function PendingAction({
   label,
   milestone,
   icon: Icon,
   variant = 'outline',
   size = 'xs',
   className,
}: {
   label: string;
   milestone: Milestone;
   icon?: LucideIcon;
   variant?: 'default' | 'secondary' | 'outline' | 'ghost';
   size?: 'xxs' | 'xs' | 'sm' | 'default';
   className?: string;
}) {
   const id = useId();
   const reason = `${milestone}에서 연결 예정`;
   return (
      <Tooltip>
         <TooltipTrigger asChild>
            <Button
               variant={variant}
               size={size}
               aria-disabled="true"
               aria-describedby={id}
               data-pending={milestone}
               className={cn('cursor-not-allowed opacity-60', className)}
               onClick={(e) => e.preventDefault()}
            >
               {Icon && <Icon aria-hidden />}
               {label}
               <span id={id} className="sr-only">
                  {reason}
               </span>
            </Button>
         </TooltipTrigger>
         <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
   );
}
