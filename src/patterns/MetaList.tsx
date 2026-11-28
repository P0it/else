import type { ReactNode } from 'react';

/** Label / value pairs for inspectors. */
export function MetaList({ items }: { items: [string, ReactNode][] }) {
   return (
      <dl className="flex flex-col divide-y divide-border-subtle">
         {items.map(([label, value]) => (
            <div key={label} className="grid grid-cols-[96px_1fr] items-baseline gap-3 py-2">
               <dt className="text-meta text-text-muted">{label}</dt>
               <dd className="text-body min-w-0 break-words text-text-primary">{value ?? <span className="text-text-muted">—</span>}</dd>
            </div>
         ))}
      </dl>
   );
}
