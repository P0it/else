import type { ReactNode } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from '@/ui/sheet';
import { useMediaQuery } from '@/lib/use-media-query';
import { cn } from '@/lib/cn';

export const INSPECTOR_BREAKPOINT = '(min-width: 1360px)'; // PROPOSED

export type InspectorProps = {
   open: boolean;
   onOpenChange: (open: boolean) => void;
   title: string;
   description?: string;
   children: ReactNode;
   className?: string;
   /** Force panel/drawer mode (gallery demos). */
   mode?: 'auto' | 'panel' | 'drawer';
};

/** Right contextual panel: 320px fixed panel ≥1360px (PROPOSED), Sheet drawer below. */
export function Inspector({ open, onOpenChange, title, description, children, className, mode = 'auto' }: InspectorProps) {
   const wide = useMediaQuery(INSPECTOR_BREAKPOINT);
   const asPanel = mode === 'panel' || (mode === 'auto' && wide);

   if (asPanel) {
      if (!open) return null;
      return (
         <aside
            aria-label={title}
            data-slot="inspector"
            className={cn('flex h-full w-(--inspector-width) shrink-0 flex-col border-l border-border-subtle bg-surface', className)}
         >
            <div className="flex h-(--header-row) shrink-0 items-center justify-between border-b border-border-subtle px-4">
               <h2 className="text-body-lg truncate font-medium">{title}</h2>
               <Button variant="ghost" size="icon" className="size-7" aria-label="인스펙터 닫기" onClick={() => onOpenChange(false)}>
                  <X aria-hidden />
               </Button>
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-4">{children}</div>
         </aside>
      );
   }

   return (
      <Sheet open={open} onOpenChange={onOpenChange}>
         <SheetContent side="right" className="w-(--inspector-width) sm:max-w-none" data-slot="inspector">
            <SheetHeader>
               <SheetTitle>{title}</SheetTitle>
               <SheetDescription className={cn(!description && 'sr-only')}>{description ?? '상세 정보 패널'}</SheetDescription>
            </SheetHeader>
            <div className="min-h-0 flex-1 overflow-auto px-4 pb-4">{children}</div>
         </SheetContent>
      </Sheet>
   );
}
