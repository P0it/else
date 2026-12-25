import { useEffect, useState, type ReactNode } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Eye, EyeOff, ExternalLink, Loader2, Plus, RefreshCw, SlidersHorizontal, TrendingUp, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/ui/dialog';
import { StatusChip } from '@/patterns/StatusChip';
import { jobStatusChip } from '@/patterns/JobRow';
import { compact, isVertical, PostCard, VideoCard } from '@/features/radar/DailyFeed';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { api, ApiError, type Job } from '@/lib/api';
import { radarApi, type DailyItem, type DailyOrigin, type DailyPlatform, type DailyTrend, type WatchItem } from '@/lib/scout-api';
import { cn } from '@/lib/cn';

const PLATFORMS: { value: DailyPlatform; label: string }[] = [
   { value: 'tiktok', label: 'TikTok' },
   { value: 'youtube', label: 'YouTube' },
   { value: 'instagram', label: 'Instagram' },
   { value: 'x', label: 'X' },
];
/** Below this many views (or unknown) a video is hidden by default: a topic being searched does not make every match popular. */
export const MIN_VIEWS = 5000;
const viewsOf = (i: DailyItem) => i.metrics.find((m) => m.label === '조회수')?.value ?? null;
const isLow = (i: DailyItem) => i.platform !== 'x' && (viewsOf(i) ?? 0) < MIN_VIEWS;
const byViews = (a: DailyItem, b: DailyItem) => (viewsOf(b) ?? -1) - (viewsOf(a) ?? -1);

type Group = { key: string; title: string; origin: DailyOrigin; trend?: DailyTrend; items: DailyItem[] };
/** One section per search term: today's topics in Google's order, then the owner's keywords and accounts. Most viewed first. */
function groupsOf(trends: DailyTrend[], items: DailyItem[]): Group[] {
   const out: Group[] = trends.map((t) => ({ key: `trend:${t.topic}`, title: t.topic, origin: 'trend', trend: t, items: [] }));
   const byKey = new Map(out.map((g) => [g.key, g]));
   for (const i of items) {
      const key = `${i.origin}:${i.source}`;
      let g = byKey.get(key);
      if (!g) {
         g = { key, title: i.source, origin: i.origin, items: [] };
         byKey.set(key, g);
         out.push(g);
      }
      g.items.push(i);
   }
   return out.filter((g) => g.items.length).map((g) => ({ ...g, items: [...g.items].sort(byViews) }));
}
const ORIGIN_LABEL: Record<DailyOrigin, string> = { trend: '오늘의 검색어', keyword: '내 키워드', account: '지켜보는 계정' };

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

