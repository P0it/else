import { useEffect, useMemo, useRef, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowDown, ArrowUp, Clapperboard, ListVideo, Play, Plus, RotateCcw, Save, Scissors, Trash2 } from 'lucide-react';
import { Button } from '@/ui/button';
import { Checkbox } from '@/ui/checkbox';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Progress } from '@/ui/progress';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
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
import { EmptyState } from '@/patterns/EmptyState';
import { MediaFrame } from '@/patterns/MediaFrame';
import { MediaThumb } from '@/patterns/MediaThumb';
import { ServerError } from '@/patterns/ServerError';
import { StatusChip } from '@/patterns/StatusChip';
import { jobStatusChip, formatTime } from '@/patterns/JobRow';
import {
   ACTIVE_JOB,
   api,
   ApiError,
   assetMediaUrl,
   assetThumbUrl,
   renderMediaUrl,
   type Asset,
   type AudioMix,
   type AudioTrack,
   type Caption,
   type EditClip,
   type Job,
   type Project,
   type Render,
   type RenderFit,
   type RenderPresetId,
} from '@/lib/api';
import { formatBytes, formatDuration } from '@/lib/format';
import { cn } from '@/lib/cn';
import { FIT_LABELS, PRESET_LABELS } from '@/features/labels';
import {
   audioProblem,
   captionProblem,
   clipFor,
   clipLength,
   clipProblem,
   clipsFromShots,
   isUsableSource,
   move,
   round2,
   sameAudio,
   sameCaptions,
   sameClips,
   sameMix,
   totalLength,
} from '@/features/project/edit-model';
import { AudioPanel } from '@/features/project/stages/AudioPanel';
import { CaptionsPanel } from '@/features/project/stages/CaptionsPanel';
import { EditPreview } from '@/features/project/stages/EditPreview';
import { CutsPanel } from '@/features/project/stages/CutsPanel';
import { UploadButton, UploadStatus, useFileDrop, useUploader } from '@/features/library/upload';

const sec = (n: number) => `${n.toFixed(2)}초`;
const DEFAULT_MIX: AudioMix = { originalGainDb: 0, ducking: true };

/** Pick a library video/image to append as a clip. Project-linked sources are listed first. */
function SourceDialog({
   open,
   onOpenChange,
   assets,
   linked,
   onPick,
   onUploaded,
}: {
   open: boolean;
   onOpenChange: (v: boolean) => void;
   assets: Asset[];
   linked: Set<string>;
   onPick: (a: Asset) => void;
   /** Files uploaded from this dialog, in order, once they are in the library: appended as clips. */
   onUploaded: (a: Asset[]) => void;
}) {
   const qc = useQueryClient();
   const usable = assets.filter(isUsableSource).sort((a, b) => Number(linked.has(b.id)) - Number(linked.has(a.id)));
   const uploader = useUploader((ids) => {
      const all = qc.getQueryData<{ assets: Asset[] }>(['assets'])?.assets ?? [];
      const added = ids.map((id) => all.find((a) => a.id === id)).filter((a): a is Asset => !!a && isUsableSource(a));
      if (added.length) onUploaded(added);
   });
   const drop = useFileDrop((files) => void uploader.upload(files), uploader.busy);
   return (
      <Dialog open={open} onOpenChange={(o) => !uploader.busy && onOpenChange(o)}>
         <DialogContent className="sm:max-w-2xl" {...drop.handlers}>
            <DialogHeader>
               <DialogTitle>클립 추가</DialogTitle>
               <DialogDescription>라이브러리의 영상이나 이미지를 편집 끝에 붙입니다. 컴퓨터의 파일은 끌어다 놓거나 '파일 올리기'로 바로 넣을 수 있습니다. 원본 파일은 바뀌지 않습니다.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-2">
               <div className={cn('flex items-center gap-2 rounded-card border border-dashed px-3 py-2', drop.over ? 'border-border-strong bg-surface-hover' : 'border-border-subtle')}>
                  <UploadButton variant={usable.length === 0 ? 'default' : 'secondary'} onFiles={(files) => void uploader.upload(files)} disabled={uploader.busy} />
                  <span className="text-meta text-text-muted">또는 영상·사진 파일을 여기로 끌어다 놓으세요</span>
               </div>
               <UploadStatus state={uploader.state} error={uploader.error} />
            </div>
            {usable.length === 0 ? (
               <EmptyState icon={ListVideo} title="라이브러리에 쓸 수 있는 소스가 없습니다" description="위에서 파일을 올리면 라이브러리에 들어가고 바로 클립으로 붙습니다." className="py-8" />
            ) : (
               <ul aria-label="소스" className="grid max-h-96 grid-cols-[repeat(auto-fill,minmax(150px,1fr))] gap-2 overflow-auto">
                  {usable.map((a) => (
                     <li key={a.id}>
                        <button
                           type="button"
                           onClick={() => onPick(a)}
                           className="flex w-full min-w-0 flex-col gap-1 rounded-card border border-border-subtle p-1.5 text-left outline-none hover:bg-surface-hover focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                           <MediaThumb src={a.hasThumb ? assetThumbUrl(a.id) : undefined} ratio="16/9" alt="" fit="contain" kind={a.kind} duration={formatDuration(a.durationSec)} />
                           <span className="text-meta truncate" title={a.name}>
                              {a.name}
                           </span>
                           <span className="sr-only"> 추가</span>
                           {linked.has(a.id) && <span className="text-meta text-text-muted">이 프로젝트</span>}
                        </button>
                     </li>
                  ))}
               </ul>
            )}
            <DialogFooter>
               <Button variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                  닫기
               </Button>
            </DialogFooter>
         </DialogContent>
      </Dialog>
   );
}

