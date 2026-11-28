import { Search, X } from 'lucide-react';
import { Input } from '@/ui/input';
import { Button } from '@/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';

export type FilterDef = {
   id: string;
   label: string;
   value: string;
   onChange: (v: string) => void;
   options: { value: string; label: string }[];
};

/** Search + select filters + result count + reset. 'all' is the conventional "no filter" option value. */
export function FilterBar({
   search,
   onSearch,
   searchLabel = '검색',
   filters = [],
   onReset,
   resultCount,
}: {
   search: string;
   onSearch: (v: string) => void;
   searchLabel?: string;
   filters?: FilterDef[];
   onReset: () => void;
   resultCount: number;
}) {
   const active = search !== '' || filters.some((f) => f.value !== 'all');
   return (
      <div className="flex w-full min-w-0 items-center gap-2" role="search">
         <div className="relative w-64 min-w-0 shrink">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-text-muted" aria-hidden />
            <Input
               value={search}
               onChange={(e) => onSearch(e.target.value)}
               placeholder={searchLabel}
               aria-label={searchLabel}
               className="text-body h-7 pl-8"
            />
         </div>
         {filters.map((f) => (
            <Select key={f.id} value={f.value} onValueChange={f.onChange}>
               <SelectTrigger aria-label={f.label} className="text-body h-7 w-auto min-w-28 gap-1.5">
                  <SelectValue />
               </SelectTrigger>
               <SelectContent>
                  {f.options.map((o) => (
                     <SelectItem key={o.value} value={o.value}>
                        {o.label}
                     </SelectItem>
                  ))}
               </SelectContent>
            </Select>
         ))}
         {active && (
            <Button variant="ghost" size="xs" onClick={onReset}>
               <X aria-hidden />
               초기화
            </Button>
         )}
         <span className="text-meta ml-auto shrink-0 text-text-muted tabular-nums" aria-live="polite">
            {resultCount}개
         </span>
      </div>
   );
}
