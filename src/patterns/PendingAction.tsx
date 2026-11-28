import type { LucideIcon } from 'lucide-react';
import { Button } from '@/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/ui/tooltip';
import { cn } from '@/lib/cn';

export type Milestone = 'M2' | 'M3' | 'P1';

/**
 * A control for a feature that is not wired yet. Never pretends to work.
 * aria-disabled (still focusable) + the reason is part of the accessible name, so it is always announced;
 * the visible tooltip (hover/focus) repeats it for sighted users.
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
   const reason = `${milestone}에서 연결 예정`;
   return (
      <Tooltip>
         <TooltipTrigger asChild>
            <Button
               variant={variant}
               size={size}
               aria-disabled="true"
               aria-label={`${label} ${reason}`}
               data-pending={milestone}
               className={cn('cursor-not-allowed opacity-60', className)}
               onClick={(e) => e.preventDefault()}
            >
               {Icon && <Icon aria-hidden />}
               {label}
            </Button>
         </TooltipTrigger>
         <TooltipContent>{reason}</TooltipContent>
      </Tooltip>
   );
}
