import { Children, type ReactNode } from 'react';
import { ResizableHandle, ResizablePanel, ResizablePanelGroup } from '@/ui/resizable';

export function SplitPane({
   children,
   direction = 'horizontal',
   defaultSizes,
   minSizes,
   className,
}: {
   children: ReactNode;
   direction?: 'horizontal' | 'vertical';
   defaultSizes?: number[];
   minSizes?: number[];
   className?: string;
}) {
   const panes = Children.toArray(children);
   return (
      <ResizablePanelGroup direction={direction} className={className}>
         {panes.map((pane, i) => (
            <PaneSlot key={i} index={i} last={i === panes.length - 1} size={defaultSizes?.[i]} minSize={minSizes?.[i]}>
               {pane}
            </PaneSlot>
         ))}
      </ResizablePanelGroup>
   );
}

function PaneSlot({
   children,
   last,
   size,
   minSize,
}: {
   index: number;
   last: boolean;
   size?: number;
   minSize?: number;
   children: ReactNode;
}) {
   return (
      <>
         <ResizablePanel defaultSize={size} minSize={minSize} className="min-w-0 min-h-0">
            {children}
         </ResizablePanel>
         {!last && <ResizableHandle aria-label="패널 크기 조절" />}
      </>
   );
}