/** Preview of the selected clip's source with "set in/out from playhead" and range playback. */
function ClipPreview({ clip, asset, onChange }: { clip: EditClip; asset: Asset; onChange: (c: EditClip) => void }) {
   const ref = useRef<HTMLVideoElement>(null);
   const stopAt = useRef<number | null>(null);
   const playRange = () => {
      const v = ref.current;
      if (!v) return;
      v.currentTime = clip.inSec;
      stopAt.current = clip.outSec;
      void v.play().catch(() => undefined);
   };
   const at = () => round2(ref.current?.currentTime ?? 0);
   return (
      <div className="flex flex-col gap-2">
         <MediaFrame ratio="16/9" className="bg-surface-raised">
            {asset.kind === 'video' ? (
               <video
                  key={asset.id}
                  ref={ref}
                  src={assetMediaUrl(asset.id)}
                  controls
                  preload="metadata"
                  aria-label={`${asset.name} 미리보기`}
                  className="absolute inset-0 size-full object-contain"
                  onTimeUpdate={(e) => {
                     if (stopAt.current !== null && e.currentTarget.currentTime >= stopAt.current) {
                        e.currentTarget.pause();
                        stopAt.current = null;
                     }
                  }}
               />
            ) : (
               <img src={assetMediaUrl(asset.id)} alt={asset.name} className="absolute inset-0 size-full object-contain" />
            )}
         </MediaFrame>
         {asset.kind === 'video' && (
            <div className="flex flex-wrap items-center gap-2">
               <Button size="xs" variant="outline" onClick={() => onChange({ ...clip, inSec: Math.min(at(), round2(clip.outSec - 0.1)) })}>
                  현재 위치를 시작점으로
               </Button>
               <Button size="xs" variant="outline" onClick={() => onChange({ ...clip, outSec: Math.max(at(), round2(clip.inSec + 0.1)) })}>
                  현재 위치를 끝점으로
               </Button>
               <Button size="xs" variant="ghost" onClick={playRange}>
                  <Play aria-hidden />
                  구간 재생
               </Button>
            </div>
         )}
      </div>
   );
}

function NumberField({ id, label, value, onChange, disabled }: { id: string; label: string; value: number; onChange: (n: number) => void; disabled?: boolean }) {
   const [text, setText] = useState(String(value));
   useEffect(() => setText(String(value)), [value]);
   return (
      <div className="flex flex-col gap-1">
         <Label htmlFor={id} className="text-meta text-text-muted">
            {label}
         </Label>
         <Input
            id={id}
            type="number"
            inputMode="decimal"
            step={0.1}
            min={0}
            value={text}
            disabled={disabled}
            className="h-7 w-24"
            onChange={(e) => {
               setText(e.target.value);
               const n = Number(e.target.value);
               if (e.target.value !== '' && Number.isFinite(n)) onChange(round2(n));
            }}
         />
      </div>
   );
}

