import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Copy, Film, FolderOutput, MessageSquarePlus, Play, RotateCcw, Trash2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Progress } from '@/ui/progress';
import { Textarea } from '@/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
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
import { EmptyState } from '@/patterns/EmptyState';
import { MediaFrame } from '@/patterns/MediaFrame';
import { ServerError } from '@/patterns/ServerError';
import { StatusChip } from '@/patterns/StatusChip';
import { formatTime, jobStatusChip } from '@/patterns/JobRow';
import { ACTIVE_JOB, api, ApiError, renderMediaUrl, type ApprovalChecklist, type Job, type Project, type Render } from '@/lib/api';
import { copyText } from '@/lib/clipboard';
import { formatBytes } from '@/lib/format';
import { FIT_LABELS, PRESET_LABELS, REVIEW_CHECKLIST } from '@/features/labels';

/** 1.25 → "00:01.25" (timecode for notes; deterministic, no locale). */
export function timecode(sec: number) {
   const m = Math.floor(sec / 60);
   const s = sec - m * 60;
   return `${String(m).padStart(2, '0')}:${s.toFixed(2).padStart(5, '0')}`;
}
const renderLabel = (r: Render) => `${r.editVersionLabel ?? '삭제된 버전'} · ${PRESET_LABELS[r.preset]} · ${formatTime(r.createdAt)}`;
const NO_COMPARE = 'none';
const EMPTY_CHECKS: ApprovalChecklist = { quality: false, identity: false, rights: false, facts: false, disclosure: false };

function ApprovalState({ render }: { render: Render }) {
   if (!render.approvedAt) return <span className="text-meta text-text-muted">승인 전</span>;
   return (
      <span className="flex items-center gap-2">
         <StatusChip status="approved" />
         {render.needsReapproval && (
            <span className="text-meta flex items-center gap-1 text-warning">
               <AlertTriangle className="size-3.5" aria-hidden />
               재승인 필요
            </span>
         )}
      </span>
   );
}

function Player({ render, videoRef, label }: { render: Render; videoRef: React.RefObject<HTMLVideoElement | null>; label: string }) {
   return (
      <figure className="flex min-w-0 flex-1 flex-col gap-2">
         <MediaFrame ratio="16/9" className="bg-surface-raised">
            <video
               key={render.id}
               ref={videoRef}
               src={renderMediaUrl(render.id)}
               controls
               preload="metadata"
               aria-label={`${label} 재생: ${renderLabel(render)}`}
               className="absolute inset-0 size-full object-contain"
            />
         </MediaFrame>
         <figcaption className="flex flex-wrap items-center gap-2">
            <span className="text-body font-medium">{label}</span>
            <span className="text-meta text-text-secondary">{renderLabel(render)}</span>
            <ApprovalState render={render} />
         </figcaption>
      </figure>
   );
}

function Notes({ render, videoRef }: { render: Render; videoRef: React.RefObject<HTMLVideoElement | null> }) {
   const qc = useQueryClient();
   const q = useQuery({ queryKey: ['notes', render.id], queryFn: () => api.notes(render.id) });
   const [text, setText] = useState('');
   const add = useMutation({
      mutationFn: () => api.addNote(render.id, { atSec: Math.round((videoRef.current?.currentTime ?? 0) * 100) / 100, text: text.trim() }),
      onSuccess: () => {
         setText('');
         qc.invalidateQueries({ queryKey: ['notes', render.id] });
      },
   });
   const remove = useMutation({ mutationFn: api.deleteNote, onSuccess: () => qc.invalidateQueries({ queryKey: ['notes', render.id] }) });
   const notes = q.data?.notes ?? [];
   return (
      <section aria-labelledby="notes-title" className="flex flex-col gap-3">
         <h2 id="notes-title" className="text-section">
            메모 {notes.length > 0 && <span className="text-text-muted">{notes.length}</span>}
         </h2>
         <form
            className="flex items-end gap-2"
            onSubmit={(e) => {
               e.preventDefault();
               if (text.trim()) add.mutate();
            }}
         >
            <div className="flex min-w-0 flex-1 flex-col gap-1">
               <Label htmlFor="note-text">현재 재생 위치에 메모</Label>
               <Input id="note-text" value={text} onChange={(e) => setText(e.target.value)} placeholder="예: 여기 컷이 너무 빠르다" className="h-8" />
            </div>
            <Button type="submit" size="sm" variant="secondary" disabled={!text.trim() || add.isPending}>
               <MessageSquarePlus aria-hidden />
               메모 추가
            </Button>
         </form>
         {add.error && (
            <p role="alert" className="text-meta text-danger">
               {add.error instanceof ApiError ? add.error.message : '메모를 저장하지 못했습니다'}
            </p>
         )}
         {notes.length === 0 ? (
            <p className="text-meta text-text-muted">아직 메모가 없습니다. 영상을 멈춘 위치에 메모를 남기면 그 시점으로 바로 이동할 수 있습니다.</p>
         ) : (
            <ol aria-label="메모 목록" className="flex flex-col gap-1">
               {notes.map((n) => (
                  <li key={n.id} className="flex items-start gap-2 rounded-card border border-border-subtle p-2">
                     <Button
                        size="xs"
                        variant="ghost"
                        className="text-mono shrink-0"
                        aria-label={`${timecode(n.atSec)} 위치로 이동`}
                        onClick={() => {
                           const v = videoRef.current;
                           if (!v) return;
                           v.currentTime = n.atSec;
                           v.pause();
                        }}
                     >
                        {timecode(n.atSec)}
                     </Button>
                     <p className="text-body min-w-0 flex-1 py-1 break-words">{n.text}</p>
                     <Button size="icon" variant="ghost" className="size-7 shrink-0" aria-label={`${timecode(n.atSec)} 메모 삭제`} onClick={() => remove.mutate(n.id)}>
                        <Trash2 aria-hidden />
                     </Button>
                  </li>
               ))}
            </ol>
         )}
      </section>
   );
}

