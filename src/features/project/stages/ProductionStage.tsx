import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Check, Copy, Download, Info } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ui/dialog';
import {
   AlertDialog,
   AlertDialogAction,
   AlertDialogCancel,
   AlertDialogContent,
   AlertDialogDescription,
   AlertDialogFooter,
   AlertDialogHeader,
   AlertDialogTitle,
} from '@/ui/alert-dialog';
import { CandidateStrip } from '@/patterns/CandidateStrip';
import { StatusChip } from '@/patterns/StatusChip';
import { MediaThumb } from '@/patterns/MediaThumb';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { copyText } from '@/lib/clipboard';
import { api, assetThumbUrl, type Project, type Shot } from '@/lib/api';
import { toCardCandidate } from '@/features/project/mappers';
import { cn } from '@/lib/cn';

/** Attach a file already imported into the Library as a candidate for one shot (manual handoff result). */
function AttachDialog({ shot, onOpenChange }: { shot: Shot | null; onOpenChange: (v: boolean) => void }) {
   const qc = useQueryClient();
   const assets = useQuery({ queryKey: ['assets'], queryFn: api.assets, enabled: !!shot });
   const [assetId, setAssetId] = useState<string | null>(null);
   const [provider, setProvider] = useState('');
   const attach = useMutation({
      mutationFn: () => api.addCandidate(shot!.id, { provider: provider.trim(), assetId, prompt: shot!.prompt }),
      onSuccess: () => {
         qc.invalidateQueries({ queryKey: ['shots', shot!.projectId] });
         setAssetId(null);
         setProvider('');
         onOpenChange(false);
      },
   });
   const usable = (assets.data?.assets ?? []).filter((a) => a.kind !== 'audio' && a.status === 'ok');
   return (
      <Dialog open={!!shot} onOpenChange={onOpenChange}>
         <DialogContent className="sm:max-w-2xl">
            <DialogHeader>
               <DialogTitle>결과 가져오기</DialogTitle>
               <DialogDescription>외부 생성기에서 만든 파일을 먼저 라이브러리로 가져온 뒤, 여기서 이 샷의 후보로 연결합니다.</DialogDescription>
            </DialogHeader>
            {assets.isError ? (
               <ServerError error={assets.error} onRetry={() => assets.refetch()} />
            ) : usable.length === 0 ? (
               <EmptyState icon={Download} title="연결할 에셋이 없습니다" description="라이브러리에서 생성 결과 파일을 먼저 가져오세요." className="py-8" />
            ) : (
               <div role="radiogroup" aria-label="후보로 쓸 에셋" className="grid max-h-80 grid-cols-[repeat(auto-fill,minmax(140px,1fr))] gap-2 overflow-auto">
                  {usable.map((a) => (
                     <button
                        key={a.id}
                        type="button"
                        role="radio"
                        aria-checked={assetId === a.id}
                        onClick={() => setAssetId(a.id)}
                        className={cn(
                           'flex min-w-0 flex-col gap-1 rounded-card border border-border-subtle p-1.5 text-left outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50',
                           assetId === a.id && 'border-accent-primary bg-surface-selected'
                        )}
                     >
                        <MediaThumb src={a.hasThumb ? assetThumbUrl(a.id) : undefined} ratio="16/9" alt={a.name} fit="contain" />
                        <span className="text-meta truncate" title={a.name}>
                           {a.name}
                        </span>
                     </button>
                  ))}
               </div>
            )}
            <div className="flex flex-col gap-1.5">
               <Label htmlFor="cand-provider">생성 도구</Label>
               <Input id="cand-provider" value={provider} onChange={(e) => setProvider(e.target.value)} placeholder="예: Kling · 수동" className="h-8" />
               <p className="text-meta text-text-muted">비용은 실제로 확인한 값만 기록합니다. 비워두면 미기록으로 표시됩니다.</p>
            </div>
            <DialogFooter>
               <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                  취소
               </Button>
               <Button size="sm" disabled={!assetId || !provider.trim() || attach.isPending} onClick={() => attach.mutate()}>
                  후보로 연결
               </Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
   );
}

