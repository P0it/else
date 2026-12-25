import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import type { JobHandler } from '../jobs/queue';
import { FREE_ENDPOINTS, MONID_PROVIDER, SocialError, type FreeEndpoint, type SocialClient } from '../social/monid';
import { httpThumbFetcher, radarThumbPath, saveThumb, type ThumbFetcher } from './thumbs';
import { googleTrendsFetcher, TRENDS_PROVENANCE, type TrendNews, type TrendsFetcher } from './trends';
import { videosFromOutput, xPostsFromOutput, type Metric, type ObservedVideo } from '../social/normalize';

/**
 * Daily radar: a free approximation of "what is moving today". No trending video endpoint is free, so once a day
 * the server reads today's search topics from Google Trends (free RSS), searches each topic and the owner's
 * keywords for recent, high-reaction posts, and reads watched Instagram accounts. No agent runs (no model
 * usage); results are observed rows only.
 */

export const DAILY_JOB = 'radar.daily';
export const MAX_KEYWORDS = 8;
export const MAX_ACCOUNTS = 10;
/** Trend topics searched per day. 5 topics × 2 searches keeps a full pull under the free 50 calls/hour. */
export const MAX_TREND_TOPICS = 5;
export const TRENDS_GEO = 'KR';

export type WatchKind = 'keyword' | 'instagram';
export type DailyOrigin = 'trend' | 'keyword' | 'account';
export type DailyPlatform = 'youtube' | 'tiktok' | 'instagram' | 'x';

