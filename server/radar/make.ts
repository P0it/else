import type { DailyItem } from './daily';
import type { Brief } from '../creative/repo';
import { FREE_ENDPOINTS, SocialError, type SocialClient } from '../social/monid';
import { normalizeVideoUrl } from '../social/normalize';

/**
 * "이걸로 만들기": turns a feed video into a project whose brief carries the reference, then the director drafts a
 * script and shot list in the same structure. Two ways to make it:
 * - footage: the owner films it (A-roll/B-roll shots, project starts in edit)
 * - generate: every shot is generative with a concrete prompt (generation itself is a manual handoff for now)
 */
export type MakeMode = 'footage' | 'generate';

const TRANSCRIPT_CHARS = 1500;
const TRANSCRIPT_TIMEOUT_MS = 20_000;

/** Free transcript of a YouTube/TikTok video, trimmed. Null when there is none or it could not be read in time. */
export async function readTranscript(client: SocialClient, url: string, signal: AbortSignal): Promise<string | null> {
   const norm = normalizeVideoUrl(url);
   if (!norm || norm.platform === 'instagram') return null;
   const endpoint = norm.platform === 'tiktok' ? FREE_ENDPOINTS.tiktokTranscript : FREE_ENDPOINTS.youtubeTranscript;
   try {
      const r = await client(endpoint, { video: norm.url }, AbortSignal.any([signal, AbortSignal.timeout(TRANSCRIPT_TIMEOUT_MS)]));
      const text = String((r.output as { text?: unknown } | null)?.text ?? '').replace(/\s+/g, ' ').trim();
      return text ? text.slice(0, TRANSCRIPT_CHARS) : null;
   } catch (e) {
      if (e instanceof SocialError || (e instanceof Error && (e.name === 'TimeoutError' || e.name === 'AbortError'))) return null;
      throw e;
   }
}

const views = (item: DailyItem) => item.metrics.find((m) => m.label === '조회수')?.value ?? null;
const vertical = (item: DailyItem) => item.platform !== 'youtube' || item.url.includes('/shorts/') || (item.durationSec !== null && item.durationSec <= 60);

/** The project's format summary, e.g. "9:16 · 31초". */
export const projectFormat = (item: DailyItem) => `${vertical(item) ? '9:16' : '16:9'}${item.durationSec !== null ? ` · ${Math.round(item.durationSec)}초` : ''}`;

export function projectTitle(item: DailyItem) {
   const base = (item.title || (item.creator ? `@${item.creator}` : '레퍼런스')).replace(/\s+/g, ' ').trim();
   return `${base.length > 50 ? `${base.slice(0, 50)}…` : base} — 내 버전`;
}

/** The brief a reference project starts with. Observed values only; unknown stays unknown. */
export function referenceBrief(item: DailyItem, mode: MakeMode, transcript: string | null): Brief {
   const v = views(item);
   const lines = [
      `${item.platform} · ${item.url}`,
      `제목: ${item.title || '(없음)'}`,
      item.creator ? `만든 사람: @${item.creator}` : null,
      item.durationSec !== null ? `길이: ${Math.round(item.durationSec)}초` : null,
      `조회수: ${v === null ? '알 수 없음' : v.toLocaleString('en-US')} (${item.observedAt.slice(0, 10)} 관찰)`,
      `찾은 경로: ${item.origin === 'trend' ? `오늘의 주제 "${item.source}"` : item.source}`,
      transcript ? `대본 앞부분: ${transcript}` : '대본: 읽지 못함(제목·길이만으로 구성을 추정해야 함)',
      mode === 'footage'
         ? '만드는 방식: 내가 직접 찍은 영상. 샷은 A-roll·B-roll·화면 녹화로, 혼자 찍을 수 있게.'
         : '만드는 방식: 생성형. 모든 샷은 생성형이고, 각 샷에 이미지·영상 생성 도구에 그대로 넣을 프롬프트를 쓴다.',
   ];
   return {
      reference: lines.filter(Boolean).join('\n'),
      format: vertical(item) ? '세로 9:16 숏폼' : '가로 16:9',
      length: item.durationSec !== null ? `약 ${Math.round(item.durationSec)}초 (레퍼런스와 비슷하게)` : '',
      language: '한국어',
      boundaries: '레퍼런스의 구성(훅·전개·길이·리듬)만 따른다. 장면·문구·인물·음악을 그대로 베끼지 않는다.',
   };
}
