import { readFileSync } from 'node:fs';
import { FREE_ENDPOINTS, SocialError, type SocialClient } from './monid';

/**
 * Deterministic stand-in for Monid, used by tests and the e2e server (ELSE_AGENT_FAKE=1).
 * Every value is a labelled demo value ([데모]); nothing here is observed data.
 */
export const fakeSocialClient: SocialClient = async (endpoint, input, signal) => {
   if (signal.aborted) throw new DOMException('aborted', 'AbortError');
   const observedAt = new Date().toISOString();
   const ok = (output: unknown) => ({ runId: `fake-${endpoint}`, endpoint, output, observedAt });
   const recent = new Date(Date.now() - 3 * 3600_000).toISOString();
   // queries containing '오늘' get freshly posted demo rows (the daily radar keeps only recent posts)
   const today = String(input.query ?? '').includes('오늘');
   // one distinct video per query, so a topic and a keyword never collapse into the same row
   const n = String([...String(input.query ?? '')].reduce((h, c) => (h * 31 + c.codePointAt(0)!) % 100000, 7)).padStart(5, '0');
   if (today && endpoint === FREE_ENDPOINTS.youtubeSearch)
      return ok({ videos: [{ id: `demoTOD${n}`.slice(0, 11), url: `https://www.youtube.com/watch?v=${`demoTOD${n}`.slice(0, 11)}`, title: `[데모] ${input.query} 오늘 올라온 영상`, channel: { id: 'UCdemo', name: '데모 채널' }, views: 5400, likes: 210, comments: null, durationSeconds: 320, postedAt: recent, thumbnailUrl: 'https://demo.invalid/yt.jpg' }, { id: 'demoOLD0001', url: 'https://www.youtube.com/watch?v=demoOLD0001', title: '[데모] 오래된 영상', channel: { name: '데모' }, views: 1, postedAt: '2020-01-01T00:00:00.000Z' }] });
   if (today && endpoint === FREE_ENDPOINTS.tiktokSearch)
      return ok({ videos: [{ id: `77999999999999${n}`, url: `https://www.tiktok.com/@demo_today/video/77999999999999${n}`, text: `[데모] ${input.query} 틱톡`, author: { handle: 'demo_today' }, views: 120000, likes: 9100, comments: 88, shares: 400, durationSeconds: 31, postedAt: recent, thumbnailUrl: 'https://demo.invalid/tt.jpg' }] });
   switch (endpoint) {
      case FREE_ENDPOINTS.youtubeSearch:
         return ok({
            query: input.query,
            videos: [
               { id: 'demoAAAAAA1', url: 'https://www.youtube.com/watch?v=demoAAAAAA1', title: '[데모] 새벽 산책 브이로그', channel: { id: 'UCdemo', name: '데모 채널' }, views: 37602, likes: 1634, comments: null, durationSeconds: 971, postedAt: '2026-11-06T10:00:01.000Z' },
               { id: 'demoAAAAAA2', url: 'https://www.youtube.com/shorts/demoAAAAAA2', title: '[데모] 1분 산책 쇼츠', channel: { name: '데모 쇼츠' }, views: 1200, likes: null, comments: null, durationSeconds: 58, postedAt: null },
            ],
         });
      case FREE_ENDPOINTS.tiktokSearch:
         return ok({
            query: input.query,
            videos: [{ id: '7712820906669690119', url: 'https://www.tiktok.com/@demo_user/video/7712820906669690119?is_from_webapp=1', text: '[데모] 새벽기상 모닝루틴', author: { handle: 'demo_user' }, views: 16886, likes: 907, comments: 12, shares: 30, durationSeconds: 23, postedAt: '2026-11-27T12:04:26.000Z' }],
         });
      case FREE_ENDPOINTS.youtubeTranscript:
      case FREE_ENDPOINTS.tiktokTranscript:
         return ok({ language: 'ko', text: '[데모] 아까 저기서 뜬다니까. 와 근데 진짜 예뻐.' });
      case FREE_ENDPOINTS.youtubeComments:
      case FREE_ENDPOINTS.tiktokComments:
      case FREE_ENDPOINTS.instagramComments:
         return ok({
            comments: [
               { id: 'c1', author: 'a', text: '[데모] 저도 새벽에 걸으면 생각이 정리돼요', likes: 59, replies: 1, postedAt: '2026-11-20T00:00:00.000Z' },
               { id: 'c2', author: 'b', text: '[데모] 어디인지 알려주세요', likes: null, replies: 0, postedAt: null },
            ],
         });
      case FREE_ENDPOINTS.youtubeChannelVideos:
         return ok({ channelId: input.channel, videos: [{ id: 'demoAAAAAA3', url: 'https://www.youtube.com/watch?v=demoAAAAAA3', title: '[데모] 같은 채널의 다른 영상', channel: { id: 'UCdemo', name: '데모 채널' }, views: 9000, likes: 300, comments: 10, durationSeconds: 600, postedAt: '2026-10-01T00:00:00.000Z' }] });
      case FREE_ENDPOINTS.tiktokAccountVideos:
         return ok({ handle: input.handle, videos: [] });
      case FREE_ENDPOINTS.xSearch:
         return ok({ posts: [{ id: '1', url: 'https://x.com/demo_x/status/1999', author: { handle: 'demo_x', displayName: '데모 계정' }, thumbnailUrl: 'https://demo.invalid/x.jpg', text: `[데모] ${String(input.query).split(' after:')[0]}에 대한 X 글`, likes: 77, comments: 5, reposts: 12, views: null, postedAt: recent }] });
      case FREE_ENDPOINTS.instagramReels:
         return ok({ reels: [{ id: 'r1', url: `https://www.instagram.com/reel/DemoReel1/`, author: { handle: input.handle }, text: '[데모] 계정의 최근 릴스', likes: 340, comments: 12, views: 8800, durationSeconds: 15, postedAt: recent, thumbnailUrl: 'https://demo.invalid/ig.jpg' }] });
      case FREE_ENDPOINTS.redditSearch:
         return ok({ posts: [{ id: 'r1', url: 'https://www.reddit.com/r/demo/comments/r1/demo/', title: '[데모] 새벽 산책 루틴 있나요?', subreddit: 'demo', likes: 120, comments: 45, postedAt: '2026-12-01T00:00:00.000Z', text: '[데모] 본문' }] });
      case FREE_ENDPOINTS.youtubeVideo:
      case FREE_ENDPOINTS.tiktokVideo:
         throw new SocialError('결과가 없습니다(비공개·삭제·검색 결과 없음).', 'NOT_FOUND');
   }
   throw new SocialError(`허용되지 않은 엔드포인트입니다: ${endpoint}`, 'NOT_ALLOWED');
};

/** Demo thumbnails: the bundled demo still, never a network fetch. */
export const fakeThumbFetcher = async (url: string) =>
   url.startsWith('https://demo.invalid/') ? { bytes: new Uint8Array(readFileSync('public/demo-media/rain-city.jpg')), ext: 'jpg' } : null;
