import { HelpCircle } from 'lucide-react';

/**
 * One evidence field. Unknown is rendered as "알 수 없음" — never an invented number (PRD FR-01).
 * Numeric values must carry a unit and, when relevant, a denominator.
 */
export function EvidenceRow({
   label,
   value,
   unit,
   denominator,
   observedAt,
   provenance,
}: {
   label: string;
   value?: string | number;
   unit?: string;
   denominator?: string;
   observedAt?: string;
   provenance?: string;
}) {
   const known = value !== undefined && value !== '';
   return (
      <div className="grid grid-cols-[96px_1fr] items-baseline gap-3 py-2">
         <span className="text-meta text-text-muted">{label}</span>
         <div className="flex min-w-0 flex-col gap-0.5">
            {known ? (
               <span className="text-body break-words text-text-primary">
                  {value}
                  {unit && <span className="text-text-secondary"> {unit}</span>}
                  {denominator && <span className="text-text-muted"> / {denominator}</span>}
               </span>
            ) : (
               <span className="text-body inline-flex items-center gap-1 text-text-muted">
                  <HelpCircle className="size-3.5" aria-hidden />
                  알 수 없음
               </span>
            )}
            {(observedAt || provenance) && (
               <span className="text-meta text-text-muted">{[observedAt && `관찰 ${observedAt}`, provenance].filter(Boolean).join(' · ')}</span>
            )}
         </div>
      </div>
   );
}
