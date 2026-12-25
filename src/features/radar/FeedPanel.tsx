import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, ExternalLink, Loader2, Plus, RefreshCw, SlidersHorizontal, TrendingUp, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/ui/dialog';
import { StatusChip } from '@/patterns/StatusChip';
import { jobStatusChip } from '@/patterns/JobRow';
import { PostCard, VideoCard } from '@/features/radar/DailyFeed';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { api, ApiError, type Job } from '@/lib/api';
import { radarApi, type DailyItem, type DailyPlatform, type WatchItem } from '@/lib/scout-api';
import { cn } from '@/lib/cn';

const PLATFORM_ORDER: { value: DailyPlatform; label: string; how: string }[] = [
   { value: 'tiktok', label: 'TikTok', how: '주제·키워드 · 최근 24시간 · 좋아요 많은 순' },
   { value: 'youtube', label: 'YouTube', how: '주제·키워드 · 최근 7일 안에 올라온 것만 (무료 검색은 기간·정렬 없음)' },
   { value: 'instagram', label: 'Instagram', how: '지켜보는 계정 · 최근 3일' },
   { value: 'x', label: 'X', how: '키워드 · 최근 이틀 · Google 경유라 일부만 보임' },
];
const ACTIVE = ['queued', 'running'];
const errorText = (e: unknown) => (e instanceof ApiError ? e.message : String(e));

function useDailyJob() {
   const find = (jobs: Job[] | undefined) => jobs?.find((j) => j.type === 'radar.daily') ?? null;
   return useQuery({
      queryKey: ['jobs', 'radar.daily'],
      queryFn: () => api.jobs(100),
      select: (d) => find(d.jobs),
      refetchInterval: (q) => {
         const latest = find(q.state.data?.jobs);
         return latest && ACTIVE.includes(latest.status) ? 1000 : false;
      },
   });
}

function WatchEditor({ kind, label, placeholder, items }: { kind: WatchItem['kind']; label: string; placeholder: string; items: WatchItem[] }) {
   const qc = useQueryClient();
   const [value, setValue] = useState('');
   const add = useMutation({
      mutationFn: () => radarApi.addWatch(kind, value.trim()),
      onSuccess: () => {
         setValue('');
         qc.invalidateQueries({ queryKey: ['radar', 'watch'] });
      },
   });
   const remove = useMutation({ mutationFn: (id: string) => radarApi.removeWatch(id), onSuccess: () => qc.invalidateQueries({ queryKey: ['radar', 'watch'] }) });
   const id = `watch-${kind}`;
   return (
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
         <Label htmlFor={id}>{label}</Label>
         <form
            className="flex gap-2"
            onSubmit={(e) => {
               e.preventDefault();
               if (value.trim()) add.mutate();
            }}
         >
            <Input id={id} value={value} onChange={(e) => setValue(e.target.value)} placeholder={placeholder} />
            <Button type="submit" size="sm" variant="secondary" disabled={!value.trim() || add.isPending}>
               <Plus aria-hidden />
               추가
            </Button>
         </form>
         {items.length > 0 && (
            <ul className="flex flex-wrap gap-1.5" aria-label={`${label} 목록`}>
               {items.map((w) => (
                  <li key={w.id} className="text-meta flex items-center gap-1 rounded-md bg-surface-selected py-0.5 pr-0.5 pl-2 text-text-primary">
                     {kind === 'instagram' ? `@${w.value}` : w.value}
                     <Button size="xxs" variant="ghost" aria-label={`${w.value} 빼기`} onClick={() => remove.mutate(w.id)} disabled={remove.isPending}>
                        <X aria-hidden />
                     </Button>
                  </li>
               ))}
            </ul>
         )}
         {add.isError && <p className="text-meta text-danger">{errorText(add.error)}</p>}
      </div>
   );
}

/** What the feed shows: everything, the owner's own keywords and accounts, or one of today's topics. */
type FeedFilter = { kind: 'all' } | { kind: 'mine' } | { kind: 'topic'; topic: string };
const matches = (f: FeedFilter, i: DailyItem) => (f.kind === 'all' ? true : f.kind === 'mine' ? i.origin !== 'trend' : i.origin === 'trend' && i.source === f.topic);

function Chip({ pressed, onClick, children }: { pressed: boolean; onClick: () => void; children: ReactNode }) {
   return (
      <Button size="xs" variant="ghost" aria-pressed={pressed} onClick={onClick} className={cn('rounded-full border border-border-subtle text-text-secondary', pressed && 'border-accent-primary bg-surface-selected text-text-primary')}>
         {children}
      </Button>
   );
}