function RenderJobRow({ job, onRetry, retrying }: { job: Job; onRetry: () => void; retrying: boolean }) {
   const active = ACTIVE_JOB.includes(job.status);
   const input = job.input as { preset?: RenderPresetId } | null;
   return (
      <li className="flex flex-col gap-1.5 rounded-card border border-border-subtle p-3">
         <div className="flex items-center gap-2">
            <StatusChip status={jobStatusChip(job.status)} />
            <span className="text-body truncate">{input?.preset ? PRESET_LABELS[input.preset] : '렌더'}</span>
            <span className="text-meta ml-auto shrink-0 text-text-muted">{formatTime(job.createdAt)}</span>
         </div>
         {active && job.progress != null && <Progress value={Math.round(job.progress * 100)} aria-label="렌더 진행률" />}
         {job.error && (
            <p className="text-meta break-words text-danger" title={job.error}>
               {job.error}
            </p>
         )}
         {['failed', 'canceled', 'interrupted'].includes(job.status) && (
            <Button size="xs" variant="outline" className="self-start" onClick={onRetry} disabled={retrying}>
               <RotateCcw aria-hidden />
               다시 시도
            </Button>
         )}
      </li>
   );
}

function RenderCard({ render }: { render: Render }) {
   const vertical = render.height > render.width;
   return (
      <li className="flex flex-col gap-2 rounded-card border border-border-subtle p-3">
         <MediaFrame ratio={vertical ? '9/16' : '16/9'} className={cn('bg-surface-raised', vertical && 'mx-auto max-w-40')}>
            <video src={renderMediaUrl(render.id)} controls preload="metadata" aria-label={`렌더 ${render.editVersionLabel ?? ''} 재생`} className="absolute inset-0 size-full object-contain" />
         </MediaFrame>
         <div className="flex flex-col gap-0.5">
            <span className="text-body font-medium">
               {render.editVersionLabel ?? '삭제된 버전'} · {PRESET_LABELS[render.preset]}
            </span>
            <span className="text-meta text-text-muted">
               {render.width}×{render.height} · {sec(render.durationSec)} · {formatBytes(render.sizeBytes)} · {FIT_LABELS[render.fit]}
            </span>
            {(render.captionsBurned || render.loudness === 'platform') && (
               <span className="text-meta text-text-muted">{[render.captionsBurned && '자막 입힘', render.loudness === 'platform' && '음량 -14 LUFS'].filter(Boolean).join(' · ')}</span>
            )}
            <span className="text-meta text-text-muted">{formatTime(render.createdAt)}</span>
         </div>
      </li>
   );
}

/**
 * Edit (PRD FR-05, M3a): non-destructive edit decision list on one video track — ordered clips with in/out points —
 * saved as append-only versions, rendered by FFmpeg into new MP4 files. Not a timeline NLE.
 */
