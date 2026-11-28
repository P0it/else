import { useState } from 'react';
import { Check, Copy, Download, Info } from 'lucide-react';
import { Button } from '@/ui/button';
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
import { PendingAction } from '@/patterns/PendingAction';
import { copyText } from '@/lib/clipboard';
import { shotsFor } from '@/features/fixtures';
import type { Project, Shot } from '@/domain/types';

/** Manual handoff first (PRD FR-04): copy prompt → generate in an external tool → import result. */
export function ProductionStage({ project }: { project: Project }) {
   const [shots, setShots] = useState<Shot[]>(() => shotsFor(project.id));
   const [selection, setSelection] = useState<Record<string, string | undefined>>(() =>
      Object.fromEntries(shotsFor(project.id).map((s) => [s.id, s.approvedCandidateId]))
   );
   const [confirming, setConfirming] = useState<Shot | null>(null);

   const approve = (shot: Shot) => {
      const id = selection[shot.id];
      if (!id) return;
      setShots((list) => list.map((s) => (s.id === shot.id ? { ...s, approvedCandidateId: id, status: 'approved' } : s)));
   };

   return (
      <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-8 py-6">
         <div role="note" className="flex items-start gap-3 rounded-card border border-border-subtle bg-surface-raised p-4">
            <Info className="mt-0.5 size-4 shrink-0 text-accent-primary" aria-hidden />
            <div className="flex flex-col gap-1">
               <p className="text-body-lg font-medium">수동 handoff가 기본 경로입니다</p>
               <p className="text-body text-text-secondary">
                  1. 프롬프트 복사 → 2. 이미 구독 중인 외부 생성기에서 직접 생성 → 3. 결과 파일을 해당 샷으로 가져오기. 유료 API 자동 실행이나 승인 없는 비용 발생은 없습니다.
               </p>
            </div>
         </div>

         {shots.map((shot, i) => {
            const no = String(i + 1).padStart(2, '0');
            const sel = selection[shot.id];
            return (
               <section key={shot.id} aria-labelledby={`shot-${shot.id}`} className="flex flex-col gap-3 border-b border-border-subtle pb-6 last:border-b-0">
                  <div className="flex items-center gap-3">
                     <span className="text-mono text-text-muted">#{no}</span>
                     <h2 id={`shot-${shot.id}`} className="text-section truncate" title={shot.title}>
                        {shot.title}
                     </h2>
                     <StatusChip status={shot.status} />
                     <div className="ml-auto flex shrink-0 gap-2">
                        <Button size="xs" variant="outline" onClick={() => copyText(shot.prompt, '프롬프트')}>
                           <Copy aria-hidden />
                           프롬프트 복사
                        </Button>
                        <PendingAction label="결과 가져오기" milestone="M2" icon={Download} />
                     </div>
                  </div>
                  {shot.candidates.length === 0 ? (
                     <p className="text-body rounded-card border border-dashed border-border-strong px-4 py-6 text-center text-text-muted">
                        {shot.sourceType === '생성형'
                           ? '아직 가져온 후보가 없습니다. 프롬프트를 복사해 외부 생성기에서 만든 뒤 가져오세요.'
                           : `${shot.sourceType} 촬영 샷입니다. 촬영본을 라이브러리에 가져오면 여기에 연결됩니다.`}
                     </p>
                  ) : (
                     <>
                        <CandidateStrip
                           label={`Shot ${no} 후보`}
                           candidates={shot.candidates}
                           selectedId={sel}
                           approvedId={shot.approvedCandidateId}
                           onSelect={(id) => setSelection((m) => ({ ...m, [shot.id]: id }))}
                        />
                        <div className="flex items-center justify-between gap-3">
                           <p className="text-meta text-text-muted">후보를 고르는 것만으로는 승인되지 않습니다. 승인은 오른쪽 버튼으로 따로 확정합니다.</p>
                           <Button
                              size="xs"
                              variant="secondary"
                              disabled={!sel || sel === shot.approvedCandidateId}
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

         <AlertDialog open={confirming !== null} onOpenChange={(o) => !o && setConfirming(null)}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>이 후보를 승인할까요?</AlertDialogTitle>
                  <AlertDialogDescription>
                     {confirming?.title} 샷의 승인 후보가 바뀝니다. 이전 승인 후보와 프롬프트 기록은 그대로 남습니다. (데모: 새로고침하면 초기화)
                  </AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction
                     onClick={() => {
                        if (confirming) approve(confirming);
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