function WatchDialog({ open, onOpenChange, watch }: { open: boolean; onOpenChange: (v: boolean) => void; watch: WatchItem[] }) {
   return (
      <Dialog open={open} onOpenChange={onOpenChange}>
         <DialogContent>
            <DialogHeader>
               <DialogTitle>내 관심사</DialogTitle>
               <DialogDescription>오늘의 주제에 더해, 여기 적은 키워드와 계정도 매일 함께 가져옵니다. 비워 둬도 피드는 채워집니다.</DialogDescription>
            </DialogHeader>
            <div className="flex flex-col gap-4">
               <WatchEditor kind="keyword" label="관심 키워드 (최대 8개)" placeholder="예: 철학" items={watch.filter((w) => w.kind === 'keyword')} />
               <WatchEditor kind="instagram" label="지켜볼 Instagram 계정 (최대 10개)" placeholder="예: natgeo" items={watch.filter((w) => w.kind === 'instagram')} />
            </div>
            <p className="text-meta text-text-muted">Threads는 Monid 무료 등급에 엔드포인트가 없어 가져올 수 없습니다.</p>
         </DialogContent>
      </Dialog>
   );
}

/**
 * Radar feed (the page's first tab): today's topics from Google Trends searched for recent, high-reaction videos,
 * plus the owner's keywords and accounts. Pulled once a day while the app runs, free (no agent, no paid call).
 */
