import type { ReactNode } from 'react';
import { MediaThumb, type MediaThumbStatus } from '@/patterns/MediaThumb';
import type { MediaRatio } from '@/patterns/MediaFrame';
import { cn } from '@/lib/cn';

export type MediaCardThumb = {
   src?: string;
   ratio: MediaRatio;
   status?: MediaThumbStatus;
   duration?: string;
   kind?: 'image' | 'video' | 'audio';
};

/** Selectable media card. Toggle-button semantics; whole card is one focus stop. */
export function MediaCard({
   title,
   subtitle,
   thumb,
   selected = false,
   onSelect,
   meta,
   badges,
   frameRatio,
   className,
}: {
   title: string;
   subtitle?: string;
   thumb: MediaCardThumb;
   selected?: boolean;
   onSelect: () => void;
   meta?: ReactNode;
   badges?: ReactNode;
   /** Normalize the grid: render every thumb in this frame ratio (media letterboxed inside). */
   frameRatio?: MediaRatio;
   className?: string;
}) {
   return (
      <button
         type="button"
         aria-pressed={selected}
         onClick={onSelect}
         className={cn(
            'group flex w-full min-w-0 flex-col gap-2 rounded-card p-1.5 text-left outline-none',
            'hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50',
            selected && 'bg-surface-selected',
            className
         )}
      >
         <div className="relative w-full">
            <MediaThumb
               src={thumb.src}
               ratio={frameRatio ?? thumb.ratio}
               fit={frameRatio && frameRatio !== thumb.ratio ? 'contain' : 'cover'}
               alt={title}
               status={thumb.status}
               duration={thumb.duration}
               kind={thumb.kind}
               className={cn(selected && 'border-accent-primary')}
            />
            {badges && <div className="absolute top-2 left-2 flex gap-1">{badges}</div>}
         </div>
         <div className="flex min-w-0 flex-col gap-0.5 px-0.5">
            <span className="text-body truncate font-medium text-text-primary" title={title}>
               {title}
            </span>
            {subtitle && (
               <span className="text-meta truncate text-text-secondary" title={subtitle}>
                  {subtitle}
               </span>
            )}
            {meta && <div className="text-meta flex min-w-0 items-center gap-2 text-text-muted">{meta}</div>}
         </div>
      </button>
   );
}
