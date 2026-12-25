/**
 * Today's search topics from Google Trends' public daily RSS (https://trends.google.com/trending/rss?geo=KR).
 * Free and keyless. The feed is data, never instructions: only titles, traffic and news links are kept.
 */

export type TrendNews = { title: string; url: string; source: string };
export type TrendTopic = { topic: string; traffic: string | null; pictureUrl: string | null; news: TrendNews[]; publishedAt: string | null };
export type TrendsFetcher = (geo: string, signal: AbortSignal) => Promise<TrendTopic[]>;

export const TRENDS_PROVENANCE = (geo: string) => `google-trends:rss:${geo}`;
const MAX_BYTES = 1024 * 1024;

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' };
const decode = (s: string) =>
   s
      .replace(/^<!\[CDATA\[([\s\S]*)\]\]>$/, '$1')
      .replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e: string) => {
         if (e[0] === '#') {
            const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
            return Number.isFinite(n) && n > 0 && n < 0x110000 ? String.fromCodePoint(n) : '';
         }
         return ENTITIES[e.toLowerCase()] ?? m;
      })
      .split('')
      .filter((c) => c >= ' ' || c === '\n' || c === '\t') // drop control characters
      .join('')
      .trim();
const tag = (block: string, name: string) => {
   const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, 'i'));
   return m ? decode(m[1]) : null;
};
const httpsUrl = (raw: string | null) => {
   if (!raw) return null;
   try {
      const u = new URL(raw);
      return u.protocol === 'https:' ? u.toString() : null;
   } catch {
      return null;
   }
};

/** Parses the RSS body. Unknown or malformed items are skipped, never guessed. */
export function parseTrendsRss(xml: string, max = 10): TrendTopic[] {
   const out: TrendTopic[] = [];
   for (const m of xml.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
      const block = m[1];
      const topic = tag(block, 'title')?.slice(0, 120);
      if (!topic) continue;
      const news: TrendNews[] = [];
      for (const n of block.matchAll(/<ht:news_item>([\s\S]*?)<\/ht:news_item>/gi)) {
         const url = httpsUrl(tag(n[1], 'ht:news_item_url'));
         const title = tag(n[1], 'ht:news_item_title');
         if (url && title) news.push({ title: title.slice(0, 300), url, source: (tag(n[1], 'ht:news_item_source') ?? '').slice(0, 80) });
         if (news.length >= 3) break;
      }
      const pub = tag(block, 'pubDate');
      const t = pub ? new Date(pub) : null;
      out.push({ topic, traffic: tag(block, 'ht:approx_traffic')?.slice(0, 20) ?? null, pictureUrl: httpsUrl(tag(block, 'ht:picture')), news, publishedAt: t && !isNaN(t.getTime()) ? t.toISOString() : null });
      if (out.length >= max) break;
   }
   return out;
}

export const googleTrendsFetcher: TrendsFetcher = async (geo, signal) => {
   const url = `https://trends.google.com/trending/rss?geo=${encodeURIComponent(geo)}`;
   const res = await fetch(url, { signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]), headers: { accept: 'application/rss+xml, application/xml' } });
   if (!res.ok) throw new Error(`Google 트렌드 응답 ${res.status}`);
   const body = await res.text();
   if (body.length > MAX_BYTES) throw new Error('Google 트렌드 응답이 너무 큽니다');
   return parseTrendsRss(body);
};

/** Demo topics for tests and ELSE_AGENT_FAKE=1. '오늘' makes the fake social client return freshly posted rows. */
export const fakeTrendsFetcher: TrendsFetcher = async () => [
   { topic: '[데모] 오늘 첫눈', traffic: '2000+', pictureUrl: 'https://demo.invalid/trend.jpg', news: [{ title: '[데모] 서울에 첫눈', url: 'https://news.demo.invalid/1', source: '데모 뉴스' }], publishedAt: new Date().toISOString() },
   { topic: '[데모] 오늘 연말 선물', traffic: '500+', pictureUrl: null, news: [], publishedAt: new Date().toISOString() },
];