export function FeedPanel() {
   const qc = useQueryClient();
   const watchQ = useQuery({ queryKey: ['radar', 'watch'], queryFn: radarApi.watch });
   const job = useDailyJob();
   const busy = !!job.data && ACTIVE.includes(job.data.status);
   const [day, setDay] = useState<string | undefined>(undefined);
   const [filter, setFilter] = useState<FeedFilter>({ kind: 'all' });
   const [editing, setEditing] = useState(false);
   const dailyQ = useQuery({ queryKey: ['radar', 'daily', day ?? 'today'], queryFn: () => radarApi.daily(day), refetchInterval: busy ? 2000 : false });
   const jobKey = job.data ? `${job.data.id}:${job.data.status}` : null;
   useEffect(() => {
      if (jobKey) qc.invalidateQueries({ queryKey: ['radar', 'daily'] });
   }, [jobKey, qc]);
   const run = useMutation({ mutationFn: radarApi.run, onSettled: () => qc.invalidateQueries({ queryKey: ['jobs', 'radar.daily'] }) });

   const watch = watchQ.data?.watch ?? [];
   const data = dailyQ.data;
   const trends = data?.trends ?? [];
   const all = data?.items ?? [];
   const items = all.filter((i) => matches(filter, i));
   const hasMine = all.some((i) => i.origin !== 'trend');
   const topic = filter.kind === 'topic' ? trends.find((t) => t.topic === filter.topic) : undefined;
   const out = job.data?.output as { added?: number; calls?: number; failed?: number; topics?: number; trendError?: string | null } | null | undefined;
   const dayOptions = data ? [...new Map([[data.today, 0], ...data.days.map((d) => [d.day, d.count] as const)]).entries()].sort((a, b) => b[0].localeCompare(a[0])) : [];

   return (
      <div className="flex flex-col gap-4">
         <div className="flex flex-wrap items-center gap-2">
            {job.data ? (
               <span role={job.data.status === 'failed' ? 'alert' : 'status'} className="text-meta flex min-w-0 items-center gap-2 text-text-secondary">
                  <StatusChip status={jobStatusChip(job.data.status)} />
                  {job.data.status === 'failed' ? (
                     <span className="text-danger">가져오기 실패: {job.data.error}</span>
                  ) : job.data.status === 'succeeded' && out ? (
                     `마지막 가져오기 — 새 항목 ${out.added ?? 0}개, 무료 호출 ${out.calls ?? 0}회${out.failed ? `, 실패 ${out.failed}회` : ''}${out.trendError ? ' · 오늘의 주제는 못 읽음' : ''}`
                  ) : (
                     '오늘의 주제와 관심사를 가져오는 중입니다'
                  )}
               </span>
            ) : (
               <span className="text-meta text-text-muted">앱이 켜져 있으면 하루 한 번 자동으로 가져옵니다.</span>
            )}
            {run.isError && <span className="text-meta text-danger">{errorText(run.error)}</span>}
            <div className="ml-auto flex items-center gap-2">
               {dayOptions.length > 1 && (
                  <Select
                     value={day ?? data?.today ?? ''}
                     onValueChange={(v) => {
                        setDay(v === data?.today ? undefined : v);
                        setFilter({ kind: 'all' });
                     }}
                  >
                     <SelectTrigger className="w-52" aria-label="날짜">
                        <CalendarDays aria-hidden />
                        <SelectValue />
                     </SelectTrigger>
                     <SelectContent>
                        {dayOptions.map(([d, n]) => (
                           <SelectItem key={d} value={d}>
                              {d === data?.today ? `오늘 (${d})` : d} · {n}개
                           </SelectItem>
                        ))}
                     </SelectContent>
                  </Select>
               )}
               <Button size="sm" variant="ghost" onClick={() => setEditing(true)}>
                  <SlidersHorizontal aria-hidden />
                  관심사{watch.length ? ` ${watch.length}` : ''}
               </Button>
               <Button size="sm" variant="secondary" onClick={() => run.mutate()} disabled={busy || run.isPending}>
                  {busy ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
                  {busy ? '가져오는 중' : '지금 가져오기'}
               </Button>
            </div>
         </div>

         {(trends.length > 0 || hasMine) && (
            <section aria-labelledby="feed-topics" className="flex flex-col gap-2">
               <h2 id="feed-topics" className="text-meta flex items-center gap-1.5 font-medium text-text-secondary">
                  <TrendingUp className="size-3.5" aria-hidden />
                  오늘의 주제 <span className="font-normal text-text-muted">— Google 트렌드에서 오늘 많이 검색된 것</span>
               </h2>
               <div role="group" aria-label="피드 필터" className="flex flex-wrap gap-1.5">
                  <Chip pressed={filter.kind === 'all'} onClick={() => setFilter({ kind: 'all' })}>
                     전체 {all.length}
                  </Chip>
                  {trends.map((t) => (
                     <Chip key={t.id} pressed={filter.kind === 'topic' && filter.topic === t.topic} onClick={() => setFilter({ kind: 'topic', topic: t.topic })}>
                        {t.topic}
                        {t.traffic && <span className="text-text-muted">{t.traffic}</span>}
                     </Chip>
                  ))}
                  {hasMine && (
                     <Chip pressed={filter.kind === 'mine'} onClick={() => setFilter({ kind: 'mine' })}>
                        내 관심사
                     </Chip>
                  )}
               </div>
               {topic && topic.news.length > 0 && (
                  <ul aria-label={`${topic.topic} 관련 뉴스`} className="flex flex-col gap-0.5">
                     {topic.news.map((n) => (
                        <li key={n.url} className="text-meta min-w-0 truncate">
                           <a href={n.url} target="_blank" rel="noopener noreferrer" className="inline-flex max-w-full items-center gap-1 text-text-secondary hover:underline">
                              <ExternalLink className="size-3 shrink-0" aria-hidden />
                              <span className="truncate">{n.title}</span>
                              {n.source && <span className="shrink-0 text-text-muted">· {n.source}</span>}
                           </a>
                        </li>
                     ))}
                  </ul>
               )}
            </section>
         )}

         {dailyQ.isError ? (
            <ServerError error={dailyQ.error} onRetry={() => dailyQ.refetch()} />
         ) : dailyQ.isPending ? null : all.length === 0 ? (
            busy ? (
               <EmptyState icon={Loader2} title="오늘의 피드를 가져오는 중입니다" description="오늘 많이 검색된 주제와 내 관심사로 최근 영상을 무료로 찾습니다. 1~2분 걸립니다." />
            ) : (
               <EmptyState
                  icon={CalendarDays}
                  title="이 날짜에 모은 영상이 없습니다"
                  description="'지금 가져오기'를 누르면 오늘 많이 검색된 주제로 최근 영상을 찾아 채웁니다. 관심 키워드를 더하면 그것도 함께 가져옵니다."
                  action={
                     <Button size="sm" onClick={() => run.mutate()} disabled={run.isPending}>
                        <RefreshCw aria-hidden />
                        지금 가져오기
                     </Button>
                  }
               />
            )
         ) : items.length === 0 ? (
            <EmptyState icon={CalendarDays} title="이 주제로 찾은 영상이 없습니다" description="최근에 올라온 영상이 없거나 검색 결과가 비었습니다. 다른 주제를 골라 보세요." />
         ) : (
            <div className="flex flex-col gap-6">
               {PLATFORM_ORDER.map((p) => {
                  const list = items.filter((i) => i.platform === p.value);
                  if (!list.length) return null;
                  return (
                     <section key={p.value} aria-labelledby={`daily-${p.value}`} className="flex min-w-0 flex-col gap-3">
                        <header>
                           <h2 id={`daily-${p.value}`} className="text-body-lg font-medium">
                              {p.label} <span className="text-meta text-text-muted">{list.length}개</span>
                           </h2>
                           <p className="text-meta text-text-muted">{p.how}</p>
                        </header>
                        {p.value === 'x' ? (
                           <ul className="max-w-xl rounded-card border border-border-subtle">
                              {list.map((i) => (
                                 <PostCard key={i.id} item={i} />
                              ))}
                           </ul>
                        ) : (
                           <ul className={p.value === 'youtube' ? 'grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6' : 'grid grid-cols-3 gap-x-2.5 gap-y-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-9'}>
                              {list.map((i) => (
                                 <VideoCard key={i.id} item={i} />
                              ))}
                           </ul>
                        )}
                     </section>
                  );
               })}
               <p className="text-meta text-text-muted">
                  무료 근사입니다. 플랫폼의 공식 인기 순위가 아니라, 오늘 많이 검색된 주제와 내 관심사로 최근에 올라와 반응이 큰 영상을 찾은 것입니다(Google 트렌드 RSS → Monid 무료 검색).
               </p>
            </div>
         )}
         <WatchDialog open={editing} onOpenChange={setEditing} watch={watch} />
      </div>
   );
}
