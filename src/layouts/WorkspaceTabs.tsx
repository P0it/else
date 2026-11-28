import type { ReactNode } from 'react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/ui/tabs';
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

/**
 * Root: wraps both the tab strip (usually in PageHeader `options`) and the stage panels (page body).
 * Radix links each trigger to its panel via aria-controls, so every tab needs a WorkspaceTabPanel.
 */
export function WorkspaceTabs({
   value,
   onValueChange,
   children,
   className,
}: {
   value: string;
   onValueChange: (v: string) => void;
   children: ReactNode;
   className?: string;
}) {
   return (
      <Tabs value={value} onValueChange={onValueChange} className={cn('min-h-0 gap-0', className)}>
         {children}
      </Tabs>
   );
}

export function WorkspaceTabList({ tabs, label = '작업 단계' }: { tabs: WorkspaceTab[]; label?: string }) {
   return (
      <TabsList aria-label={label} className="h-8 gap-1 bg-transparent p-0">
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
   );
}

export function WorkspaceTabPanel({ value, children, className }: { value: string; children: ReactNode; className?: string }) {
   return (
      <TabsContent value={value} className={cn('min-h-0', className)}>
         {children}
      </TabsContent>
   );
}
