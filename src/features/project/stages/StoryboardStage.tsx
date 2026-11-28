import { useState } from 'react';
import { ListPlus, Clapperboard } from 'lucide-react';
import { Inspector, INSPECTOR_BREAKPOINT } from '@/layouts/Inspector';
import { ShotCard } from '@/patterns/ShotCard';
import { EmptyState } from '@/patterns/EmptyState';
import { PendingAction } from '@/patterns/PendingAction';
import { useMediaQuery } from '@/lib/use-media-query';
import { shotsFor } from '@/features/fixtures';
import { ShotInspector } from '@/features/project/ShotInspector';
import type { Project, Shot } from '@/domain/types';

export function StoryboardStage({ project }: { project: Project }) {
   const wide = useMediaQuery(INSPECTOR_BREAKPOINT);
   const [shots, setShots] = useState<Shot[]>(() => shotsFor(project.id));
   const [selectedId, setSelectedId] = useState(shots[0]?.id);
   const [open, setOpen] = useState(wide && shots.length > 0);

   if (shots.length === 0) {
      return (
         <EmptyState
            icon={Clapperboard}
            title="아직 샷이 없습니다"
            description="스크립트가 승인되면 샷 리스트를 만들 수 있습니다."
            action={<PendingAction label="샷 추가" milestone="M2" icon={ListPlus} size="sm" />}
         />
      );
   }

   const move = (index: number, dir: 'up' | 'down') =>
      setShots((list) => {
         const to = dir === 'up' ? index - 1 : index + 1;
         if (to < 0 || to >= list.length) return list;
         const next = [...list];
         [next[index], next[to]] = [next[to], next[index]];
         return next;
      });

   const total = shots.reduce((sum, s) => sum + s.durationSec, 0);
   const selected = shots.find((s) => s.id === selectedId);
   const selectedNo = selected ? String(shots.indexOf(selected) + 1).padStart(2, '0') : '';

   return (
      <div className="flex h-full min-h-0">
         <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between border-b border-border-subtle px-4 py-2">
               <span className="text-body text-text-secondary">
                  {shots.length}샷 · 총 {total}초
               </span>
               <span className="text-meta text-text-muted">순서는 각 카드의 위/아래 버튼으로 바꿉니다 (메모리에만 반영)</span>
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-4">
               <ol aria-label="샷 목록" className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
                  {shots.map((s, i) => (
                     <li key={s.id} className="min-w-0">
                        <ShotCard
                           shot={s}
                           index={i}
                           total={shots.length}
                           selected={open && s.id === selectedId}
                           onSelect={() => {
                              setSelectedId(s.id);
                              setOpen(true);
                           }}
                           onMove={(dir) => move(i, dir)}
                        />
                     </li>
                  ))}
               </ol>
            </div>
         </div>
         {selected && (
            <Inspector open={open} onOpenChange={setOpen} title={`Shot ${selectedNo} · ${selected.title}`} description="샷 상세 (데모)">
               <ShotInspector shot={selected} />
            </Inspector>
         )}
      </div>
   );
}
