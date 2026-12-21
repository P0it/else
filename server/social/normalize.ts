/**
 * Turns Monid free-tier results into one shape. Metric values are copied as observed; a missing or
 * non-numeric value stays null (unknown), never 0.
 */
export type Platform = 'youtube' | 'tiktok' | 'instagram';
export type Metric = { label: string; value: number | null; unit: string };
export type ObservedVideo = {
   url: string;
   platform: Platform;
   title: string;
   creator: string;
   /** What the creator tools take: YouTube channel id (or handle), TikTok/Instagram handle. */
   creatorId: string;
   publishedAt: string | null;
   durationSec: number | null;
   thumbnailUrl: string | null;
   metrics: Metric[];
};

const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const str = (v: unknown) => (typeof v === 'string' ? v : '');

/** Canonical URL used for de-duplication: https, no tracking parameters, one form per video. Null if not a video URL we know. */
export function normalizeVideoUrl(raw: string): { url: string; platform: Platform } | null {
   let u: URL;
   try {
      u = new URL(raw.trim());
   } catch {
      return null;
   }
   if (u.protocol !== 'https:' && u.protocol !== 'http:') return null;
   const host = u.hostname.toLowerCase().replace(/^(www\.|m\.)/, '');
   if (host === 'youtube.com' || host === 'youtu.be') {
      const id = host === 'youtu.be' ? u.pathname.slice(1).split('/')[0] : u.pathname.startsWith('/shorts/') ? u.pathname.split('/')[2] : u.searchParams.get('v');
      return id && /^[\w-]{11}$/.test(id) ? { url: `https://www.youtube.com/watch?v=${id}`, platform: 'youtube' } : null;
   }
   if (host === 'tiktok.com') {
      const m = u.pathname.match(/^\/@([\w.-]+)\/video\/(\d+)/);
      return m ? { url: `https://www.tiktok.com/@${m[1]}/video/${m[2]}`, platform: 'tiktok' } : null;
   }
   if (host === 'instagram.com') {
      const m = u.pathname.match(/^\/(?:[\w.]+\/)?(reel|reels|p)\/([\w-]+)/);
      return m ? { url: `https://www.instagram.com/${m[1] === 'p' ? 'p' : 'reel'}/${m[2]}/`, platform: 'instagram' } : null;
   }
   return null;
}

type RawVideo = Record<string, unknown> & { author?: Record<string, unknown>; channel?: Record<string, unknown> };

export function toObservedVideo(raw: RawVideo, platform: Platform): ObservedVideo | null {
   const norm = normalizeVideoUrl(str(raw.url));
   if (!norm || norm.platform !== platform) return null;
   const creator = platform === 'youtube' ? str(raw.channel?.name) || str(raw.channel?.handle) : str(raw.author?.handle) || str(raw.author?.displayName);
   const creatorId = platform === 'youtube' ? str(raw.channel?.id) || str(raw.channel?.handle) : str(raw.author?.handle);
   const text = str(raw.title) || str(raw.text);
   const metrics: Metric[] = [
      { label: '조회수', value: num(raw.views), unit: '회' },
      { label: '좋아요', value: num(raw.likes), unit: '개' },
      { label: '댓글', value: num(raw.comments), unit: '개' },
   ];
   if (platform === 'tiktok') metrics.push({ label: '공유', value: num(raw.shares), unit: '회' });
   return {
      url: norm.url,
      platform,
      title: text.replace(/\s+/g, ' ').trim().slice(0, 300),
      creator: creator.slice(0, 120),
      creatorId: creatorId.slice(0, 120),
      publishedAt: str(raw.postedAt) || null,
      durationSec: num(raw.durationSeconds),
      thumbnailUrl: str(raw.thumbnailUrl) || null,
      metrics,
   };
}

