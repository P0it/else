import { ArrowDown, ArrowUp } from 'lucide-react';
import { Button } from '@/ui/button';
import { MediaThumb } from '@/patterns/MediaThumb';
import { StatusChip } from '@/patterns/StatusChip';
import type { Shot } from '@/domain/types';
import { cn } from '@/lib/cn';

/** Storyboard shot. Reorder via explicit buttons (keyboard-accessible; no drag-only interaction). */
export function ShotCard({
   shot,
   index,
   total,
   selected,
   onSelect,
   onMove,
}: {
   shot: Shot;
   index: number;
   total: number;
   selected: boolean;
   onSelect: () => void;
   onMove: (dir: 'up' | 'down') => void;
}) {
   const no = String(index + 1).padStart(2, '0');
   return (
      <div
         data-slot="shot-card"
         data-shot-id={shot.id}
         className={cn(
            'flex min-w-0 flex-col gap-2 rounded-card border border-border-subtle bg-surface p-2',
            selected && 'border-accent-primary bg-surface-selected'
         )}
      >
         <button
            type="button"
            aria-pressed={selected}
            onClick={onSelect}
            className="flex min-w-0 flex-col gap-2 rounded-control text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
         >
            <MediaThumb src={shot.thumb} ratio="16/9" alt={`Shot ${no} ${shot.title}`} duration={`${shot.durationSec}s`} />
            <span className="flex min-w-0 items-baseline gap-2">
               <span className="text-mono shrink-0 text-text-muted">#{no}</span>
               <span className="text-body truncate font-medium" title={shot.title}>
                  {shot.title}
               </span>
            </span>
            <span className="text-meta truncate text-text-secondary" title={`${shot.framing} · ${shot.motion}`}>
               {shot.framing} · {shot.motion}
            </span>
         </button>
         <div className="flex items-center justify-between gap-2">
            <StatusChip status={shot.status} />
            <div className="flex gap-0.5">
               <Button variant="ghost" size="icon" className="size-6" disabled={index === 0} aria-label={`Shot ${no} 위로 이동`} onClick={() => onMove('up')}>
                  <ArrowUp aria-hidden />
               </Button>
               <Button
                  variant="ghost"
                  size="icon"
                  className="size-6"
                  disabled={index === total - 1}
                  aria-label={`Shot ${no} 아래로 이동`}
                  onClick={() => onMove('down')}
               >
                  <ArrowDown aria-hidden />
               </Button>
            </div>
         </div>
      </div>
   );
}
