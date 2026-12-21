import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AudioLines, ChevronLeft, Film, Folder, HardDrive, Image as ImageIcon } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ui/dialog';
import { Skeleton } from '@/ui/skeleton';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { api, ApiError } from '@/lib/api';
import { formatBytes } from '@/lib/format';

const KIND_ICON = { image: ImageIcon, video: Film, audio: AudioLines } as const;

/**
 * In-app browser over approved roots. Browsers cannot reveal a dropped file's local path,
 * so importing-in-place means choosing files the server can already see.
 */
export function ImportDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (v: boolean) => void }) {
   const qc = useQueryClient();
   const [dir, setDir] = useState<string | undefined>(undefined);
   const [selected, setSelected] = useState<Set<string>>(new Set());
   const listing = useQuery({ queryKey: ['fs', dir ?? ''], queryFn: () => api.fsList(dir), enabled: open });
   const files = useMemo(() => listing.data?.entries.filter((e) => e.kind === 'file') ?? [], [listing.data]);
   const allSelected = files.length > 0 && files.every((f) => selected.has(f.path));

   const go = (path: string | undefined) => {
      setDir(path);
   };
   const toggle = (path: string) =>
      setSelected((s) => {
         const n = new Set(s);
         if (n.has(path)) n.delete(path);
         else n.add(path);
         return n;
      });

   const run = useMutation({
      mutationFn: () => api.importAssets([...selected]),
      onSuccess: (r) => {
         toast(`가져오기 작업을 시작했습니다 · ${r.accepted}개${r.rejected.length ? ` (제외 ${r.rejected.length}개)` : ''}`);
         qc.invalidateQueries({ queryKey: ['jobs'] });
         qc.invalidateQueries({ queryKey: ['assets'] });
         setSelected(new Set());
         onOpenChange(false);
      },
   });
   const runError =
      run.error instanceof ApiError
         ? (run.error as ApiError & { rejected?: { code: string }[] }).message
         : run.error
           ? String(run.error)
           : null;

   return (
      <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent className="flex max-h-[80vh] flex-col gap-3 sm:max-w-2xl">
            <DialogHeader>
               <DialogTitle>가져오기</DialogTitle>
               <DialogDescription>허용 폴더(설정에서 바꿀 수 있음) 안의 파일을 고르세요. 복사하지 않고 원본 위치와 해시만 기록합니다.</DialogDescription>
            </DialogHeader>

            <div className="flex min-w-0 items-center gap-2">
               <Button
                  variant="ghost"
                  size="icon"
                  className="size-7"
                  aria-label="상위 폴더"
                  disabled={dir === undefined}
                  onClick={() => go(listing.data?.parent ?? undefined)}
               >
                  <ChevronLeft aria-hidden />
               </Button>
               <span className="text-mono min-w-0 flex-1 truncate text-text-secondary" title={dir ?? '허용 폴더'}>
                  {dir ?? '허용 폴더'}
               </span>
               {files.length > 0 && (
                  <Button
                     size="xs"
                     variant="outline"
                     onClick={() =>
                        setSelected((s) => {
                           const n = new Set(s);
                           files.forEach((f) => (allSelected ? n.delete(f.path) : n.add(f.path)));
                           return n;
                        })
                     }
                  >
                     {allSelected ? '이 폴더 선택 해제' : '이 폴더의 미디어 모두 선택'}
                  </Button>
               )}
            </div>

            <div className="min-h-64 flex-1 overflow-auto rounded-card border border-border-subtle">
               {listing.isError ? (
                  <div className="p-3">
                     <ServerError error={listing.error} onRetry={() => listing.refetch()} />
                  </div>
               ) : listing.isPending ? (
                  <div className="flex flex-col gap-2 p-3">
                     <Skeleton className="h-6 w-2/3" />
                     <Skeleton className="h-6 w-1/2" />
                  </div>
               ) : listing.data.entries.length === 0 ? (
                  <EmptyState
                     icon={dir ? Folder : HardDrive}
                     title={dir ? '이 폴더에 미디어가 없습니다' : '허용된 폴더가 없습니다'}
                     description={dir ? '이미지·영상·오디오 파일만 표시합니다.' : '설정에서 가져올 폴더를 먼저 허용하세요.'}
                     className="py-10"
                  />
               ) : (
                  <ul aria-label="폴더 내용" className="flex flex-col py-1">
                     {listing.data.entries.map((e) => {
                        if (e.kind === 'dir') {
                           return (
                              <li key={e.path}>
                                 <button
                                    type="button"
                                    onClick={() => go(e.path)}
                                    className="text-body flex w-full items-center gap-2 px-3 py-1.5 text-left outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50"
                                 >
                                    {dir ? <Folder className="size-4 shrink-0 text-text-muted" aria-hidden /> : <HardDrive className="size-4 shrink-0 text-text-muted" aria-hidden />}
                                    <span className="truncate" title={e.path}>
                                       {e.name}
                                    </span>
                                 </button>
                              </li>
                           );
                        }
                        const Icon = KIND_ICON[e.mediaKind ?? 'image'];
                        const id = `pick-${e.path}`;
                        return (
                           <li key={e.path} className="flex items-center gap-2 px-3 py-1.5 hover:bg-surface-hover">
                              <Checkbox id={id} checked={selected.has(e.path)} onCheckedChange={() => toggle(e.path)} />
                              <Icon className="size-4 shrink-0 text-text-muted" aria-hidden />
                              <label htmlFor={id} className="text-body min-w-0 flex-1 cursor-pointer truncate" title={e.path}>
                                 {e.name}
                              </label>
                              {e.size !== undefined && <span className="text-meta shrink-0 text-text-muted tabular-nums">{formatBytes(e.size)}</span>}
                           </li>
                        );
                     })}
                  </ul>
               )}
            </div>
            {listing.data?.truncated && <p className="text-meta text-text-muted">항목이 많아 처음 500개만 표시합니다.</p>}
            {runError && (
               <p role="alert" className="text-meta text-danger">
                  {runError}
               </p>
            )}

            <DialogFooter className="items-center">
               <span className="text-meta mr-auto text-text-muted" aria-live="polite">
                  {selected.size}개 선택
               </span>
               <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                  취소
               </Button>
               <Button size="sm" disabled={selected.size === 0 || run.isPending} onClick={() => run.mutate()}>
                  가져오기
               </Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
   );
}