function ApprovalCard({ render }: { render: Render }) {
   const qc = useQueryClient();
   const [checks, setChecks] = useState<ApprovalChecklist>(EMPTY_CHECKS);
   const [note, setNote] = useState('');
   const [confirmRevoke, setConfirmRevoke] = useState(false);
   useEffect(() => {
      setChecks(EMPTY_CHECKS);
      setNote('');
   }, [render.id]);
   const done = () => qc.invalidateQueries({ queryKey: ['renders', render.projectId] });
   const approve = useMutation({ mutationFn: () => api.approveRender(render.id, { checklist: checks, note }), onSuccess: done });
   const revoke = useMutation({ mutationFn: () => api.revokeApproval(render.id), onSuccess: done });
   const all = REVIEW_CHECKLIST.every((c) => checks[c.key]);

   return (
      <section aria-labelledby="approval-title" className="flex flex-col gap-3 rounded-card border border-border-subtle bg-surface-raised p-4">
         <h2 id="approval-title" className="text-section">
            승인
         </h2>
         {render.approvedAt ? (
            <>
               <p className="text-body flex items-center gap-2">
                  <CheckCircle2 className="size-4 text-success" aria-hidden />
                  {formatTime(render.approvedAt)} 승인
               </p>
               {render.approval?.note && <p className="text-meta text-text-secondary">{render.approval.note}</p>}
               {render.needsReapproval && (
                  <p role="status" className="text-meta flex items-start gap-1.5 text-warning">
                     <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />
                     승인한 뒤 편집이 새 버전으로 저장되었습니다. 이 승인은 {render.editVersionLabel}에만 해당합니다. 새 버전을 렌더해 다시 승인하세요.
                  </p>
               )}
               <Button size="xs" variant="outline" className="self-start" onClick={() => setConfirmRevoke(true)}>
                  승인 취소
               </Button>
            </>
         ) : (
            <>
               <p className="text-meta text-text-muted">직접 보고 확인한 항목만 체크하세요. 모두 확인해야 승인됩니다.</p>
               <ul className="flex flex-col gap-2.5">
                  {REVIEW_CHECKLIST.map((c) => (
                     <li key={c.key} className="flex items-start gap-2">
                        <Checkbox id={`check-${c.key}`} checked={checks[c.key]} onCheckedChange={(v) => setChecks((s) => ({ ...s, [c.key]: v === true }))} className="mt-0.5" />
                        <Label htmlFor={`check-${c.key}`} className="flex flex-col items-start gap-0.5 font-normal">
                           <span className="text-body font-medium">{c.label}</span>
                           <span className="text-meta text-text-muted">{c.hint}</span>
                        </Label>
                     </li>
                  ))}
               </ul>
               <div className="flex flex-col gap-1">
                  <Label htmlFor="approval-note">승인 메모 (선택)</Label>
                  <Textarea id="approval-note" value={note} onChange={(e) => setNote(e.target.value)} rows={2} />
               </div>
               <Button size="sm" disabled={!all || approve.isPending} onClick={() => approve.mutate()}>
                  <CheckCircle2 aria-hidden />이 렌더 승인
               </Button>
            </>
         )}
         <AlertDialog open={confirmRevoke} onOpenChange={setConfirmRevoke}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>승인을 취소할까요?</AlertDialogTitle>
                  <AlertDialogDescription>이 렌더를 다시 내보내려면 검토 항목을 다시 확인해야 합니다. 이미 내보낸 파일은 그대로 남습니다.</AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>닫기</AlertDialogCancel>
                  <AlertDialogAction onClick={() => revoke.mutate()}>승인 취소</AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </section>
   );
}

