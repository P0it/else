import { Badge } from '@/ui/badge';
import { cn } from '@/lib/cn';

/** Marks fixture data. PRD §9: no pretend analytics or integrations — anything not wired must carry this. */
export function DemoBadge({ className }: { className?: string }) {
   return (
      <Badge
         variant="outline"
         aria-label="데모 데이터"
         className={cn('text-meta h-5 rounded-control border-border-strong px-1.5 text-text-muted', className)}
      >
         Demo
      </Badge>
   );
}
