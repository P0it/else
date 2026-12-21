import { useEffect, useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Inbox, Link2, Lightbulb, Loader2, Search, Sparkles, Trash2, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Textarea } from '@/ui/textarea';
import { Checkbox } from '@/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/ui/dialog';
import { StatusChip } from '@/patterns/StatusChip';
import { jobStatusChip } from '@/patterns/JobRow';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { api, ApiError, type Idea, type IdeaLane, type Job } from '@/lib/api';
import { scoutApi, type ScoutPlatform, type ScoutReference, type ScoutStatus } from '@/lib/scout-api';
import { LANE_LABELS } from '@/features/labels';
import { formatObserved } from '@/features/radar/format';
import { cn } from '@/lib/cn';

const PLATFORMS: { value: ScoutPlatform; label: string; hint: string }[] = [
   { value: 'youtube', label: 'YouTube', hint: '키워드 검색' },
   { value: 'tiktok', label: 'TikTok', hint: '키워드 검색' },
   { value: 'instagram', label: 'Instagram', hint: '계정의 최근 릴스만' },
];
const PLATFORM_LABEL: Record<ScoutPlatform, string> = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' };
const STATUS_FILTERS: { value: ScoutStatus; label: string }[] = [
   { value: 'new', label: '새로 찾음' },
   { value: 'needs_human', label: '직접 확인 필요' },
   { value: 'kept', label: '보관' },
   { value: 'discarded', label: '버림' },
];
const ANALYSIS_FIELDS = [
   ['signal', '신호'],
   ['audienceHypothesis', '시청자 욕구 가설'],
   ['creativeNotes', '참고할 구성·훅'],
   ['originalityAngle', '내가 다르게 할 지점'],
] as const;
const ACTIVE = ['queued', 'running'];
const errorText = (e: unknown) => (e instanceof ApiError ? e.message : String(e));
const lines = (s: string) =>
   s
      .split(/[\n,]/)
      .map((x) => x.trim())
      .filter(Boolean);

function useScoutJob() {
   const find = (jobs: Job[] | undefined) => jobs?.find((j) => j.type === 'agent.scout') ?? null;
   return useQuery({
      queryKey: ['jobs', 'agent.scout'],
      queryFn: () => api.jobs(100),
      select: (d) => find(d.jobs),
      refetchInterval: (q) => {
         const latest = find(q.state.data?.jobs);
         return latest && ACTIVE.includes(latest.status) ? 1000 : false;
      },
   });
}

