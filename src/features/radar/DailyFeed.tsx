import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { BarChart2, Check, Heart, ImageOff, Inbox, MessageCircle, Play, Repeat2, Sparkles } from 'lucide-react';
import { Button } from '@/ui/button';
import { cn } from '@/lib/cn';
import { ApiError } from '@/lib/api';
import { radarApi, type DailyItem } from '@/lib/scout-api';
import { MakeDialog } from '@/features/radar/MakeDialog';

/** Feed-style cards for the daily radar: videos as thumbnails like the platform grid, X posts like a timeline. */

const metric = (item: DailyItem, label: string) => item.metrics.find((m) => m.label === label)?.value ?? null;

/** 1,234 · 1.2만 · 3.4억 — unknown stays unknown. */
export function compact(n: number | null) {
   if (n === null) return '?';
   if (n >= 1e8) return `${(n / 1e8).toFixed(n >= 1e9 ? 0 : 1).replace(/\.0$/, '')}억`;
   if (n >= 1e4) return `${(n / 1e4).toFixed(n >= 1e5 ? 0 : 1).replace(/\.0$/, '')}만`;
   return n.toLocaleString('en-US');
}

export function ago(iso: string | null) {
   if (!iso) return '';
   const min = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 60_000));
   if (min < 60) return `${min}분 전`;
   if (min < 60 * 24) return `${Math.round(min / 60)}시간 전`;
   return `${Math.round(min / 60 / 24)}일 전`;
}

/** TikTok, Instagram and YouTube Shorts (or anything up to a minute) are vertical; other YouTube videos are 16:9. */
export const isVertical = (item: DailyItem) => item.platform !== 'youtube' || item.url.includes('/shorts/') || (item.durationSec !== null && item.durationSec <= 60);
const PLATFORM_LABEL: Record<DailyItem['platform'], string> = { tiktok: 'TikTok', youtube: 'YouTube', instagram: 'Instagram', x: 'X' };

const duration = (s: number | null) => (s === null ? null : `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`);

function Thumb({ item, className }: { item: DailyItem; className: string }) {
   const [broken, setBroken] = useState(false);
   return (
      <div className={cn('relative overflow-hidden rounded-card bg-surface-raised', className)}>
         {item.thumb && !broken ? (
            <img src={item.thumb} alt="" loading="lazy" className="size-full object-cover" onError={() => setBroken(true)} />
         ) : (
            <div className="flex size-full items-center justify-center text-text-muted">
               <ImageOff className="size-5" aria-label="썸네일 없음" />
            </div>
         )}
      </div>
   );
}

function KeepButton({ item }: { item: DailyItem }) {
   const qc = useQueryClient();
   const keep = useMutation({
      mutationFn: () => radarApi.keep(item.id),
      onSuccess: () => {
         qc.invalidateQueries({ queryKey: ['radar', 'daily'] });
         qc.invalidateQueries({ queryKey: ['scout'] });
      },
   });
   if (item.referenceId)
      return (
         <span className="text-meta inline-flex items-center gap-1 text-text-muted">
            <Check className="size-3.5" aria-hidden />
            받은편지함에 있음
         </span>
      );
   return (
      <>
         <Button size="xs" variant="ghost" disabled={keep.isPending} onClick={() => keep.mutate()} aria-label={`${item.title || item.url} 받은편지함에 담기`}>
            <Inbox aria-hidden />
            <span className="sr-only">받은편지함에 </span>담기
         </Button>
         {keep.isError && <span className="text-meta text-danger">{keep.error instanceof ApiError ? keep.error.message : String(keep.error)}</span>}
      </>
   );
}

