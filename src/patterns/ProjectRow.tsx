import { Link } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { MediaThumb } from '@/patterns/MediaThumb';
import type { MediaRatio } from '@/patterns/MediaFrame';

export function ProjectRow({
   to,
   title,
   thumb,
   ratio,
   mode,
   stage,
   format,
   updatedAt,
}: {
   to: string;
   title: string;
   thumb: string;
   ratio: MediaRatio;
   mode: string;
   stage: string;
   format: string;
   updatedAt: string;
}) {
   return (
      <Link
         to={to}
         className="grid grid-cols-[112px_minmax(0,1fr)_140px_120px_110px_20px] items-center gap-4 rounded-card px-3 py-2 outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50"
      >
         <MediaThumb src={thumb} ratio={ratio} alt="" />
         <span className="flex min-w-0 flex-col gap-0.5">
            <span className="text-body-lg truncate font-medium text-text-primary" title={title}>
               {title}
            </span>
            <span className="text-meta truncate text-text-secondary">{format}</span>
         </span>
         <span className="text-body truncate text-text-secondary">{mode}</span>
         <span className="text-body truncate text-text-primary">{stage}</span>
         <span className="text-meta text-text-muted tabular-nums">{updatedAt}</span>
         <ChevronRight className="size-4 text-text-muted" aria-hidden />
      </Link>
   );
}
