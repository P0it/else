import { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CalendarDays, Check, ExternalLink, Inbox, Loader2, Plus, RefreshCw, X } from 'lucide-react';
import { Button } from '@/ui/button';
import { Input } from '@/ui/input';
import { Label } from '@/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/ui/select';
import { StatusChip } from '@/patterns/StatusChip';
import { formatTime, jobStatusChip } from '@/patterns/JobRow';
import { EmptyState } from '@/patterns/EmptyState';
import { ServerError } from '@/patterns/ServerError';
import { api, ApiError, type Job } from '@/lib/api';
import { radarApi, type DailyItem, type DailyPlatform, type WatchItem } from '@/lib/scout-api';

const PLATFORM_ORDER: { value: DailyPlatform; label: string; how: string }[] = [
   { value: 'tiktok', label: 'TikTok', how: '키워드 · 최근 24시간 · 좋아요 많은 순' },
   { value: 'youtube', label: 'YouTube', how: '키워드 · 최근 7일 안에 올라온 것만 (무료 검색은 기간·정렬 없음)' },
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

function ItemRow({ item }: { item: DailyItem }) {
   const qc = useQueryClient();
   const keep = useMutation({
      mutationFn: () => radarApi.keep(item.id),
      onSuccess: () => {
         qc.invalidateQueries({ queryKey: ['radar', 'daily'] });
         qc.invalidateQueries({ queryKey: ['scout'] });
      },
   });
   const video = item.platform !== 'x';
   return (
      <li className="flex flex-col gap-1 border-b border-border-subtle py-3 last:border-b-0">
         <p className="text-meta flex flex-wrap items-center gap-1.5 text-text-muted">
            <span className="rounded-md bg-surface-selected px-1.5 text-text-secondary">{item.source}</span>
            {item.creator && <span>{item.creator}</span>}
            {item.publishedAt && <span>· 게시 {formatTime(item.publishedAt).slice(0, 16)}</span>}
         </p>
         <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-body inline-flex items-start gap-1.5 hover:underline">
            <span className="line-clamp-2 break-words">{item.title || item.url}</span>
            <ExternalLink className="mt-1 size-3.5 shrink-0 text-text-muted" aria-label="새 창에서 열기" />
         </a>
         <div className="flex flex-wrap items-center justify-between gap-2">
            <dl className="text-meta flex flex-wrap gap-x-3 gap-y-1">
               {item.metrics.map((m) => (
                  <div key={m.label} className="flex gap-1">
                     <dt className="text-text-muted">{m.label}</dt>
                     {m.value === null ? <dd className="text-text-muted">알 수 없음</dd> : <dd className="text-mono text-text-primary">{`${m.value.toLocaleString('en-US')}${m.unit}`}</dd>}
                  </div>
               ))}
            </dl>
            {video &&
               (item.referenceId ? (
                  <span className="text-meta inline-flex items-center gap-1 text-text-muted">
                     <Check className="size-3.5" aria-hidden />
                     받은편지함에 있음
                  </span>
               ) : (
                  <Button size="xs" variant="outline" disabled={keep.isPending} onClick={() => keep.mutate()} aria-label={`${item.title || item.url} 받은편지함에 담기`}>
                     <Inbox aria-hidden />
                     받은편지함에 담기
                  </Button>
               ))}
         </div>
         {keep.isError && <p className="text-meta text-danger">{errorText(keep.error)}</p>}
      </li>
   );
}

/** Radar "데일리" tab: once-a-day free pull for the owner's keywords and watched Instagram accounts. */
export function DailyPanel() {
   const qc = useQueryClient();
   const watchQ = useQuery({ queryKey: ['radar', 'watch'], queryFn: radarApi.watch });
   const job = useDailyJob();
   const busy = !!job.data && ACTIVE.includes(job.data.status);
   const [day, setDay] = useState<string | undefined>(undefined);
   const dailyQ = useQuery({ queryKey: ['radar', 'daily', day ?? 'today'], queryFn: () => radarApi.daily(day), refetchInterval: busy ? 2000 : false });
   const jobKey = job.data ? `${job.data.id}:${job.data.status}` : null;
   useEffect(() => {
      if (jobKey) qc.invalidateQueries({ queryKey: ['radar', 'daily'] });
   }, [jobKey, qc]);
   const run = useMutation({ mutationFn: radarApi.run, onSettled: () => qc.invalidateQueries({ queryKey: ['jobs', 'radar.daily'] }) });

   const watch = watchQ.data?.watch ?? [];
   const data = dailyQ.data;
   const items = data?.items ?? [];
   const out = job.data?.output as { added?: number; calls?: number; failed?: number } | null | undefined;
   const dayOptions = data ? [...new Map([[data.today, 0], ...data.days.map((d) => [d.day, d.count] as const)]).entries()].sort((a, b) => b[0].localeCompare(a[0])) : [];

   return (
      <div className="flex flex-col gap-4">
         <section aria-label="지켜볼 것" className="flex flex-col gap-3 rounded-card border border-border-subtle p-4">
            <div className="flex flex-wrap gap-4">
               <WatchEditor kind="keyword" label="관심 키워드 (최대 8개)" placeholder="예: 철학" items={watch.filter((w) => w.kind === 'keyword')} />
               <WatchEditor kind="instagram" label="지켜볼 Instagram 계정 (최대 10개)" placeholder="예: natgeo" items={watch.filter((w) => w.kind === 'instagram')} />
            </div>
            <p className="text-meta text-text-muted">
               무료 근사입니다. 플랫폼 전체의 트렌딩이 아니라, 내 키워드와 계정 안에서 최근에 올라와 반응이 큰 글을 모읍니다. 앱이 켜져 있으면 하루 한 번 자동으로 가져옵니다(에이전트 없음, 비용 없음). Threads는 무료로 가져올 수 없어 빠져 있습니다.
            </p>
         </section>

         <div className="flex flex-wrap items-center gap-3">
            <Button size="sm" onClick={() => run.mutate()} disabled={busy || run.isPending || watch.length === 0}>
               {busy ? <Loader2 className="animate-spin" aria-hidden /> : <RefreshCw aria-hidden />}
               {busy ? '가져오는 중' : '지금 가져오기'}
            </Button>
            {dayOptions.length > 0 && (
               <Select value={day ?? data?.today ?? ''} onValueChange={(v) => setDay(v === data?.today ? undefined : v)}>
                  <SelectTrigger className="w-60" aria-label="날짜">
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
            {job.data && (
               <span role={job.data.status === 'failed' ? 'alert' : 'status'} className="text-meta flex items-center gap-2 text-text-secondary">
                  <StatusChip status={jobStatusChip(job.data.status)} />
                  {job.data.status === 'failed'
                     ? <span className="text-danger">가져오기 실패: {job.data.error}</span>
                     : job.data.status === 'succeeded' && out
                       ? `마지막 가져오기 — 새 항목 ${out.added ?? 0}개, 무료 호출 ${out.calls ?? 0}회${out.failed ? `, 실패 ${out.failed}회` : ''}`
                       : '가져오는 중입니다'}
               </span>
            )}
            {run.isError && <span className="text-meta text-danger">{errorText(run.error)}</span>}
         </div>

         {dailyQ.isError ? (
            <ServerError error={dailyQ.error} onRetry={() => dailyQ.refetch()} />
         ) : dailyQ.isPending ? null : items.length === 0 ? (
            <EmptyState
               icon={CalendarDays}
               title={watch.length ? '이 날짜에 모은 항목이 없습니다' : '지켜볼 키워드나 계정을 먼저 추가하세요'}
               description="키워드를 추가하고 '지금 가져오기'를 누르거나, 앱을 켜 두면 하루 한 번 자동으로 모입니다."
            />
         ) : (
            <div className="grid gap-4 xl:grid-cols-2">
               {PLATFORM_ORDER.map((p) => {
                  const list = items.filter((i) => i.platform === p.value);
                  if (!list.length) return null;
                  return (
                     <section key={p.value} aria-labelledby={`daily-${p.value}`} className="flex min-w-0 flex-col rounded-card border border-border-subtle px-4 pt-3 pb-1">
                        <h2 id={`daily-${p.value}`} className="text-body-lg font-medium">
                           {p.label} <span className="text-meta text-text-muted">{list.length}개</span>
                        </h2>
                        <p className="text-meta text-text-muted">{p.how}</p>
                        <ul>
                           {list.map((i) => (
                              <ItemRow key={i.id} item={i} />
                           ))}
                        </ul>
                     </section>
                  );
               })}
            </div>
         )}
      </div>
   );
}
