import { FREE_ENDPOINTS, SocialError, type SocialClient } from './monid';

/**
 * Deterministic stand-in for Monid, used by tests and the e2e server (ELSE_AGENT_FAKE=1).
 * Every value is a labelled demo value ([데모]); nothing here is observed data.
 */
export const fakeSocialClient: SocialClient = async (endpoint, input, signal) => {
   if (signal.aborted) throw new DOMException('aborted', 'AbortError');
   const observedAt = new Date().toISOString();
   const ok = (output: unknown) => ({ runId: `fake-${endpoint}`, endpoint, output, observedAt });
   switch (endpoint) {
      case FREE_ENDPOINTS.youtubeSearch:
         return ok({
            query: input.query,
            videos: [
               { id: 'demoAAAAAA1', url: 'https://www.youtube.com/watch?v=demoAAAAAA1', title: '[데모] 새벽 산책 브이로그', channel: { name: '데모 채널' }, views: 37602, likes: 1634, comments: null, durationSeconds: 971, postedAt: '2026-11-06T10:00:01.000Z' },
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
      case FREE_ENDPOINTS.youtubeVideo:
      case FREE_ENDPOINTS.tiktokVideo:
      case FREE_ENDPOINTS.instagramReels:
         throw new SocialError('결과가 없습니다(비공개·삭제·검색 결과 없음).', 'NOT_FOUND');
   }
   throw new SocialError(`허용되지 않은 엔드포인트입니다: ${endpoint}`, 'NOT_ALLOWED');
};