function GroupSection({ group, index }: { group: Group; index: number }) {
   const id = `feed-group-${index}`;
   const vertical = group.items.filter((i) => i.platform !== 'x' && isVertical(i));
   const wide = group.items.filter((i) => i.platform !== 'x' && !isVertical(i));
   const posts = group.items.filter((i) => i.platform === 'x');
   const t = group.trend;
   return (
      <section aria-labelledby={id} className="flex min-w-0 flex-col gap-3">
         <header className="flex flex-col gap-1 border-b border-border-subtle pb-2">
            <h2 id={id} className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
               <span className="text-body-lg font-medium text-text-primary">{group.title}</span>{' '}
               <span className="text-meta text-text-muted">
                  {ORIGIN_LABEL[group.origin]}
                  {t?.traffic ? ` · Google 검색 ${t.traffic}` : ''} · {group.items.length}개
               </span>
            </h2>
            {t && t.news.length > 0 && (
               <ul aria-label={`${group.title} 관련 뉴스`} className="flex flex-col gap-0.5">
                  {t.news.slice(0, 2).map((n) => (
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
         </header>
         {vertical.length > 0 && (
            <ul aria-label={`${group.title} 세로 영상`} className="grid grid-cols-3 gap-x-2.5 gap-y-4 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 xl:grid-cols-7 2xl:grid-cols-9">
               {vertical.map((i) => (
                  <VideoCard key={i.id} item={i} />
               ))}
            </ul>
         )}
         {wide.length > 0 && (
            <ul aria-label={`${group.title} 가로 영상`} className="grid grid-cols-2 gap-x-3 gap-y-4 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6">
               {wide.map((i) => (
                  <VideoCard key={i.id} item={i} />
               ))}
            </ul>
         )}
         {posts.length > 0 && (
            <ul aria-label={`${group.title} X 글`} className="max-w-xl rounded-card border border-border-subtle">
               {posts.map((i) => (
                  <PostCard key={i.id} item={i} />
               ))}
            </ul>
         )}
      </section>
   );
}

/**
 * Radar feed (the page's first tab): today's topics from Google Trends searched for recent, high-reaction videos,
 * plus the owner's keywords and accounts. Pulled once a day while the app runs, free (no agent, no paid call).
 * Grouped by search term so it is clear why each video is here; low-reaction matches are hidden by default.
 */
export function FeedPanel() {
   const qc = useQueryClient();
   const watchQ = useQuery({ queryKey: ['radar', 'watch'], queryFn: radarApi.watch });
   const job = useDailyJob();
   const busy = !!job.data && ACTIVE.includes(job.data.status);
   const [day, setDay] = useState<string | undefined>(undefined);
   const [filter, setFilter] = useState<FeedFilter>({ kind: 'all' });
   const [platform, setPlatform] = useState<DailyPlatform | 'all'>('all');
   const [showLow, setShowLow] = useState(false);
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
   const reacting = showLow ? all : all.filter((i) => !isLow(i));
   const lowCount = all.length - all.filter((i) => !isLow(i)).length;
   const inTopic = reacting.filter((i) => matches(filter, i));
   const items = inTopic.filter((i) => platform === 'all' || i.platform === platform);
   const groups = groupsOf(filter.kind === 'topic' ? trends.filter((t) => t.topic === filter.topic) : filter.kind === 'mine' ? [] : trends, items);
   const hasMine = all.some((i) => i.origin !== 'trend');
   const countIn = (f: FeedFilter) => reacting.filter((i) => matches(f, i) && (platform === 'all' || i.platform === platform)).length;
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

         {all.length > 0 && (
            <div className="flex flex-col gap-2 rounded-card border border-border-subtle p-3">
               <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="text-meta flex w-14 shrink-0 items-center gap-1 font-medium text-text-secondary">
                     <TrendingUp className="size-3.5" aria-hidden />
                     검색어
                  </span>
                  <div role="group" aria-label="검색어 필터" className="flex flex-wrap gap-1.5">
                     <Chip pressed={filter.kind === 'all'} onClick={() => setFilter({ kind: 'all' })}>
                        전체 {countIn({ kind: 'all' })}
                     </Chip>
                     {trends.map((t) => (
                        <Chip key={t.id} pressed={filter.kind === 'topic' && filter.topic === t.topic} onClick={() => setFilter({ kind: 'topic', topic: t.topic })}>
                           {t.topic}
                           <span className="text-text-muted">{countIn({ kind: 'topic', topic: t.topic })}</span>
                        </Chip>
                     ))}
                     {hasMine && (
                        <Chip pressed={filter.kind === 'mine'} onClick={() => setFilter({ kind: 'mine' })}>
                           내 관심사 <span className="text-text-muted">{countIn({ kind: 'mine' })}</span>
                        </Chip>
                     )}
                  </div>
               </div>
               <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                  <span className="text-meta w-14 shrink-0 font-medium text-text-secondary">플랫폼</span>
                  <div role="group" aria-label="플랫폼 필터" className="flex flex-wrap gap-1.5">
                     <Chip pressed={platform === 'all'} onClick={() => setPlatform('all')}>
                        전체
                     </Chip>
                     {PLATFORMS.map((p) => {
                        const n = inTopic.filter((i) => i.platform === p.value).length;
                        if (!n && platform !== p.value) return null;
                        return (
                           <Chip key={p.value} pressed={platform === p.value} onClick={() => setPlatform(p.value)}>
                              {p.label} <span className="text-text-muted">{n}</span>
                           </Chip>
                        );
                     })}
                  </div>
                  {lowCount > 0 && (
                     <Button size="xs" variant="ghost" aria-pressed={showLow} onClick={() => setShowLow((v) => !v)} className="ml-auto text-text-secondary">
                        {showLow ? <EyeOff aria-hidden /> : <Eye aria-hidden />}
                        {showLow ? `반응 적은 영상 숨기기` : `반응 적은 영상 ${lowCount}개 보기`}
                     </Button>
                  )}
               </div>
            </div>
         )}

         {dailyQ.isError ? (
            <ServerError error={dailyQ.error} onRetry={() => dailyQ.refetch()} />
         ) : dailyQ.isPending ? null : all.length === 0 ? (
            busy ? (
               <EmptyState icon={Loader2} title="오늘의 피드를 가져오는 중입니다" description="오늘 많이 검색된 주제와 내 관심사로 최근 영상을 무료로 찾습니다. 몇 분 걸립니다." />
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
         ) : groups.length === 0 ? (
            <EmptyState
               icon={CalendarDays}
               title="조건에 맞는 영상이 없습니다"
               description={showLow ? '다른 검색어나 플랫폼을 골라 보세요.' : `조회수 ${compact(MIN_VIEWS)} 이상인 영상이 없습니다. 반응 적은 영상까지 보거나 다른 검색어를 골라 보세요.`}
               action={
                  !showLow && lowCount > 0 ? (
                     <Button size="sm" variant="secondary" onClick={() => setShowLow(true)}>
                        <Eye aria-hidden />
                        반응 적은 영상 보기
                     </Button>
                  ) : undefined
               }
            />
         ) : (
            <div className="flex flex-col gap-8">
               {groups.map((g, i) => (
                  <GroupSection key={g.key} group={g} index={i} />
               ))}
               <p className="text-meta text-text-muted">
                  무료 근사입니다. 플랫폼의 공식 인기 순위가 아니라, Google에서 오늘 많이 검색된 단어와 내 관심사로 최근 영상을 검색한 결과입니다. TikTok은 최근 24시간·좋아요 순, YouTube는 최근 7일 안에 올라온 것만, X는 최근 이틀입니다. 조회수 {compact(MIN_VIEWS)} 미만이거나 조회수를 알 수 없는 영상은 기본으로 숨깁니다.
               </p>
            </div>
         )}
         <WatchDialog open={editing} onOpenChange={setEditing} watch={watch} />
      </div>
   );
}
