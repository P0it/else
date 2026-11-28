import { useState } from 'react';
import { AudioLines, FileWarning, Hourglass, ImageOff } from 'lucide-react';
import { MediaFrame, type MediaRatio } from '@/patterns/MediaFrame';
import { cn } from '@/lib/cn';

export type MediaThumbStatus = 'ok' | 'missing' | 'processing';

/** Thumbnail with explicit non-ok states. A missing file never renders a broken image. */
export function MediaThumb({
   src,
   ratio,
   alt,
   status = 'ok',
   duration,
   kind,
   fit = 'cover',
   className,
}: {
   src?: string;
   ratio: MediaRatio;
   alt: string;
   status?: MediaThumbStatus;
   duration?: string;
   kind?: 'image' | 'video' | 'audio';
   fit?: 'cover' | 'contain';
   className?: string;
}) {
   // A thumbnail URL that fails to load (deleted cache file, 404) falls back to the no-preview state, never a broken image.
   const [failedSrc, setFailedSrc] = useState<string | null>(null);
   const usable = src && src !== failedSrc ? src : undefined;
   return (
      <MediaFrame ratio={ratio} className={className}>
         {status === 'missing' ? (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-text-muted">
               <FileWarning className="size-5 text-warning" aria-hidden />
               <span className="text-meta">파일 없음</span>
            </div>
         ) : kind === 'audio' && !usable ? (
            <div className="absolute inset-0 flex items-center justify-center text-text-muted">
               <AudioLines className="size-6" aria-hidden />
               <span className="sr-only">{alt}</span>
            </div>
         ) : usable ? (
            <img
               src={usable}
               alt={alt}
               loading="lazy"
               onError={() => setFailedSrc(usable)}
               className={cn('absolute inset-0 size-full', fit === 'cover' ? 'object-cover' : 'object-contain')}
            />
         ) : (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-1 text-text-muted">
               <ImageOff className="size-5" aria-hidden />
               <span className="text-meta">미리보기 없음</span>
            </div>
         )}
         {status === 'processing' && (
            <div className="text-meta absolute inset-x-2 bottom-2 flex items-center gap-1 rounded-control bg-canvas px-1.5 py-0.5 text-text-secondary">
               <Hourglass className="size-3" aria-hidden />
               처리 대기
            </div>
         )}
         {duration && status !== 'missing' && (
            <span className="text-mono absolute right-2 bottom-2 rounded-control bg-canvas px-1 text-text-secondary">{duration}</span>
         )}
      </MediaFrame>
   );
}