/** Manual handoff first (PRD FR-04): copy prompt → generate in an external tool → import result → attach. */
export function ProductionStage({ project }: { project: Project }) {
   const qc = useQueryClient();
   const q = useQuery({ queryKey: ['shots', project.id], queryFn: () => api.shots(project.id) });
   const shots = q.data?.shots ?? [];
   const [selection, setSelection] = useState<Record<string, string | undefined>>({});
   const [confirming, setConfirming] = useState<Shot | null>(null);
   const [attaching, setAttaching] = useState<Shot | null>(null);
   const approve = useMutation({
      mutationFn: (s: Shot) => api.approveCandidate(s.id, selection[s.id]!),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['shots', project.id] }),
   });

   if (q.isError) return <ServerError error={q.error} onRetry={() => q.refetch()} />;
   if (q.isPending) return null;

   return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-8 py-6">
         <div role="note" className="flex items-start gap-3 rounded-card border border-border-subtle bg-surface-raised p-4">
            <Info className="mt-0.5 size-4 shrink-0 text-accent-primary" aria-hidden />
            <div className="flex flex-col gap-1">
               <p className="text-body-lg font-medium">수동 handoff가 기본 경로입니다</p>
               <p className="text-body text-text-secondary">
                  1. 프롬프트 복사 → 2. 이미 구독 중인 외부 생성기에서 직접 생성 → 3. 결과 파일을 라이브러리로 가져오기 → 4. 이 샷의 후보로 연결. 유료 API 자동 실행이나 승인 없는 비용 발생은 없습니다.
               </p>
            </div>
         </div>

         {shots.length === 0 && <EmptyState icon={Download} title="샷이 없습니다" description="스토리보드에서 샷을 먼저 추가하세요." />}

         {shots.map((shot, i) => {
            const no = String(i + 1).padStart(2, '0');
            const sel = selection[shot.id] ?? shot.approvedCandidateId ?? undefined;
            return (
               <section key={shot.id} aria-labelledby={`shot-${shot.id}`} className="flex flex-col gap-3 border-b border-border-subtle pb-6 last:border-b-0">
                  <div className="flex items-center gap-3">
                     <span className="text-mono text-text-muted">#{no}</span>
                     <h2 id={`shot-${shot.id}`} className="text-section truncate" title={shot.title}>
                        {shot.title}
                     </h2>
                     <StatusChip status={shot.status} />
                     <div className="ml-auto flex shrink-0 gap-2">
                        <Button size="xs" variant="outline" onClick={() => copyText(shot.prompt, '프롬프트')} disabled={!shot.prompt}>
                           <Copy aria-hidden />
                           프롬프트 복사
                        </Button>
                        <Button size="xs" variant="outline" onClick={() => setAttaching(shot)}>
                           <Download aria-hidden />
                           결과 가져오기
                        </Button>
                     </div>
                  </div>
                  {shot.candidates.length === 0 ? (
                     <p className="text-body rounded-card border border-dashed border-border-strong px-4 py-6 text-center text-text-muted">
                        {shot.sourceType === '생성형'
                           ? '아직 후보가 없습니다. 프롬프트를 복사해 외부 생성기에서 만든 뒤 결과를 가져오세요.'
                           : `${shot.sourceType} 촬영 샷입니다. 촬영본을 라이브러리에 가져온 뒤 후보로 연결하세요.`}
                     </p>
                  ) : (
                     <>
                        <CandidateStrip
                           label={`Shot ${no} 후보`}
                           candidates={shot.candidates.map(toCardCandidate)}
                           selectedId={sel}
                           approvedId={shot.approvedCandidateId ?? undefined}
                           onSelect={(id) => setSelection((m) => ({ ...m, [shot.id]: id }))}
                        />
                        <div className="flex items-center justify-between gap-3">
                           <p className="text-meta text-text-muted">후보를 고르는 것만으로는 승인되지 않습니다. 승인은 오른쪽 버튼으로 따로 확정합니다.</p>
                           <Button
                              size="xs"
                              variant="secondary"
                              disabled={!selection[shot.id] || selection[shot.id] === shot.approvedCandidateId}
                              aria-label={`Shot ${no} 선택한 후보 승인`}
                              onClick={() => setConfirming(shot)}
                           >
                              <Check aria-hidden />
                              선택한 후보 승인
                           </Button>
                        </div>
                     </>
                  )}
               </section>
            );
         })}

         <AttachDialog shot={attaching} onOpenChange={(o) => !o && setAttaching(null)} />
         <AlertDialog open={confirming !== null} onOpenChange={(o) => !o && setConfirming(null)}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>이 후보를 승인할까요?</AlertDialogTitle>
                  <AlertDialogDescription>{confirming?.title} 샷의 승인 후보가 바뀝니다. 다른 후보와 프롬프트 기록은 그대로 남습니다.</AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction
                     onClick={() => {
                        if (confirming) approve.mutate(confirming);
                        setConfirming(null);
                     }}
                  >
                     승인
                  </AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </div>
   );
}
