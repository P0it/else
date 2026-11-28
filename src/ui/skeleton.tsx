// Vendored from ln-dev7/circle (MIT) @ b0ba7dd — see src/ui/NOTICE.md
import { cn } from '@/lib/cn';

function Skeleton({ className, ...props }: React.ComponentProps<'div'>) {
   return (
      <div
         data-slot="skeleton"
         className={cn('bg-primary/10 animate-pulse rounded-md', className)}
         {...props}
      />
   );
}

export { Skeleton };
