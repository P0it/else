import { Tabs, TabsList, TabsTrigger } from '@/ui/tabs';
import { cn } from '@/lib/cn';

export type WorkspaceTab = { value: string; label: string; disabled?: boolean };

/** Project workspace stages — PRD §5: Brief / Script / Storyboard / Production / Edit / Review. */
export const PROJECT_STAGE_TABS: WorkspaceTab[] = [
   { value: 'brief', label: '브리프' },
   { value: 'script', label: '스크립트' },
   { value: 'storyboard', label: '스토리보드' },
   { value: 'production', label: '제작' },
   { value: 'edit', label: '편집' },
   { value: 'review', label: '리뷰' },
];

export function WorkspaceTabs({
   value,
   onValueChange,
   tabs,
   className,
}: {
   value: string;
   onValueChange: (v: string) => void;
   tabs: WorkspaceTab[];
   className?: string;
}) {
   return (
      <Tabs value={value} onValueChange={onValueChange} className={cn('gap-0', className)}>
         <TabsList className="h-8 bg-transparent p-0 gap-1">
            {tabs.map((t) => (
               <TabsTrigger
                  key={t.value}
                  value={t.value}
                  disabled={t.disabled}
                  className="text-body h-7 rounded-control px-2.5 text-text-secondary data-[state=active]:bg-surface-selected data-[state=active]:text-text-primary data-[state=active]:shadow-none"
               >
                  {t.label}
               </TabsTrigger>
            ))}
         </TabsList>
      </Tabs>
   );
}