function RunForm({ busy }: { busy: boolean }) {
   const qc = useQueryClient();
   const [topic, setTopic] = useState('');
   const [platforms, setPlatforms] = useState<Set<ScoutPlatform>>(() => new Set(['youtube', 'tiktok']));
   const [count, setCount] = useState('5');
   const [handles, setHandles] = useState('');
   const [links, setLinks] = useState('');
   const start = useMutation({
      mutationFn: () =>
         scoutApi.run({ topic: topic.trim(), platforms: [...platforms], count: Number(count), links: lines(links), instagramHandles: lines(handles).map((h) => h.replace(/^@/, '')) }),
      onSettled: () => qc.invalidateQueries({ queryKey: ['jobs', 'agent.scout'] }),
   });
   const toggle = (p: ScoutPlatform) =>
      setPlatforms((s) => {
         const n = new Set(s);
         if (n.has(p)) n.delete(p);
         else n.add(p);
         return n;
      });
   const ready = topic.trim() && platforms.size > 0 && !busy && !start.isPending;
   return (
      <form
         aria-label="레퍼런스 스카우트 실행"
         className="flex flex-col gap-3 rounded-card border border-border-subtle p-4"
         onSubmit={(e) => {
            e.preventDefault();
            if (ready) start.mutate();
         }}
      >
         <div className="flex flex-wrap items-end gap-3">
            <div className="flex min-w-60 flex-1 flex-col gap-1.5">
               <Label htmlFor="scout-topic">주제</Label>
               <Input id="scout-topic" value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="예: 새벽 산책 브이로그" />
            </div>
            <div className="flex w-28 flex-col gap-1.5">
               <Label htmlFor="scout-count">찾을 개수</Label>
               <Select value={count} onValueChange={setCount}>
                  <SelectTrigger id="scout-count" className="w-full">
                     <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                     {['3', '5', '10'].map((n) => (
                        <SelectItem key={n} value={n}>
                           {n}개
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
            </div>
            <Button type="submit" size="sm" disabled={!ready}>
               {busy || start.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Search aria-hidden />}
               {busy ? '찾는 중' : '스카우트 실행'}
            </Button>
         </div>
         <fieldset className="flex flex-wrap gap-4">
            <legend className="text-meta mb-1.5 text-text-secondary">플랫폼</legend>
            {PLATFORMS.map((p) => (
               <label key={p.value} className="text-body flex items-center gap-2">
                  <Checkbox checked={platforms.has(p.value)} onCheckedChange={() => toggle(p.value)} />
                  {p.label}
                  <span className="text-meta text-text-muted">{p.hint}</span>
               </label>
            ))}
         </fieldset>
         <div className="grid gap-3 md:grid-cols-2">
            {platforms.has('instagram') && (
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="scout-handles">Instagram 계정 (쉼표나 줄로 구분)</Label>
                  <Input id="scout-handles" value={handles} onChange={(e) => setHandles(e.target.value)} placeholder="예: natgeo" />
               </div>
            )}
            <div className="flex flex-col gap-1.5">
               <Label htmlFor="scout-links">직접 링크 (선택, 줄마다 하나)</Label>
               <Textarea id="scout-links" value={links} onChange={(e) => setLinks(e.target.value)} rows={2} />
            </div>
         </div>
         <p className="text-meta text-text-muted">Monid 무료 등급으로 공개 데이터만 읽습니다(검색·대본·댓글·크리에이터 영상·Reddit, 하루 200회, 실행당 최대 50회). 지표는 관찰값만 기록하고, 분석은 추정입니다.</p>
         {start.isError && <p className="text-meta text-danger">{errorText(start.error)}</p>}
      </form>
   );
}

function JobLine({ job }: { job: Job }) {
   const qc = useQueryClient();
   const cancel = useMutation({ mutationFn: () => api.cancelJob(job.id), onSettled: () => qc.invalidateQueries({ queryKey: ['jobs', 'agent.scout'] }) });
   const out = job.output as { recorded?: number; flagged?: number; calls?: number } | null;
   if (ACTIVE.includes(job.status))
      return (
         <p role="status" className="text-meta flex flex-wrap items-center gap-2 text-text-secondary">
            <StatusChip status={jobStatusChip(job.status)} /> 스카우트가 찾고 있습니다. 기록되는 대로 아래에 쌓입니다.
            <Button size="xxs" variant="ghost" onClick={() => cancel.mutate()} disabled={cancel.isPending}>
               <X aria-hidden />
               취소
            </Button>
         </p>
      );
   if (job.status === 'failed' || job.status === 'interrupted')
      return (
         <p role="alert" className="text-meta flex items-center gap-2 text-danger">
            <StatusChip status={jobStatusChip(job.status)} /> 스카우트 실패: {job.error ?? '서버 재시작으로 중단됨'}
         </p>
      );
   if (job.status === 'succeeded' && out)
      return (
         <p className="text-meta flex items-center gap-2 text-text-secondary">
            <StatusChip status="succeeded" /> 마지막 실행 — 기록 {out.recorded ?? 0}개, 직접 확인 필요 {out.flagged ?? 0}개, 무료 호출 {out.calls ?? 0}회
         </p>
      );
   return null;
}

function NewIdeaDialog({ reference, onOpenChange }: { reference: ScoutReference | null; onOpenChange: (v: boolean) => void }) {
   const qc = useQueryClient();
   const r = reference;
   const [title, setTitle] = useState('');
   const [lane, setLane] = useState<IdeaLane>('original');
   const [signal, setSignal] = useState('');
   const [audience, setAudience] = useState('');
   const [originality, setOriginality] = useState('');
   const [seen, setSeen] = useState<string | null>(null);
   if (r && seen !== r.id) {
      // prefill from the scout's analysis as a draft; the owner edits before saving
      setSeen(r.id);
      setTitle(r.title.slice(0, 200));
      setLane(r.lane ?? 'original');
      setSignal(r.analysis.signal ?? '');
      setAudience(r.analysis.audienceHypothesis ?? '');
      setOriginality(r.analysis.originalityAngle ?? '');
   }
   const create = useMutation({
      mutationFn: () => scoutApi.newIdea(r!.id, { title: title.trim(), lane, signal: signal.trim() || null, audienceHypothesis: audience.trim() || null, originality: originality.trim() }),
      onSuccess: () => {
         qc.invalidateQueries({ queryKey: ['scout'] });
         qc.invalidateQueries({ queryKey: ['ideas'] });
         onOpenChange(false);
      },
   });
   return (
      <Dialog open={!!r} onOpenChange={onOpenChange}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>새 아이디어로 보관</DialogTitle>
               <DialogDescription>스카우트의 분석을 초안으로 채웠습니다. 추정이니 고친 뒤 저장하세요. 수요·지불 증거는 비워 둡니다(조회수는 지불 증거가 아닙니다).</DialogDescription>
            </DialogHeader>
            <form
               className="flex flex-col gap-3"
               onSubmit={(e) => {
                  e.preventDefault();
                  if (title.trim()) create.mutate();
               }}
            >
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="scout-idea-title">아이디어 제목</Label>
                  <Input id="scout-idea-title" value={title} onChange={(e) => setTitle(e.target.value)} />
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="scout-idea-lane">레인</Label>
                  <Select value={lane} onValueChange={(v) => setLane(v as IdeaLane)}>
                     <SelectTrigger id="scout-idea-lane" className="w-full">
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {(Object.keys(LANE_LABELS) as IdeaLane[]).map((l) => (
                           <SelectItem key={l} value={l}>
                              {LANE_LABELS[l]}
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="scout-idea-signal">신호</Label>
                  <Textarea id="scout-idea-signal" value={signal} onChange={(e) => setSignal(e.target.value)} rows={2} />
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="scout-idea-audience">시청자 욕구 가설</Label>
                  <Textarea id="scout-idea-audience" value={audience} onChange={(e) => setAudience(e.target.value)} rows={2} />
               </div>
               <div className="flex flex-col gap-1.5">
                  <Label htmlFor="scout-idea-originality">오리지널리티</Label>
                  <Textarea id="scout-idea-originality" value={originality} onChange={(e) => setOriginality(e.target.value)} rows={2} />
               </div>
               {create.isError && <p className="text-meta text-danger">저장하지 못했습니다: {errorText(create.error)}</p>}
               <DialogFooter>
                  <Button type="button" variant="ghost" size="sm" onClick={() => onOpenChange(false)}>
                     취소
                  </Button>
                  <Button type="submit" size="sm" disabled={!title.trim() || create.isPending}>
                     <Lightbulb aria-hidden />
                     아이디어로 저장
                  </Button>
               </DialogFooter>
            </form>
         </DialogContent>
      </Dialog>
   );
}

function ReferenceCard({ r, ideas, onNewIdea, busy }: { r: ScoutReference; ideas: Idea[]; onNewIdea: () => void; busy: boolean }) {
   const qc = useQueryClient();
   const [ideaId, setIdeaId] = useState('');
   const done = () => {
      qc.invalidateQueries({ queryKey: ['scout'] });
      qc.invalidateQueries({ queryKey: ['ideas'] });
   };
   const link = useMutation({ mutationFn: () => scoutApi.link(r.id, ideaId), onSuccess: done });
   const discard = useMutation({ mutationFn: () => scoutApi.discard(r.id), onSuccess: done });
   const analyze = useMutation({ mutationFn: () => scoutApi.analyze(r.id), onSettled: () => qc.invalidateQueries({ queryKey: ['jobs', 'agent.scout'] }) });
   const unanalyzed = r.status !== 'needs_human' && Object.keys(r.analysis).length === 0;
   const open = r.status === 'new' || r.status === 'needs_human';
   const linkedIdea = r.ideaId ? ideas.find((i) => i.id === r.ideaId) : undefined;
   const error = link.error ?? discard.error ?? analyze.error;
   const headingId = `scout-ref-${r.id}`;
   return (
      <article aria-labelledby={headingId} className="flex flex-col gap-3 rounded-card border border-border-subtle p-4">
         <div className="flex flex-col gap-1">
            <p className="text-meta flex flex-wrap items-center gap-1.5 text-text-muted">
               <span className="font-medium text-text-secondary">{PLATFORM_LABEL[r.platform]}</span>
               {r.creator && <span>· {r.creator}</span>}
               {r.publishedAt && <span>· 게시 {formatObserved(r.publishedAt).slice(0, 10)}</span>}
               {r.durationSec != null && <span>· {Math.round(r.durationSec)}초</span>}
               {r.lane && <span>· {LANE_LABELS[r.lane]}</span>}
            </p>
            <h2 id={headingId} className="text-body-lg font-medium">
               <a href={r.url} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 hover:underline">
                  <span className="break-words">{r.title || r.url}</span>
                  <ExternalLink className="mt-1 size-3.5 shrink-0 text-text-muted" aria-label="새 창에서 열기" />
               </a>
            </h2>
         </div>

         {r.status === 'needs_human' ? (
            <p className="text-meta text-warning">직접 확인 필요: {r.blockedReason}</p>
         ) : (
            <dl className="text-meta flex flex-wrap gap-x-4 gap-y-1">
               {r.metrics.map((m) => (
                  <div key={m.label} className="flex gap-1">
                     <dt className="text-text-muted">{m.label}</dt>
                     {m.value === null ? <dd className="text-text-muted">알 수 없음</dd> : <dd className="text-mono text-text-primary">{`${m.value.toLocaleString('en-US')}${m.unit}`}</dd>}
                  </div>
               ))}
               <div className="flex gap-1 text-text-muted">
                  <dt>관찰</dt>
                  <dd className="text-mono">{formatObserved(r.observedAt)}</dd>
               </div>
            </dl>
         )}

         {unanalyzed && (
            <div className="flex flex-wrap items-center gap-2 rounded-md bg-surface-selected px-3 py-2">
               <p className="text-meta flex-1 text-text-secondary">아직 분석하지 않았습니다. 에이전트가 대본·댓글을 읽고 크리에이터의 다른 영상과 비교해 분석합니다(무료 호출 몇 회, 구독 사용량).</p>
               <Button size="sm" variant="secondary" disabled={busy || analyze.isPending} onClick={() => analyze.mutate()}>
                  {busy || analyze.isPending ? <Loader2 className="animate-spin" aria-hidden /> : <Sparkles aria-hidden />}
                  {busy ? '스카우트 실행 중' : '분석하기'}
               </Button>
            </div>
         )}
         {Object.keys(r.analysis).length > 0 && (
            <div className="flex flex-col gap-1.5">
               <p className="text-meta font-medium text-text-secondary">분석 (추정)</p>
               <dl className="grid gap-1.5 md:grid-cols-2">
                  {ANALYSIS_FIELDS.filter(([k]) => r.analysis[k]).map(([k, label]) => (
                     <div key={k} className="flex flex-col">
                        <dt className="text-meta text-text-muted">{label}</dt>
                        <dd className="text-body text-text-secondary">{r.analysis[k]}</dd>
                     </div>
                  ))}
               </dl>
            </div>
         )}
         {r.comments && r.comments.length > 0 && (
            <div className="flex flex-col gap-1.5">
               <p className="text-meta font-medium text-text-secondary">상위 댓글 (관찰)</p>
               <ul className="flex flex-col gap-1">
                  {r.comments.map((c, i) => (
                     <li key={i} className="text-body flex gap-2 text-text-secondary">
                        <span className="text-meta text-mono shrink-0 text-text-muted">{c.likes === null ? '좋아요 ?' : `좋아요 ${c.likes.toLocaleString('en-US')}`}</span>
                        <span className="min-w-0 break-words">{c.text}</span>
                     </li>
                  ))}
               </ul>
            </div>
         )}
         {r.transcriptExcerpt && (
            <details className="text-meta text-text-muted">
               <summary className="cursor-pointer">대본 앞부분</summary>
               <p className="text-body mt-1 whitespace-pre-wrap text-text-secondary">{r.transcriptExcerpt}</p>
            </details>
         )}

         {open ? (
            <div className="flex flex-wrap items-center gap-2">
               <Select value={ideaId} onValueChange={setIdeaId} disabled={ideas.length === 0}>
                  <SelectTrigger className="w-56" aria-label="연결할 아이디어">
                     <SelectValue placeholder={ideas.length ? '연결할 아이디어' : '아이디어 없음'} />
                  </SelectTrigger>
                  <SelectContent>
                     {ideas.map((i) => (
                        <SelectItem key={i.id} value={i.id}>
                           {i.title}
                        </SelectItem>
                     ))}
                  </SelectContent>
               </Select>
               <Button size="sm" variant="secondary" disabled={!ideaId || link.isPending} onClick={() => link.mutate()}>
                  <Link2 aria-hidden />
                  아이디어에 연결
               </Button>
               <Button size="sm" variant="outline" onClick={onNewIdea}>
                  <Lightbulb aria-hidden />새 아이디어로
               </Button>
               <Button size="sm" variant="ghost" disabled={discard.isPending} onClick={() => discard.mutate()}>
                  <Trash2 aria-hidden />
                  버리기
               </Button>
            </div>
         ) : (
            <p className="text-meta text-text-muted">{r.status === 'kept' ? `보관됨${linkedIdea ? ` — ${linkedIdea.title}의 출처` : ''}` : '버림 — 다시 제안되지 않습니다'}</p>
         )}
         {error && <p className="text-meta text-danger">{errorText(error)}</p>}
      </article>
   );
}

/** Radar "레퍼런스" tab: run the scout, then keep (as an idea source / new idea) or discard what it found. */
export function ScoutPanel({ ideas }: { ideas: Idea[] }) {
   const job = useScoutJob();
   const busy = !!job.data && ACTIVE.includes(job.data.status);
   const refsQ = useQuery({ queryKey: ['scout', 'references'], queryFn: scoutApi.references, refetchInterval: busy ? 2000 : false });
   // a run can finish between polls (or before the first one): reload the inbox whenever the latest job changes state
   const qc = useQueryClient();
   const jobKey = job.data ? `${job.data.id}:${job.data.status}` : null;
   useEffect(() => {
      if (jobKey) qc.invalidateQueries({ queryKey: ['scout', 'references'] });
   }, [jobKey, qc]);
   const [status, setStatus] = useState<ScoutStatus>('new');
   const [ideaFor, setIdeaFor] = useState<ScoutReference | null>(null);
   const refs = useMemo(() => refsQ.data?.references ?? [], [refsQ.data]);
   const counts = useMemo(() => Object.fromEntries(STATUS_FILTERS.map((f) => [f.value, refs.filter((r) => r.status === f.value).length])), [refs]);
   const visible = refs.filter((r) => r.status === status);

   return (
      <div className="flex flex-col gap-4">
         <RunForm busy={busy} />
         {job.data && <JobLine job={job.data} />}
         <div role="group" aria-label="레퍼런스 상태" className="flex flex-wrap items-center gap-1">
            {STATUS_FILTERS.map((f) => (
               <Button
                  key={f.value}
                  size="xs"
                  variant="ghost"
                  aria-pressed={status === f.value}
                  onClick={() => setStatus(f.value)}
                  className={cn('text-text-secondary', status === f.value && 'bg-surface-selected text-text-primary')}
               >
                  {f.label} <span className="text-text-muted">{counts[f.value]}</span>
               </Button>
            ))}
         </div>
         {refsQ.isError ? (
            <ServerError error={refsQ.error} onRetry={() => refsQ.refetch()} />
         ) : refsQ.isPending ? null : visible.length === 0 ? (
            <EmptyState
               icon={Inbox}
               title={status === 'new' ? '새로 찾은 레퍼런스가 없습니다' : '이 상태의 레퍼런스가 없습니다'}
               description="주제를 넣고 스카우트를 실행하면, 실제 플랫폼 영상과 관찰 지표, 추정 분석이 여기에 쌓입니다."
            />
         ) : (
            <div className="flex flex-col gap-3">
               {visible.map((r) => (
                  <ReferenceCard key={r.id} r={r} ideas={ideas} onNewIdea={() => setIdeaFor(r)} busy={busy} />
               ))}
            </div>
         )}
         <NewIdeaDialog reference={ideaFor} onOpenChange={(o) => !o && setIdeaFor(null)} />
      </div>
   );
}