function ExportJobRow({ job, onRetry }: { job: Job; onRetry: () => void }) {
   return (
      <li className="flex flex-col gap-1.5 rounded-card border border-border-subtle p-3">
         <div className="flex items-center gap-2">
            <StatusChip status={jobStatusChip(job.status)} />
            <span className="text-meta ml-auto text-text-muted">{formatTime(job.createdAt)}</span>
         </div>
         {ACTIVE_JOB.includes(job.status) && job.progress != null && <Progress value={Math.round(job.progress * 100)} aria-label="내보내기 진행률" />}
         {job.error && <p className="text-meta break-words text-danger">{job.error}</p>}
         {['failed', 'canceled', 'interrupted'].includes(job.status) && (
            <Button size="xs" variant="outline" className="self-start" onClick={onRetry}>
               <RotateCcw aria-hidden />
               다시 시도
            </Button>
         )}
      </li>
   );
}

function ExportCard({ project, render }: { project: Project; render: Render }) {
   const qc = useQueryClient();
   const q = useQuery({
      queryKey: ['exports', project.id],
      queryFn: () => api.exports(project.id),
      refetchInterval: (query) => (query.state.data?.jobs.some((j) => ACTIVE_JOB.includes(j.status)) ? 1000 : false),
   });
   const [target, setTarget] = useState('workspace');
   const done = () => qc.invalidateQueries({ queryKey: ['exports', project.id] });
   const start = useMutation({ mutationFn: () => api.exportRender(project.id, { renderId: render.id, target }), onSuccess: done });
   const retry = useMutation({ mutationFn: (id: string) => api.retryJob(id), onSuccess: done });
   const exported = (q.data?.exports ?? []).filter((e) => e.renderId === render.id);
   const doneJobs = new Set(exported.map((e) => e.jobId));
   const open = (q.data?.jobs ?? []).filter((j) => j.status !== 'succeeded' && !doneJobs.has(j.id) && (j.input as { renderId?: string }).renderId === render.id);

   return (
      <section aria-labelledby="export-title" className="flex flex-col gap-3 rounded-card border border-border-subtle bg-surface-raised p-4">
         <h2 id="export-title" className="text-section">
            내보내기
         </h2>
         {!render.approvedAt ? (
            <p className="text-meta text-text-muted">승인한 렌더만 내보낼 수 있습니다.</p>
         ) : (
            <>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="export-target">저장 위치</Label>
                  <Select value={target} onValueChange={setTarget}>
                     <SelectTrigger id="export-target" className="text-body h-8">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {(q.data?.targets ?? [{ id: 'workspace', label: '작업 폴더 exports', path: '' }]).map((t) => (
                           <SelectItem key={t.id} value={t.id}>
                              {t.label}
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
               </div>
               <Button size="sm" disabled={start.isPending} onClick={() => start.mutate()}>
                  <FolderOutput aria-hidden />
                  MP4 + 매니페스트 내보내기
               </Button>
               <p className="text-meta text-text-muted">새 폴더를 만들어 복사하고, 해시와 해상도·길이·오디오를 확인합니다. 기존 파일은 덮어쓰지 않습니다.</p>
               {start.error && (
                  <p role="alert" className="text-meta text-danger">
                     {start.error instanceof ApiError ? start.error.message : '내보내기를 시작하지 못했습니다'}
                  </p>
               )}
            </>
         )}
         {open.length > 0 && (
            <ul aria-label="진행 중이거나 실패한 내보내기" className="flex flex-col gap-2">
               {open.map((j) => (
                  <ExportJobRow key={j.id} job={j} onRetry={() => retry.mutate(j.id)} />
               ))}
            </ul>
         )}
         {exported.length > 0 && (
            <ul aria-label="내보낸 파일" className="flex flex-col gap-2">
               {exported.map((e) => (
                  <li key={e.id} className="flex flex-col gap-1 rounded-card border border-border-subtle p-3">
                     <span className="text-body font-medium break-all">{e.file}</span>
                     <span className="text-meta break-all text-text-secondary">{e.folder}</span>
                     <span className="text-meta text-text-muted">
                        {formatBytes(e.sizeBytes)} · SHA-256 {e.sha256.slice(0, 12)} · {formatTime(e.createdAt)}
                     </span>
                     <Button size="xs" variant="ghost" className="self-start" onClick={() => copyText(e.folder, '폴더 경로')}>
                        <Copy aria-hidden />
                        폴더 경로 복사
                     </Button>
                  </li>
               ))}
            </ul>
         )}
      </section>
   );
}

/** Review (PRD FR-06): watch and compare real renders, timecoded notes, human approval checklist, export of approved renders. */
export function ReviewStage({ project }: { project: Project }) {
   const q = useQuery({ queryKey: ['renders', project.id], queryFn: () => api.renders(project.id) });
   const renders = useMemo(() => q.data?.renders ?? [], [q.data]);
   const [aId, setAId] = useState<string | null>(null);
   const [bId, setBId] = useState<string>(NO_COMPARE);
   const aRef = useRef<HTMLVideoElement>(null);
   const bRef = useRef<HTMLVideoElement>(null);

   if (q.isError) return <ServerError error={q.error} onRetry={() => q.refetch()} />;
   if (q.isPending) return null;
   if (renders.length === 0)
      return <EmptyState icon={Film} title="리뷰할 렌더가 없습니다" description="편집 단계에서 버전을 저장하고 렌더하면 여기서 재생, 비교, 메모, 승인, 내보내기를 합니다." />;

   const a = renders.find((r) => r.id === aId) ?? renders[0];
   const b = bId === NO_COMPARE ? undefined : renders.find((r) => r.id === bId && r.id !== a.id);
   const playBoth = () => {
      for (const v of [aRef.current, bRef.current]) {
         if (!v) continue;
         v.currentTime = 0;
         void v.play().catch(() => undefined);
      }
   };

   return (
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)_320px] gap-6 px-8 py-6">
         <section aria-label="리뷰" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-end gap-3">
               <div className="flex flex-col gap-1">
                  <Label htmlFor="review-a">보는 렌더</Label>
                  <Select value={a.id} onValueChange={setAId}>
                     <SelectTrigger id="review-a" className="text-body h-8 w-auto">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {renders.map((r) => (
                           <SelectItem key={r.id} value={r.id}>
                              {renderLabel(r)}
                              {r.approvedAt ? ' · 승인됨' : ''}
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
               </div>
               <div className="flex flex-col gap-1">
                  <Label htmlFor="review-b">비교</Label>
                  <Select value={b ? b.id : NO_COMPARE} onValueChange={setBId} disabled={renders.length < 2}>
                     <SelectTrigger id="review-b" className="text-body h-8 w-auto">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        <SelectItem value={NO_COMPARE}>비교 안 함</SelectItem>
                        {renders
                           .filter((r) => r.id !== a.id)
                           .map((r) => (
                              <SelectItem key={r.id} value={r.id}>
                                 {renderLabel(r)}
                              </SelectItem>
                           ))}
                     </SelectContent>
                  </Select>
               </div>
               {b && (
                  <Button size="sm" variant="outline" onClick={playBoth}>
                     <Play aria-hidden />
                     처음부터 함께 재생
                  </Button>
               )}
            </div>
            <div className="flex gap-4">
               <Player render={a} videoRef={aRef} label={b ? 'A' : '렌더'} />
               {b && <Player render={b} videoRef={bRef} label="B" />}
            </div>
            <p className="text-meta text-text-muted">
               {a.width}×{a.height} · {a.durationSec.toFixed(2)}초 · {formatBytes(a.sizeBytes)} · {FIT_LABELS[a.fit]}
            </p>
            <Notes key={a.id} render={a} videoRef={aRef} />
         </section>
         <aside aria-label="승인과 내보내기" className="flex min-w-0 flex-col gap-4">
            <ApprovalCard render={a} />
            <ExportCard project={project} render={a} />
         </aside>
      </div>
   );
}