const now = () => new Date().toISOString();
/** Local calendar day (the owner's day, not UTC). */
export { radarThumbPath };
export const localDay = (d = new Date()) => {
   const p = (n: number) => String(n).padStart(2, '0');
   return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
const daysAgo = (iso: string | null, ref: Date) => (iso ? (ref.getTime() - new Date(iso).getTime()) / 86_400_000 : Infinity);

type ItemRow = {
   id: string;
   day: string;
   job_id: string | null;
   platform: DailyPlatform;
   source: string;
   url: string;
   title: string;
   creator: string;
   published_at: string | null;
   metrics: string;
   observed_at: string;
   provenance: string;
   reference_id: string | null;
   thumbnail_url: string | null;
   thumb_file: string | null;
   duration_sec: number | null;
   author_name: string | null;
   origin: DailyOrigin;
   created_at: string;
};
const itemDto = (r: ItemRow) => ({
   id: r.id,
   day: r.day,
   platform: r.platform,
   source: r.source,
   origin: r.origin,
   url: r.url,
   title: r.title,
   creator: r.creator,
   publishedAt: r.published_at,
   metrics: JSON.parse(r.metrics) as Metric[],
   observedAt: r.observed_at,
   provenance: r.provenance,
   referenceId: r.reference_id,
   creatorName: r.author_name,
   durationSec: r.duration_sec,
   /** Local copy of the platform thumbnail (null when none could be saved). */
   thumb: r.thumb_file ? `/api/radar/daily/items/${r.id}/thumb` : null,
});
export type DailyItem = ReturnType<typeof itemDto>;

type TrendRow = { id: string; day: string; rank: number; topic: string; traffic: string | null; picture_url: string | null; news: string; observed_at: string; provenance: string };
const trendDto = (r: TrendRow) => ({ id: r.id, rank: r.rank, topic: r.topic, traffic: r.traffic, pictureUrl: r.picture_url, news: JSON.parse(r.news) as TrendNews[], observedAt: r.observed_at, provenance: r.provenance });
export type DailyTrend = ReturnType<typeof trendDto>;

export function createDailyRepo(db: Db) {
   return {
      watch: () => db.prepare('select id, kind, value, created_at as createdAt from radar_watch order by kind, created_at').all() as { id: string; kind: WatchKind; value: string; createdAt: string }[],
      addWatch(kind: WatchKind, value: string) {
         const count = (db.prepare('select count(*) c from radar_watch where kind = ?').get(kind) as { c: number }).c;
         if (count >= (kind === 'keyword' ? MAX_KEYWORDS : MAX_ACCOUNTS)) return { error: `${kind === 'keyword' ? '키워드' : '계정'}는 최대 ${kind === 'keyword' ? MAX_KEYWORDS : MAX_ACCOUNTS}개입니다` } as const;
         db.prepare('insert into radar_watch(id, kind, value, created_at) values (?, ?, ?, ?) on conflict(kind, value) do nothing').run(randomUUID(), kind, value, now());
         return { ok: true } as const;
      },
      removeWatch: (id: string) => db.prepare('delete from radar_watch where id = ?').run(id).changes > 0,
      items: (day: string) => (db.prepare('select * from daily_items where day = ? order by platform, rowid').all(day) as ItemRow[]).map(itemDto),
      trends: (day: string) => (db.prepare('select * from radar_trends where day = ? order by rank').all(day) as TrendRow[]).map(trendDto),
      /** Replaces the day's topics (a second pull the same day keeps the newest list). */
      saveTrends(day: string, topics: { topic: string; traffic: string | null; pictureUrl: string | null; news: TrendNews[] }[], observedAt: string, provenance: string) {
         db.transaction(() => {
            db.prepare('delete from radar_trends where day = ?').run(day);
            const ins = db.prepare('insert into radar_trends(id, day, rank, topic, traffic, picture_url, news, observed_at, provenance) values (?, ?, ?, ?, ?, ?, ?, ?, ?) on conflict(day, topic) do nothing');
            topics.forEach((t, i) => ins.run(randomUUID(), day, i + 1, t.topic, t.traffic, t.pictureUrl, JSON.stringify(t.news), observedAt, provenance));
         })();
      },
      item(id: string) {
         const r = db.prepare('select * from daily_items where id = ?').get(id) as ItemRow | undefined;
         return r && itemDto(r);
      },
      days: (limit = 14) => (db.prepare('select day, count(*) as count from daily_items group by day order by day desc limit ?').all(limit) as { day: string; count: number }[]),
      /** Adds a row, or refreshes the thumbnail link of a row already pulled today. Returns the row id and whether it is new. */
      upsert(day: string, jobId: string, item: NewItem) {
         const existing = db.prepare('select id from daily_items where day = ? and url = ?').get(day, item.url) as { id: string } | undefined;
         if (existing) {
            db.prepare('update daily_items set thumbnail_url = coalesce(?, thumbnail_url), duration_sec = coalesce(?, duration_sec), author_name = coalesce(?, author_name), metrics = ? where id = ?').run(item.thumbnailUrl, item.durationSec, item.creatorName, JSON.stringify(item.metrics), existing.id);
            return { id: existing.id, added: false };
         }
         const id = randomUUID();
         db.prepare(
            `insert into daily_items(id, day, job_id, platform, source, origin, url, title, creator, author_name, published_at, duration_sec, thumbnail_url, metrics, observed_at, provenance, created_at)
             values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
         ).run(id, day, jobId, item.platform, item.source, item.origin, item.url, item.title, item.creator, item.creatorName, item.publishedAt, item.durationSec, item.thumbnailUrl, JSON.stringify(item.metrics), item.observedAt, item.provenance, now());
         return { id, added: true };
      },
      /** Rows of a day with a thumbnail link but no saved copy yet. */
      missingThumbs: (day: string) => db.prepare('select id, thumbnail_url as url from daily_items where day = ? and thumb_file is null and thumbnail_url is not null').all(day) as { id: string; url: string }[],
      setThumb: (id: string, file: string) => db.prepare('update daily_items set thumb_file = ? where id = ?').run(file, id),
      thumbFile: (id: string) => (db.prepare('select thumb_file from daily_items where id = ?').get(id) as { thumb_file: string | null } | undefined)?.thumb_file ?? null,
      setReference: (id: string, referenceId: string) => db.prepare('update daily_items set reference_id = ? where id = ?').run(referenceId, id),
      /** Today's pull already queued, running or done (a failed pull is not retried automatically). */
      hasRunFor: (day: string) =>
         !!db.prepare(`select 1 from jobs where type = ? and json_extract(input, '$.day') = ? limit 1`).get(DAILY_JOB, day),
      activeRun: () => db.prepare(`select id from jobs where type = ? and status in ('queued','running') limit 1`).get(DAILY_JOB) as { id: string } | undefined,
   };
}
export type DailyRepo = ReturnType<typeof createDailyRepo>;
type NewItem = { platform: DailyPlatform; source: string; origin: DailyOrigin; url: string; title: string; creator: string; creatorName: string | null; publishedAt: string | null; durationSec: number | null; thumbnailUrl: string | null; metrics: Metric[]; observedAt: string; provenance: string };

const VIDEO_KEEP_DAYS = 7;
const INSTAGRAM_KEEP_DAYS = 3;

/** radar.daily — one pull for one local day. Partial results are kept; only a pull where every call failed fails. */
export function dailyRadarHandler(deps: { daily: DailyRepo; client: SocialClient; thumbsDir: string; fetchThumb?: ThumbFetcher; fetchTrends?: TrendsFetcher }): JobHandler {
   const fetchThumb = deps.fetchThumb ?? httpThumbFetcher;
   const fetchTrends = deps.fetchTrends ?? googleTrendsFetcher;
   return async ({ jobId, input, signal, log }) => {
      const { day } = input as { day: string };
      const watch = deps.daily.watch();
      const keywords = watch.filter((w) => w.kind === 'keyword').map((w) => w.value);
      const accounts = watch.filter((w) => w.kind === 'instagram').map((w) => w.value);

      const ref = new Date();
      const after = localDay(new Date(ref.getTime() - 2 * 86_400_000));
      const stats = { calls: 0, failed: 0, added: 0 };
      let stop: string | null = null;
      const call = async (endpoint: FreeEndpoint, body: Record<string, unknown>) => {
         if (stop) return null;
         stats.calls += 1;
         try {
            return await deps.client(endpoint, body, signal);
         } catch (e) {
            if (!(e instanceof SocialError)) throw e;
            if (e.code === 'NOT_FOUND') return null; // nothing matched: not a failure
            stats.failed += 1;
            log('warn', `${endpoint}: ${e.message}`);
            if (['RATE_LIMITED', 'NO_KEY', 'NO_CLI'].includes(e.code)) stop = e.message; // the rest would fail the same way
            return null;
         }
      };
      const prov = (endpoint: string) => `monid:${MONID_PROVIDER}${endpoint}`;
      const addVideos = (videos: ObservedVideo[], source: string, origin: DailyOrigin, endpoint: string, observedAt: string, keepDays: number) => {
         for (const v of videos.filter((x) => daysAgo(x.publishedAt, ref) <= keepDays)) {
            if (deps.daily.upsert(day, jobId, { platform: v.platform, source, origin, url: v.url, title: v.title, creator: v.creator, creatorName: null, publishedAt: v.publishedAt, durationSec: v.durationSec, thumbnailUrl: v.thumbnailUrl, metrics: v.metrics, observedAt, provenance: prov(endpoint) }).added) stats.added += 1;
         }
      };

      const searchVideos = async (query: string, origin: DailyOrigin) => {
         const tt = await call(FREE_ENDPOINTS.tiktokSearch, { query, limit: 10, postedWithin: 'yesterday', sortBy: 'most-liked' });
         if (tt) addVideos(videosFromOutput(tt.output, 'tiktok'), query, origin, FREE_ENDPOINTS.tiktokSearch, tt.observedAt, 2);
         // YouTube's free search has no date filter or sort: keep only hits that show a recent posting date
         const yt = await call(FREE_ENDPOINTS.youtubeSearch, { query, limit: 10 });
         if (yt) addVideos(videosFromOutput(yt.output, 'youtube'), query, origin, FREE_ENDPOINTS.youtubeSearch, yt.observedAt, VIDEO_KEEP_DAYS);
      };

      // 1. today's topics (no key, no cost); a failure here only means the feed has no trend rows today
      let trendError: string | null = null;
      let topics: string[] = [];
      try {
         const found = (await fetchTrends(TRENDS_GEO, signal)).slice(0, MAX_TREND_TOPICS);
         deps.daily.saveTrends(day, found, new Date().toISOString(), TRENDS_PROVENANCE(TRENDS_GEO));
         topics = found.map((t) => t.topic);
         log('info', `오늘의 주제 ${topics.length}개 (Google 트렌드)`);
      } catch (e) {
         if (signal.aborted) throw e;
         trendError = `Google 트렌드를 읽지 못했습니다: ${e instanceof Error ? e.message : String(e)}`;
         log('warn', trendError);
      }
      for (const topic of topics) await searchVideos(topic, 'trend');

      // 2. the owner's keywords and accounts
      for (const kw of keywords) {
         await searchVideos(kw, 'keyword');
         const x = await call(FREE_ENDPOINTS.xSearch, { query: `${kw} after:${after}`, limit: 10 });
         if (x) {
            for (const p of xPostsFromOutput(x.output)) {
               if (deps.daily.upsert(day, jobId, { platform: 'x', source: kw, origin: 'keyword', url: p.url, title: p.text, creator: p.creator, creatorName: p.creatorName || null, publishedAt: p.publishedAt, durationSec: null, thumbnailUrl: p.thumbnailUrl, metrics: p.metrics, observedAt: x.observedAt, provenance: prov(FREE_ENDPOINTS.xSearch) }).added) stats.added += 1;
            }
         }
      }
      for (const handle of accounts) {
         const ig = await call(FREE_ENDPOINTS.instagramReels, { handle, limit: 12 });
         if (ig) addVideos(videosFromOutput(ig.output, 'instagram'), `@${handle}`, 'account', FREE_ENDPOINTS.instagramReels, ig.observedAt, INSTAGRAM_KEEP_DAYS);
      }

      // thumbnails: copied into the workspace (CDN links expire); a missing one just shows no picture
      let thumbs = 0;
      for (const t of deps.daily.missingThumbs(day)) {
         if (signal.aborted) break;
         const img = await fetchThumb(t.url, signal).catch(() => null);
         if (!img) continue;
         deps.daily.setThumb(t.id, saveThumb(deps.thumbsDir, t.id, img));
         thumbs += 1;
      }
      if (thumbs) log('info', `썸네일 ${thumbs}개 저장`);
      log('info', `무료 호출 ${stats.calls}회 — 새 항목 ${stats.added}개${stats.failed ? `, 실패 ${stats.failed}회` : ''}`);
      if (stop && stats.added === 0) throw new Error(stop);
      if (stats.failed > 0 && stats.failed === stats.calls) throw new Error('모든 호출이 실패했습니다');
      if (trendError && stats.calls === 0) throw new Error(trendError);
      return { day, topics: topics.length, calls: stats.calls, added: stats.added, failed: stats.failed, stopped: stop, trendError };
   };
}

/** Starts today's pull when the app is up and none ran yet today. Checked at boot and every 30 minutes. Trends need no watch list. */
export function scheduleDailyRadar(deps: { daily: DailyRepo; enqueue: (day: string) => void; intervalMs?: number }) {
   const tick = () => {
      const day = localDay();
      if (deps.daily.hasRunFor(day)) return;
      deps.enqueue(day);
   };
   tick();
   const t = setInterval(tick, deps.intervalMs ?? 30 * 60 * 1000);
   t.unref();
   return () => clearInterval(t);
}
