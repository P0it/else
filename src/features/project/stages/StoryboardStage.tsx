import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Clapperboard, Plus } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Inspector, INSPECTOR_BREAKPOINT } from '@/layouts/Inspector';
import { ShotCard } from '@/patterns/ShotCard';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { useMediaQuery } from '@/lib/use-media-query';
import { api, type Project, type Shot } from '@/lib/api';
import { ShotInspector } from '@/features/project/ShotInspector';
import { toCardShot } from '@/features/project/mappers';

function AddShot({ projectId }: { projectId: string }) {
   const qc = useQueryClient();
   const [title, setTitle] = useState('');
   const add = useMutation({
      mutationFn: () => api.createShot(projectId, { title: title.trim() }),
      onSuccess: () => {
         setTitle('');
         qc.invalidateQueries({ queryKey: ['shots', projectId] });
      },
   });
   return (
      <form
         className="flex items-center gap-2"
         onSubmit={(e) => {
            e.preventDefault();
            if (title.trim()) add.mutate();
         }}
      >
         <Input aria-label="새 샷 제목" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="새 샷 제목" className="h-7 w-56" />
         <Button type="submit" size="xs" variant="secondary" disabled={!title.trim() || add.isPending}>
            <Plus aria-hidden />
            샷 추가
         </Button>
      </form>
   );
}

export function StoryboardStage({ project }: { project: Project }) {
   const qc = useQueryClient();
   const wide = useMediaQuery(INSPECTOR_BREAKPOINT);
   const q = useQuery({ queryKey: ['shots', project.id], queryFn: () => api.shots(project.id) });
   const shots = q.data?.shots ?? [];
   const [selectedId, setSelectedId] = useState<string | null>(null);
   const [open, setOpen] = useState(false);

   const reorder = useMutation({
      mutationFn: (ids: string[]) => api.reorderShots(project.id, ids),
      onMutate: async (ids) => {
         await qc.cancelQueries({ queryKey: ['shots', project.id] });
         const prev = qc.getQueryData<{ shots: Shot[] }>(['shots', project.id]);
         if (prev) qc.setQueryData(['shots', project.id], { shots: ids.map((id) => prev.shots.find((s) => s.id === id)!) });
         return { prev };
      },
      onError: (_e, _ids, ctx) => ctx?.prev && qc.setQueryData(['shots', project.id], ctx.prev),
      onSettled: () => qc.invalidateQueries({ queryKey: ['shots', project.id] }),
   });
   const move = (index: number, dir: 'up' | 'down') => {
      const to = dir === 'up' ? index - 1 : index + 1;
      if (to < 0 || to >= shots.length) return;
      const ids = shots.map((s) => s.id);
      [ids[index], ids[to]] = [ids[to], ids[index]];
      reorder.mutate(ids);
   };

   if (q.isError) return <ServerError error={q.error} onRetry={() => q.refetch()} />;
   if (q.isPending) return null;

   const effectiveId = selectedId ?? (wide ? shots[0]?.id : undefined) ?? null;
   const selected = shots.find((s) => s.id === effectiveId);
   const inspectorOpen = selectedId ? open : wide && !!selected;
   const total = shots.reduce((sum, s) => sum + s.durationSec, 0);
   const selectedNo = selected ? String(shots.indexOf(selected) + 1).padStart(2, '0') : '';

   return (
      <div className="flex h-full min-h-0">
         <div className="flex min-w-0 flex-1 flex-col">
            <div className="flex items-center justify-between gap-3 border-b border-border-subtle px-4 py-2">
               <span className="text-body text-text-secondary">
                  {shots.length}샷 · 총 {Math.round(total * 10) / 10}초
               </span>
               <AddShot projectId={project.id} />
            </div>
            <div className="min-h-0 flex-1 overflow-auto p-4">
               {shots.length === 0 ? (
                  <EmptyState icon={Clapperboard} title="아직 샷이 없습니다" description="위에서 샷을 추가하세요. 순서는 각 카드의 위/아래 버튼으로 바꾸고 바로 저장됩니다." />
               ) : (
                  <ol aria-label="샷 목록" className="grid grid-cols-[repeat(auto-fill,minmax(220px,1fr))] gap-3">
                     {shots.map((s, i) => (
                        <li key={s.id} className="min-w-0">
                           <ShotCard
                              shot={toCardShot(s)}
                              index={i}
                              total={shots.length}
                              selected={inspectorOpen && s.id === effectiveId}
                              onSelect={() => {
                                 setSelectedId(s.id);
                                 setOpen(true);
                              }}
                              onMove={(dir) => move(i, dir)}
                           />
                        </li>
                     ))}
                  </ol>
               )}
            </div>
         </div>
         {selected && (
            <Inspector
               open={inspectorOpen}
               onOpenChange={(o) => {
                  setSelectedId(selected.id);
                  setOpen(o);
               }}
               title={`Shot ${selectedNo} · ${selected.title}`}
               description="샷 상세"
            >
               <ShotInspector
                  shot={selected}
                  onDeleted={() => {
                     setSelectedId(null);
                     setOpen(false);
                  }}
               />
            </Inspector>
         )}
      </div>
   );
}
