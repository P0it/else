import { Film, Image as ImageIcon } from 'lucide-react';
import { MediaFrame, type MediaRatio } from '@/patterns/MediaFrame';
import { DemoBadge } from '@/patterns/DemoBadge';
import { StatusChip } from '@/patterns/StatusChip';
import { GallerySection, Specimen } from '@/features/gallery/GallerySection';
import { EN_LONG, KO_LONG } from '@/features/gallery/fixtures';

const RATIOS: { ratio: MediaRatio; label: string; width: string }[] = [
   { ratio: '16/9', label: '16:9', width: 'w-80' },
   { ratio: '9/16', label: '9:16', width: 'w-36' },
   { ratio: '1/1', label: '1:1', width: 'w-48' },
];

export function PatternsSection() {
   return (
      <GallerySection
         id="patterns"
         title="패턴"
         evidence="MediaFrame 라운드 10px(PROPOSED). 미디어는 비율을 유지하고, 프레임은 조용하게. 썸네일 자리는 실제 미디어가 없으므로 중립 표면 + Demo 표시."
      >
         <Specimen label="MediaFrame · 비율">
            <div className="flex items-start gap-6">
               {RATIOS.map((r) => (
                  <div key={r.ratio} className={`${r.width} flex flex-col gap-2`}>
                     <MediaFrame ratio={r.ratio}>
                        <div className="absolute inset-0 flex items-center justify-center text-text-muted">
                           {r.ratio === '1/1' ? <ImageIcon aria-hidden /> : <Film aria-hidden />}
                        </div>
                        <div className="absolute top-2 left-2">
                           <DemoBadge />
                        </div>
                        <span className="text-mono absolute right-2 bottom-2 rounded-control bg-canvas px-1 text-text-secondary">00:12</span>
                     </MediaFrame>
                     <div className="flex items-center justify-between gap-2">
                        <span className="text-body truncate">{r.label} 후보</span>
                        <StatusChip status="imported" />
                     </div>
                  </div>
               ))}
            </div>
         </Specimen>

         <Specimen label="긴 라벨 · 한국어 / English (말줄임 + title 툴팁)">
            <ul className="flex w-[360px] flex-col divide-y divide-border-subtle rounded-card border border-border-subtle">
               {[KO_LONG, EN_LONG].map((t) => (
                  <li key={t} className="flex items-center gap-2 px-3 py-2">
                     <Film className="size-4 shrink-0 text-text-muted" aria-hidden />
                     <span className="text-body min-w-0 flex-1 truncate" title={t}>
                        {t}
                     </span>
                     <StatusChip status="planned" />
                  </li>
               ))}
            </ul>
         </Specimen>
      </GallerySection>
   );
}
