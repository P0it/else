import { ExternalLink, FolderPlus, Pin, Bookmark, Ban } from 'lucide-react';
import { Button } from '@/ui/button';
import { cn } from '@/lib/cn';

const toggleCls = (on: boolean) => cn(on && 'border-accent-primary text-accent-primary');
import { MediaThumb } from '@/patterns/MediaThumb';
import { EvidenceRow } from '@/patterns/EvidenceRow';
import { PendingAction } from '@/patterns/PendingAction';
import { DemoBadge } from '@/patterns/DemoBadge';
import { LANE_LABELS, MEDIUM_LABELS, type Idea } from '@/features/fixtures';
import { formatObserved } from '@/features/radar/format';

export function IdeaInspector({
   idea,
   onToggleSave,
   onToggleReject,
   onTogglePin,
}: {
   idea: Idea;
   onToggleSave: () => void;
   onToggleReject: () => void;
   onTogglePin: () => void;
}) {
   return (
      <div className="flex flex-col gap-4">
         <MediaThumb src={idea.thumb} ratio={idea.ratio} alt={idea.title} />
         <div className="flex flex-col gap-1">
            <div className="text-meta flex items-center gap-2 text-text-muted">
               <span>{LANE_LABELS[idea.lane]}</span>·<span>{MEDIUM_LABELS[idea.medium]}</span>
               <DemoBadge className="ml-auto" />
            </div>
            <p className="text-body text-text-secondary">{idea.whyInteresting}</p>
         </div>

         <div className="flex flex-wrap gap-1.5">
            <Button size="xs" variant="outline" className={toggleCls(idea.status === 'saved')} aria-pressed={idea.status === 'saved'} onClick={onToggleSave}>
               <Bookmark aria-hidden />
               저장
            </Button>
            <Button size="xs" variant="outline" className={toggleCls(idea.pinned)} aria-pressed={idea.pinned} onClick={onTogglePin}>
               <Pin aria-hidden />
               고정
            </Button>
            <Button size="xs" variant="outline" className={toggleCls(idea.status === 'rejected')} aria-pressed={idea.status === 'rejected'} onClick={onToggleReject}>
               <Ban aria-hidden />
               보류
            </Button>
            <PendingAction label="프로젝트로 전환" milestone="M2" icon={FolderPlus} />
         </div>

         <section aria-labelledby="ev-title" className="flex flex-col">
            <h3 id="ev-title" className="text-meta font-medium text-text-secondary">
               근거 — 신호와 수요는 분리해서 기록
            </h3>
            <div className="divide-y divide-border-subtle">
               <EvidenceRow label="관찰 신호" value={idea.signal} />
               <EvidenceRow label="시청자 욕구 가설" value={idea.audienceHypothesis} />
               <EvidenceRow label="수요·지불 증거" value={idea.commercialEvidence} />
               <EvidenceRow label="오리지널리티" value={idea.originality} />
            </div>
         </section>

         {idea.alternatives.length > 0 && (
            <section aria-labelledby="alt-title" className="flex flex-col gap-1.5">
               <h3 id="alt-title" className="text-meta font-medium text-text-secondary">
                  다르게 만들기
               </h3>
               <ul className="flex flex-col gap-1">
                  {idea.alternatives.map((a) => (
                     <li key={a} className="text-body rounded-control bg-surface-raised px-2 py-1.5">
                        {a}
                     </li>
                  ))}
               </ul>
            </section>
         )}

         <section aria-labelledby="src-title" className="flex flex-col gap-1.5">
            <h3 id="src-title" className="text-meta font-medium text-text-secondary">
               출처 {idea.sources.length}
            </h3>
            {idea.sources.length === 0 ? (
               <p className="text-body text-text-muted">연결된 출처 없음 — 개인 아이디어</p>
            ) : (
               <ul className="flex flex-col gap-2">
                  {idea.sources.map((s) => (
                     <li key={s.id} className="flex flex-col gap-0.5 rounded-control border border-border-subtle p-2">
                        <a
                           href={s.url}
                           target="_blank"
                           rel="noreferrer noopener"
                           className="text-body inline-flex items-center gap-1 font-medium text-text-primary underline-offset-4 hover:underline"
                        >
                           {s.title}
                           <ExternalLink className="size-3 text-text-muted" aria-hidden />
                        </a>
                        <span className="text-mono truncate text-text-muted" title={s.url}>
                           {s.url}
                        </span>
                        <span className="text-meta text-text-muted">
                           관찰 {formatObserved(s.observedAt)} · {s.provenance}
                        </span>
                     </li>
                  ))}
               </ul>
            )}
         </section>
      </div>
   );
}
