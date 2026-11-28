import type { ReactNode } from 'react';
import { cn } from '@/lib/cn';

export type MediaRatio = '16/9' | '9/16' | '1/1' | '4/3';

const RATIO_CLASS: Record<MediaRatio, string> = {
   '16/9': 'aspect-video',
   '9/16': 'aspect-[9/16]',
   '1/1': 'aspect-square',
   '4/3': 'aspect-[4/3]',
};

/** Media container keeping aspect ratio; radius-media (10px PROPOSED). Imagery may be expressive, frame stays quiet. */
export function MediaFrame({ ratio, children, className }: { ratio: MediaRatio; children?: ReactNode; className?: string }) {
   return (
      <div
         data-slot="media-frame"
         className={cn(
            'relative w-full overflow-hidden rounded-media border border-border-subtle bg-surface-raised',
            RATIO_CLASS[ratio],
            className
         )}
      >
         {children}
      </div>
   );
}