/** Videos out of a search / reels / single-video output. */
export function videosFromOutput(output: unknown, platform: Platform): ObservedVideo[] {
   if (!output || typeof output !== 'object') return [];
   const o = output as { videos?: unknown; reels?: unknown; items?: unknown; url?: unknown };
   const list = Array.isArray(o.videos) ? o.videos : Array.isArray(o.reels) ? o.reels : Array.isArray(o.items) ? o.items : typeof o.url === 'string' ? [o] : [];
   return list.flatMap((v) => {
      const x = v && typeof v === 'object' ? toObservedVideo(v as RawVideo, platform) : null;
      return x ? [x] : [];
   });
}

export type ObservedComment = { text: string; likes: number | null; postedAt: string | null };

/** Top-level comments as observed (text trimmed, likes null when not shown). */
export function commentsFromOutput(output: unknown, max = 20): ObservedComment[] {
   const list = output && typeof output === 'object' && Array.isArray((output as { comments?: unknown }).comments) ? (output as { comments: unknown[] }).comments : [];
   return list.slice(0, max).flatMap((c) => {
      if (!c || typeof c !== 'object') return [];
      const r = c as Record<string, unknown>;
      const text = str(r.text).replace(/\s+/g, ' ').trim();
      return text ? [{ text: text.slice(0, 300), likes: num(r.likes), postedAt: str(r.postedAt) || null }] : [];
   });
}

export type ObservedPost = { url: string; title: string; subreddit: string; score: number | null; comments: number | null; postedAt: string | null; text: string };

export function redditPostsFromOutput(output: unknown): ObservedPost[] {
   const list = output && typeof output === 'object' && Array.isArray((output as { posts?: unknown }).posts) ? (output as { posts: unknown[] }).posts : [];
   return list.flatMap((p) => {
      if (!p || typeof p !== 'object') return [];
      const r = p as Record<string, unknown>;
      const url = str(r.url);
      if (!/^https:\/\/(www\.)?reddit\.com\//.test(url)) return [];
      return [{ url, title: str(r.title).slice(0, 300), subreddit: str(r.subreddit).slice(0, 80), score: num(r.likes), comments: num(r.comments), postedAt: str(r.postedAt) || null, text: str(r.text).replace(/\s+/g, ' ').trim().slice(0, 400) }];
   });
}

export type ObservedXPost = { url: string; text: string; creator: string; creatorName: string; publishedAt: string | null; thumbnailUrl: string | null; metrics: Metric[] };

/** X posts from the free search (found through Google, so coverage is partial). */
export function xPostsFromOutput(output: unknown): ObservedXPost[] {
   const list = output && typeof output === 'object' && Array.isArray((output as { posts?: unknown }).posts) ? (output as { posts: unknown[] }).posts : [];
   return list.flatMap((p) => {
      if (!p || typeof p !== 'object') return [];
      const r = p as RawVideo;
      let u: URL;
      try {
         u = new URL(str(r.url));
      } catch {
         return [];
      }
      const m = u.pathname.match(/^\/([\w]+)\/status\/(\d+)/);
      if (u.protocol !== 'https:' || !/^(www\.)?(x|twitter)\.com$/.test(u.hostname) || !m) return [];
      return [
         {
            url: `https://x.com/${m[1]}/status/${m[2]}`,
            text: str(r.text).replace(/\s+/g, ' ').trim().slice(0, 400),
            creator: str(r.author?.handle).slice(0, 120),
            creatorName: str((r.author as { displayName?: unknown } | undefined)?.displayName).slice(0, 120),
            publishedAt: str(r.postedAt) || null,
            thumbnailUrl: str(r.thumbnailUrl) || null,
            metrics: [
               { label: '조회수', value: num(r.views), unit: '회' },
               { label: '좋아요', value: num(r.likes), unit: '개' },
               { label: '댓글', value: num(r.comments), unit: '개' },
               { label: '리포스트', value: num(r.reposts), unit: '회' },
            ],
         },
      ];
   });
}
