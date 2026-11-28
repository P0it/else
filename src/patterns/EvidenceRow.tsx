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
      <div className="flex flex-col gap-0.5 py-2">
         <div className="flex items-baseline justify-between gap-3">
            <span className="text-meta shrink-0 text-text-muted">{label}</span>
            {known ? (
               <span className="text-body min-w-0 text-right text-text-primary">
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
         </div>
         {(observedAt || provenance) && (
            <span className="text-meta text-text-muted">
               {[observedAt && `관찰 ${observedAt}`, provenance].filter(Boolean).join(' · ')}
            </span>
         )}
      </div>
   );
}