/** TikTok / Instagram / YouTube card: thumbnail first, numbers on top of it, like the platform's own grid. */
export function VideoCard({ item }: { item: DailyItem }) {
   const [making, setMaking] = useState(false);
   const vertical = isVertical(item);
   const views = metric(item, '조회수');
   const len = duration(item.durationSec);
   return (
      <li className="relative flex min-w-0 flex-col gap-1">
         <a href={item.url} target="_blank" rel="noopener noreferrer" className="group relative block">
            <span className="sr-only">{`${item.title || item.creator} — 새 창에서 열기, 조회수`}</span>
            <Thumb item={item} className={vertical ? 'aspect-[9/16]' : 'aspect-video'} />
            <span className="text-meta absolute top-1.5 left-1.5 rounded-md bg-overlay px-1.5 py-0.5 font-medium text-text-primary">{PLATFORM_LABEL[item.platform]}</span>
            <span className="text-meta absolute bottom-1.5 left-1.5 inline-flex items-center gap-1 rounded-md bg-overlay px-1.5 py-0.5 font-medium text-text-primary">
               <Play className="size-3 fill-current" aria-hidden />
               {compact(views)}
            </span>
            {len && <span className="text-meta text-mono absolute right-1.5 bottom-1.5 rounded-md bg-overlay px-1.5 py-0.5 text-text-primary">{len}</span>}
         </a>
         <p className="text-meta line-clamp-2 break-words text-text-primary" title={item.title}>
            {item.title || '(제목 없음)'}
         </p>
         <p className="text-meta truncate text-text-muted">
            {item.creator && <>@{item.creator} · </>}
            {ago(item.publishedAt)}
         </p>
         <div className="flex flex-wrap items-center justify-between gap-1">
            <span className="text-meta inline-flex items-center gap-2 text-text-secondary">
               <span className="inline-flex items-center gap-1">
                  <Heart className="size-3.5" aria-label="좋아요" />
                  {compact(metric(item, '좋아요'))}
               </span>
               <span className="inline-flex items-center gap-1">
                  <MessageCircle className="size-3.5" aria-label="댓글" />
                  {compact(metric(item, '댓글'))}
               </span>
            </span>
            <KeepButton item={item} />
         </div>
         <Button size="xs" variant="secondary" className="w-full" onClick={() => setMaking(true)}>
            <Sparkles aria-hidden />
            <span className="sr-only">{`${item.title || item.url} — `}</span>이걸로 만들기
         </Button>
         <span className="text-meta w-fit max-w-full truncate rounded-md bg-surface-selected px-1.5 text-text-muted">{item.source}</span>
         {making && <MakeDialog item={item} open={making} onOpenChange={setMaking} />}
      </li>
   );
}

/** X post laid out like a timeline entry: avatar, name and handle, text, picture, reaction row. */
export function PostCard({ item }: { item: DailyItem }) {
   const name = item.creatorName || item.creator || '알 수 없음';
   return (
      <li className="relative border-b border-border-subtle last:border-b-0">
         <article aria-label={`${name}의 글`} className="flex gap-2.5 px-3 py-2.5 hover:bg-surface-hover">
            <span aria-hidden className="text-body-lg flex size-8 shrink-0 items-center justify-center rounded-full bg-surface-selected font-medium text-text-secondary">
               {name.slice(0, 1).toUpperCase()}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-1">
               <p className="text-body flex min-w-0 flex-wrap items-baseline gap-x-1.5">
                  <span className="truncate font-medium text-text-primary">{name}</span>
                  {item.creator && <span className="text-meta truncate text-text-muted">@{item.creator}</span>}
                  {item.publishedAt && <span className="text-meta text-text-muted">· {ago(item.publishedAt)}</span>}
               </p>
               <a href={item.url} target="_blank" rel="noopener noreferrer" className="text-body line-clamp-4 break-words whitespace-pre-line text-text-primary hover:underline">
                  {item.title || item.url}
               </a>
               {item.thumb && (
                  <a href={item.url} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden className="mt-1 block max-w-xs">
                     <Thumb item={item} className="aspect-video border border-border-subtle" />
                  </a>
               )}
               <div className="text-meta flex max-w-sm justify-between text-text-muted">
                  <span className="inline-flex items-center gap-1.5">
                     <MessageCircle className="size-3.5" aria-label="댓글" />
                     {compact(metric(item, '댓글'))}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                     <Repeat2 className="size-3.5" aria-label="리포스트" />
                     {compact(metric(item, '리포스트'))}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                     <Heart className="size-3.5" aria-label="좋아요" />
                     {compact(metric(item, '좋아요'))}
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                     <BarChart2 className="size-3.5" aria-label="조회수" />
                     {compact(metric(item, '조회수'))}
                  </span>
               </div>
               <span className="text-meta w-fit rounded-md bg-surface-selected px-1.5 text-text-muted">{item.source}</span>
            </div>
         </article>
      </li>
   );
}