export function EditStage({ project }: { project: Project }) {
   const qc = useQueryClient();
   const versionsQ = useQuery({ queryKey: ['edits', project.id], queryFn: () => api.edits(project.id) });
   const assetsQ = useQuery({ queryKey: ['assets'], queryFn: api.assets });
   const shotsQ = useQuery({ queryKey: ['shots', project.id], queryFn: () => api.shots(project.id) });
   const rendersQ = useQuery({
      queryKey: ['renders', project.id],
      queryFn: () => api.renders(project.id),
      refetchInterval: (q) => ([...(q.state.data?.jobs ?? []), ...(q.state.data?.transcriptions ?? []), ...(q.state.data?.voiceJobs ?? []), ...(q.state.data?.silenceJobs ?? [])].some((j) => ACTIVE_JOB.includes(j.status)) ? 1000 : false),
   });

   const versions = useMemo(() => versionsQ.data?.versions ?? [], [versionsQ.data]);
   const assetsById = useMemo(() => new Map((assetsQ.data?.assets ?? []).map((a) => [a.id, a])), [assetsQ.data]);
   const linked = useMemo(() => new Set(project.assets.map((a) => a.id)), [project.assets]);

   const [baseId, setBaseId] = useState<string | null>(null);
   const [clips, setClips] = useState<EditClip[]>([]);
   const [captions, setCaptions] = useState<Caption[]>([]);
   const [audio, setAudio] = useState<AudioTrack[]>([]);
   const [mix, setMix] = useState<AudioMix>(DEFAULT_MIX);
   const [burnCaptions, setBurnCaptions] = useState(true);
   const [loudness, setLoudness] = useState(true);
   const [selected, setSelected] = useState(0);
   const [adding, setAdding] = useState(false);
   const [confirm, setConfirm] = useState<{ title: string; description: string; run: () => void } | null>(null);
   const [preset, setPreset] = useState<RenderPresetId>('16:9-1080');
   const [fit, setFit] = useState<RenderFit>('contain');
   const [notice, setNotice] = useState<string | null>(null);

   const base = versions.find((v) => v.id === baseId);
   // Start from the latest saved version once it loads.
   useEffect(() => {
      if (baseId === null && versions.length) {
         setBaseId(versions[0].id);
         setClips(versions[0].clips);
         setCaptions(versions[0].captions ?? []);
         setAudio(versions[0].audio ?? []);
         setMix(versions[0].mix ?? DEFAULT_MIX);
      }
   }, [versions, baseId]);

   const dirty =
      !sameClips(clips, base?.clips ?? []) || !sameCaptions(captions, base?.captions ?? []) || !sameAudio(audio, base?.audio ?? []) || !sameMix(mix, base?.mix ?? DEFAULT_MIX);
   const problems = clips.map((c) => clipProblem(c, assetsById.get(c.assetId)));
   const total = totalLength(clips);
   const hasProblems = problems.some(Boolean) || captions.some((c) => captionProblem(c, total)) || audio.some((t) => audioProblem(t, assetsById.get(t.assetId), total));
   const current = clips[Math.min(selected, clips.length - 1)];
   const currentAsset = current && assetsById.get(current.assetId);

   const save = useMutation({
      mutationFn: () => api.createEdit(project.id, { clips, captions, audio, mix, parentId: base?.id ?? null }),
      onSuccess: (v) => {
         qc.setQueryData(['edits', project.id], { versions: [v, ...versions] });
         setBaseId(v.id);
         setClips(v.clips);
         setCaptions(v.captions);
         setAudio(v.audio);
         setMix(v.mix);
      },
   });
   const render = useMutation({
      mutationFn: async () => {
         const version = dirty || !base ? await save.mutateAsync() : base;
         return api.render(project.id, { editVersionId: version.id, preset, fit, burnCaptions: burnCaptions && captions.length > 0, loudness: loudness ? 'platform' : 'off' });
      },
      onSuccess: () => qc.invalidateQueries({ queryKey: ['renders', project.id] }),
   });
   const retry = useMutation({
      mutationFn: (jobId: string) => api.retryJob(jobId),
      onSuccess: () => qc.invalidateQueries({ queryKey: ['renders', project.id] }),
   });

   const guard = (title: string, run: () => void) => {
      if (!dirty) return run();
      setConfirm({ title, description: '저장하지 않은 클립·자막·소리 변경이 사라집니다. 저장된 버전은 그대로 남습니다.', run });
   };
   const update = (i: number, c: EditClip) => setClips((list) => list.map((x, j) => (j === i ? c : x)));
   const fillFromShots = () => {
      const r = clipsFromShots(shotsQ.data?.shots ?? [], assetsById);
      setClips(r.clips);
      setSelected(0);
      setNotice(r.skipped.length ? `승인된 후보가 없어 건너뛴 샷: ${r.skipped.join(', ')}` : null);
   };
   const approvedShots = (shotsQ.data?.shots ?? []).filter((s) => s.approvedCandidateId).length;

   const error = versionsQ.error ?? assetsQ.error;
   if (error) return <ServerError error={error} onRetry={() => (versionsQ.refetch(), assetsQ.refetch())} />;
   if (versionsQ.isPending || assetsQ.isPending) return null;

   const renders = rendersQ.data?.renders ?? [];
   const renderedJobIds = new Set(renders.map((r) => r.jobId));
   const openJobs = (rendersQ.data?.jobs ?? []).filter((j) => j.status !== 'succeeded' && !renderedJobIds.has(j.id));
   const saveError = save.error ?? render.error;

   return (
      <div className="mx-auto grid w-full max-w-6xl grid-cols-[minmax(0,1fr)_320px] gap-6 px-8 py-6">
         <section aria-label="편집" className="flex min-w-0 flex-col gap-4">
            <div className="flex flex-wrap items-center gap-2">
               <Select
                  value={baseId ?? undefined}
                  onValueChange={(id) =>
                     guard('다른 버전을 열까요?', () => {
                        const v = versions.find((x) => x.id === id);
                        if (!v) return;
                        setBaseId(v.id);
                        setClips(v.clips);
                        setCaptions(v.captions ?? []);
                        setAudio(v.audio ?? []);
                        setMix(v.mix ?? DEFAULT_MIX);
                        setSelected(0);
                     })
                  }
                  disabled={versions.length === 0}
               >
                  <SelectTrigger aria-label="편집 버전" className="text-body h-7 w-auto gap-1.5">
                     <SelectValue placeholder="저장된 버전 없음" />
                  </SelectTrigger>
                  <SelectContent>
                     {versions.map((v) => (
                        <SelectItem key={v.id} value={v.id}>
                           {v.label} · 클립 {v.clips.length}개{v.captions?.length ? ` · 자막 ${v.captions.length}개` : ''} · {formatTime(v.createdAt)}
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
               <span className="text-meta text-text-muted" aria-live="polite">
                  {dirty ? '저장하지 않은 변경 있음' : base ? '저장됨' : ''}
               </span>
               <div className="ml-auto flex gap-2">
                  <Button
                     size="xs"
                     variant="outline"
                     disabled={approvedShots === 0}
                     title={approvedShots === 0 ? '제작 단계에서 샷 후보를 승인하면 쓸 수 있습니다' : undefined}
                     onClick={() => (clips.length ? setConfirm({ title: '샷 순서로 다시 채울까요?', description: '지금 클립 목록을 승인된 샷 후보로 바꿉니다. 저장된 버전은 그대로 남습니다.', run: fillFromShots }) : fillFromShots())}
                  >
                     <Clapperboard aria-hidden />
                     샷 순서로 채우기
                  </Button>
                  {clips.length > 0 && (
                     <Button size="xs" variant="outline" onClick={() => setAdding(true)}>
                        <Plus aria-hidden />
                        클립 추가
                     </Button>
                  )}
                  <Button size="xs" disabled={!dirty || clips.length === 0 || hasProblems || save.isPending} onClick={() => save.mutate()}>
                     <Save aria-hidden />
                     버전 저장
                  </Button>
               </div>
            </div>
            {notice && (
               <p role="status" className="text-meta text-text-secondary">
                  {notice}
               </p>
            )}
            {saveError && (
               <p role="alert" className="text-meta text-danger">
                  {saveError instanceof ApiError ? saveError.message : '저장하지 못했습니다'}
               </p>
            )}

            {clips.length === 0 ? (
               <EmptyState
                  icon={Scissors}
                  title="클립이 없습니다"
                  description="찍어 둔 영상을 올리거나 라이브러리에서 고르세요. 제작 단계에서 승인한 샷 후보로 채울 수도 있습니다. 편집은 원본을 바꾸지 않고 시작·끝 지점과 순서만 기록합니다."
                  action={
                     <Button size="sm" onClick={() => setAdding(true)}>
                        <Plus aria-hidden />
                        클립 추가
                     </Button>
                  }
               />
            ) : (
               <>
                  {current && currentAsset && <ClipPreview clip={current} asset={currentAsset} onChange={(c) => update(Math.min(selected, clips.length - 1), c)} />}
                  <div className="flex items-baseline justify-between">
                     <h2 className="text-section">클립 {clips.length}개</h2>
                     <span className="text-mono text-text-secondary">총 {sec(total)}</span>
                  </div>
                  <ol aria-label="클립 순서" className="flex flex-col gap-2">
                     {clips.map((c, i) => {
                        const a = assetsById.get(c.assetId);
                        const no = String(i + 1).padStart(2, '0');
                        const isSel = i === Math.min(selected, clips.length - 1);
                        return (
                           <li
                              key={c.id}
                              className={cn('flex items-center gap-3 rounded-card border border-border-subtle p-2', isSel && 'border-accent-primary bg-surface-selected')}
                           >
                              <button
                                 type="button"
                                 onClick={() => setSelected(i)}
                                 aria-pressed={isSel}
                                 className="flex w-56 min-w-0 shrink-0 items-center gap-2 rounded-control text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                              >
                                 <span className="text-mono text-text-muted">#{no}</span>
                                 <MediaThumb src={a?.hasThumb ? assetThumbUrl(a.id) : undefined} ratio="16/9" alt="" status={a?.status === 'missing' ? 'missing' : 'ok'} kind={a?.kind} className="w-20 shrink-0" />
                                 <span className="text-body truncate" title={a?.name}>
                                    {a?.name ?? '알 수 없는 에셋'}
                                 </span>
                              </button>
                              <div className="flex min-w-0 flex-1 flex-col gap-1">
                                 <div className="flex items-end gap-2">
                                    <NumberField id={`in-${c.id}`} label="시작(초)" value={c.inSec} disabled={a?.kind === 'image'} onChange={(n) => update(i, { ...c, inSec: n })} />
                                    <NumberField id={`out-${c.id}`} label={a?.kind === 'image' ? '길이(초)' : '끝(초)'} value={c.outSec} onChange={(n) => update(i, { ...c, outSec: n })} />
                                    <span className="text-mono pb-1 text-text-secondary">{sec(clipLength(c))}</span>
                                 </div>
                                 {problems[i] && (
                                    <p className="text-meta text-danger" role="alert">
                                       {problems[i]}
                                    </p>
                                 )}
                              </div>
                              <div className="flex shrink-0 gap-1">
                                 <Button size="icon" variant="ghost" className="size-7" aria-label={`${no}번 클립 위로`} disabled={i === 0} onClick={() => (setClips((l) => move(l, i, i - 1)), setSelected(i - 1))}>
                                    <ArrowUp aria-hidden />
                                 </Button>
                                 <Button
                                    size="icon"
                                    variant="ghost"
                                    className="size-7"
                                    aria-label={`${no}번 클립 아래로`}
                                    disabled={i === clips.length - 1}
                                    onClick={() => (setClips((l) => move(l, i, i + 1)), setSelected(i + 1))}
                                 >
                                    <ArrowDown aria-hidden />
                                 </Button>
                                 <Button size="icon" variant="ghost" className="size-7" aria-label={`${no}번 클립 빼기`} onClick={() => (setClips((l) => l.filter((_, j) => j !== i)), setSelected(Math.max(0, i - 1)))}>
                                    <Trash2 aria-hidden />
                                 </Button>
                              </div>
                           </li>
                        );
                     })}
                  </ol>
                  <CaptionsPanel
                     projectId={project.id}
                     captions={captions}
                     onChange={setCaptions}
                     total={total}
                     base={base}
                     dirty={dirty}
                     transcriptions={rendersQ.data?.transcriptions ?? []}
                  />
                  <CutsPanel
                     projectId={project.id}
                     base={base}
                     dirty={dirty}
                     state={{ clips, captions, audio }}
                     onChange={(s) => {
                        setClips(s.clips);
                        setCaptions(s.captions);
                        setAudio(s.audio);
                        setSelected(0);
                     }}
                     assetsById={assetsById}
                     silenceJobs={rendersQ.data?.silenceJobs ?? []}
                     transcriptions={rendersQ.data?.transcriptions ?? []}
                  />
                  <AudioPanel
                     projectId={project.id}
                     audio={audio}
                     onChange={setAudio}
                     mix={mix}
                     onMixChange={setMix}
                     total={total}
                     assets={assetsQ.data?.assets ?? []}
                     linked={linked}
                     voiceJobs={rendersQ.data?.voiceJobs ?? []}
                  />
               </>
            )}
         </section>

         <aside aria-label="렌더" className="flex min-w-0 flex-col gap-4">
            {clips.length > 0 && (
               <EditPreview
                  projectId={project.id}
                  request={{ clips, captions, audio, mix, aspect: preset.startsWith('9:16') ? '9:16' : '16:9', fit, burnCaptions: burnCaptions && captions.length > 0, loudness: loudness ? 'platform' : 'off' }}
                  blocked={hasProblems ? '빨간 표시가 있는 클립·자막·소리를 먼저 고치세요' : null}
               />
            )}
            <div className="flex flex-col gap-3 rounded-card border border-border-subtle bg-surface-raised p-4">
               <h2 className="text-section">렌더</h2>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="render-preset">화면 비율 · 해상도</Label>
                  <Select value={preset} onValueChange={(v) => setPreset(v as RenderPresetId)}>
                     <SelectTrigger id="render-preset" className="text-body h-8">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {(Object.keys(PRESET_LABELS) as RenderPresetId[]).map((p) => (
                           <SelectItem key={p} value={p}>
                              {PRESET_LABELS[p]}
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="render-fit">비율이 다를 때</Label>
                  <Select value={fit} onValueChange={(v) => setFit(v as RenderFit)}>
                     <SelectTrigger id="render-fit" className="text-body h-8">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {(Object.keys(FIT_LABELS) as RenderFit[]).map((f) => (
                           <SelectItem key={f} value={f}>
                              {FIT_LABELS[f]}
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
               </div>
               <div className="flex items-center gap-2">
                  <Checkbox id="render-captions" checked={burnCaptions && captions.length > 0} disabled={captions.length === 0} onCheckedChange={(v) => setBurnCaptions(v === true)} />
                  <Label htmlFor="render-captions" className="text-body">
                     자막을 화면에 입히기{captions.length === 0 ? ' (자막 없음)' : ''}
                  </Label>
               </div>
               <div className="flex items-center gap-2">
                  <Checkbox id="render-loudness" checked={loudness} onCheckedChange={(v) => setLoudness(v === true)} />
                  <Label htmlFor="render-loudness" className="text-body">
                     음량 맞추기 (-14 LUFS)
                  </Label>
               </div>
               <Button size="sm" disabled={clips.length === 0 || hasProblems || render.isPending || save.isPending} onClick={() => render.mutate()}>
                  {dirty || !base ? '저장하고 렌더' : `${base.label} 렌더`}
               </Button>
               <p className="text-meta text-text-muted">로컬 FFmpeg로 H.264/AAC MP4를 새 파일로 만듭니다. 이전 렌더는 덮어쓰지 않습니다. 자막은 내보낼 때 SRT 파일로도 함께 저장됩니다.</p>
            </div>

            {openJobs.length > 0 && (
               <ul aria-label="진행 중이거나 실패한 렌더" className="flex flex-col gap-2">
                  {openJobs.map((j) => (
                     <RenderJobRow key={j.id} job={j} onRetry={() => retry.mutate(j.id)} retrying={retry.isPending} />
                  ))}
               </ul>
            )}
            {renders.length > 0 ? (
               <ul aria-label="렌더 결과" className="flex flex-col gap-2">
                  {renders.map((r) => (
                     <RenderCard key={r.id} render={r} />
                  ))}
               </ul>
            ) : (
               openJobs.length === 0 && <p className="text-meta text-text-muted">아직 렌더한 결과가 없습니다.</p>
            )}
         </aside>

         <SourceDialog
            open={adding}
            onOpenChange={setAdding}
            assets={assetsQ.data?.assets ?? []}
            linked={linked}
            onPick={(a) => {
               setClips((l) => [...l, clipFor(a)]);
               setSelected(clips.length);
               setAdding(false);
            }}
            onUploaded={(as) => {
               setClips((l) => [...l, ...as.map(clipFor)]);
               setSelected(clips.length);
               setAdding(false);
            }}
         />
         <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
            <AlertDialogContent>
               <AlertDialogHeader>
                  <AlertDialogTitle>{confirm?.title}</AlertDialogTitle>
                  <AlertDialogDescription>{confirm?.description}</AlertDialogDescription>
               </AlertDialogHeader>
               <AlertDialogFooter>
                  <AlertDialogCancel>취소</AlertDialogCancel>
                  <AlertDialogAction
                     onClick={() => {
                        confirm?.run();
                        setConfirm(null);
                     }}
                  >
                     계속
                  </AlertDialogAction>
               </AlertDialogFooter>
            </AlertDialogContent>
         </AlertDialog>
      </div>
   );
}
