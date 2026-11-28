import { Copy } from 'lucide-react';
import { Button } from '@/ui/button';
import { MediaThumb } from '@/patterns/MediaThumb';
import { MetaList } from '@/patterns/MetaList';
import { StatusChip } from '@/patterns/StatusChip';
import { DemoBadge } from '@/patterns/DemoBadge';
import { copyText } from '@/lib/clipboard';
import type { Shot } from '@/domain/types';

export function ShotInspector({ shot }: { shot: Shot }) {
   return (
      <div className="flex flex-col gap-4">
         <MediaThumb src={shot.thumb} ratio="16/9" alt={shot.title} duration={`${shot.durationSec}s`} />
         <div className="flex items-center gap-2">
            <StatusChip status={shot.status} />
            <DemoBadge className="ml-auto" />
         </div>
         <MetaList
            items={[
               ['목적', shot.purpose],
               ['길이', `${shot.durationSec}초`],
               ['프레이밍', shot.framing],
               ['움직임', shot.motion],
               ['조명', shot.lighting],
               ['오디오', shot.audio],
               ['소스', shot.sourceType],
               ['참고', shot.references.length ? shot.references.join(', ') : undefined],
            ]}
         />
         <section aria-label="프롬프트" className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
               <h3 className="text-meta font-medium text-text-secondary">프롬프트 (외부 생성기용)</h3>
               <Button size="xxs" variant="outline" onClick={() => copyText(shot.prompt, '프롬프트')}>
                  <Copy aria-hidden />
                  복사
               </Button>
            </div>
            <p className="text-mono rounded-control border border-border-subtle bg-surface-raised p-3 break-words whitespace-pre-wrap text-text-primary">
               {shot.prompt}
            </p>
         </section>
      </div>
   );
}
