import { CheckCircle2 } from 'lucide-react';
import { MediaThumb } from '@/patterns/MediaThumb';
import type { Candidate } from '@/domain/types';
import { cn } from '@/lib/cn';

/** Production candidates for one shot. Selecting is not approving — approval is a separate confirmed action. */
export function CandidateStrip({
   candidates,
   selectedId,
   approvedId,
   onSelect,
   label,
}: {
   candidates: Candidate[];
   selectedId?: string;
   approvedId?: string;
   onSelect: (id: string) => void;
   label: string;
}) {
   return (
      <div role="radiogroup" aria-label={label} className="grid grid-cols-[repeat(auto-fill,minmax(160px,184px))] gap-3">
         {candidates.map((c) => {
            const selected = c.id === selectedId;
            const approved = c.id === approvedId;
            return (
               <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => onSelect(c.id)}
                  className={cn(
                     'flex min-w-0 flex-col gap-2 rounded-card border border-border-subtle p-2 text-left outline-none',
                     'hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50',
                     selected && 'border-accent-primary bg-surface-selected'
                  )}
               >
                  <MediaThumb src={c.thumb} ratio="9/16" alt={`${c.provider} 후보`} />
                  <span className="flex items-center justify-between gap-2">
                     <span className="text-body truncate font-medium">{c.provider}</span>
                     {approved && (
                        <span className="text-meta inline-flex items-center gap-1 text-success">
                           <CheckCircle2 className="size-3.5" aria-hidden />
                           승인됨
                        </span>
                     )}
                  </span>
                  <span className="text-meta text-text-muted">
                     비용 {c.cost ? `${c.cost.amount} ${c.cost.currency}` : '미기록'} · {c.mode === 'manual' ? '수동 handoff' : '어댑터'}
                  </span>
                  {c.note && <span className="text-meta text-warning">메모: {c.note}</span>}
               </button>
            );
         })}
      </div>
   );
}
