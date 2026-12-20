import { runProcess } from '../jobs/process';

/**
 * Public social data through Monid's free tier ("Free Social API", provider `sft`), called via the
 * official Monid CLI. The CLI keeps the API key in its own config (~/.config/monid), so the key never
 * passes through else.: not in the DB, the logs or API responses.
 *
 * Only the free endpoints below are reachable from here. They answer $0; a run that still reports a
 * cost is treated as an error, so this client can never spend the wallet.
 */
export const FREE_ENDPOINTS = {
   tiktokSearch: '/free/tiktok/search',
   tiktokVideo: '/free/tiktok/video',
   tiktokTranscript: '/free/tiktok/transcript',
   youtubeSearch: '/free/youtube/search',
   youtubeVideo: '/free/youtube/video',
   youtubeTranscript: '/free/youtube/transcript',
   instagramReels: '/free/instagram/reels',
   youtubeComments: '/free/youtube/comments',
   tiktokComments: '/free/tiktok/comments',
   instagramComments: '/free/instagram/comments',
   youtubeChannelVideos: '/free/youtube/channel-videos',
   tiktokAccountVideos: '/free/tiktok/videos',
   redditSearch: '/free/reddit/search',
   xSearch: '/free/x/search',
} as const;
export type FreeEndpoint = (typeof FREE_ENDPOINTS)[keyof typeof FREE_ENDPOINTS];
const ALLOWED = new Set<string>(Object.values(FREE_ENDPOINTS));
export const MONID_PROVIDER = 'sft';

export type SocialRun = { runId: string | null; endpoint: FreeEndpoint; output: unknown; observedAt: string };

/** One call to a free endpoint. Rejects with a readable message (rate limit, not found, missing key …). */
export type SocialClient = (endpoint: FreeEndpoint, input: Record<string, unknown>, signal: AbortSignal) => Promise<SocialRun>;

export class SocialError extends Error {
   constructor(
      message: string,
      readonly code: string
   ) {
      super(message);
   }
}

type CliRun = { runId?: string; status?: string; providerResponse?: { httpStatus?: number }; cost?: { value?: number }; output?: unknown };
type CliError = { error?: { code?: string; message?: string } };

const MESSAGES: Record<string, string> = {
   NO_KEY: 'Monid API 키가 없습니다. 터미널에서 `monid keys add -k <키> -l main`으로 등록하세요.',
   NO_CLI: 'Monid CLI를 찾을 수 없습니다. `npm install -g @monid-ai/cli`로 설치하거나 MONID_PATH를 지정하세요.',
   RATE_LIMITED: 'Monid 무료 한도에 걸렸습니다(시간당 50회, 하루 200회). 잠시 뒤 다시 실행하세요.',
   NOT_FOUND: '결과가 없습니다(비공개·삭제·검색 결과 없음).',
};

/** Parses the CLI's JSON. Exported for tests. */
export function interpretCliResult(endpoint: FreeEndpoint, stdout: string, exitOk: boolean): SocialRun {
   let parsed: CliRun & CliError;
   try {
      parsed = JSON.parse(stdout) as CliRun & CliError;
   } catch {
      throw new SocialError(exitOk ? 'Monid 응답을 읽지 못했습니다' : `Monid 실행 실패: ${stdout.trim().slice(0, 200) || '응답 없음'}`, 'BAD_OUTPUT');
   }
   if (parsed.error) {
      const code = parsed.error.code ?? 'ERROR';
      const msg = parsed.error.message ?? '';
      if (/no active api key/i.test(msg)) throw new SocialError(MESSAGES.NO_KEY, 'NO_KEY');
      throw new SocialError(MESSAGES[code] ?? `Monid 오류(${code}): ${msg.slice(0, 200)}`, code);
   }
   if ((parsed.cost?.value ?? 0) > 0) throw new SocialError(`무료가 아닌 실행이 감지되었습니다($${parsed.cost?.value}). 중단합니다.`, 'NOT_FREE');
   const http = parsed.providerResponse?.httpStatus ?? 0;
   if (parsed.status !== 'COMPLETED') throw new SocialError(`Monid 실행이 끝나지 않았습니다(${parsed.status ?? '상태 없음'})`, parsed.status ?? 'UNKNOWN');
   if (http === 404) throw new SocialError(MESSAGES.NOT_FOUND, 'NOT_FOUND');
   if (http === 429) throw new SocialError(MESSAGES.RATE_LIMITED, 'RATE_LIMITED');
   if (http < 200 || http >= 300) throw new SocialError(`출처 서비스가 오류로 답했습니다(HTTP ${http})`, 'PROVIDER_ERROR');
   return { runId: parsed.runId ?? null, endpoint, output: parsed.output ?? null, observedAt: new Date().toISOString() };
}

export function createMonidClient(env: NodeJS.ProcessEnv = process.env): SocialClient {
   const bin = env.MONID_PATH || 'monid';
   return async (endpoint, input, signal) => {
      if (!ALLOWED.has(endpoint)) throw new SocialError(`허용되지 않은 엔드포인트입니다: ${endpoint}`, 'NOT_ALLOWED');
      const args = ['run', '-p', MONID_PROVIDER, '-e', endpoint, '-i', JSON.stringify(input), '-w', '90', '-j'];
      try {
         const r = await runProcess(bin, args, { signal, timeoutMs: 120_000, maxBuffer: 4 * 1024 * 1024, env: { ...env, NO_COLOR: '1' } });
         return interpretCliResult(endpoint, r.stdout, true);
      } catch (e) {
         if (e instanceof SocialError) throw e;
         const err = e as Error & { code?: unknown; stdout?: string };
         if (err.name === 'AbortError') throw e;
         if (err.code === 'ENOENT') throw new SocialError(MESSAGES.NO_CLI, 'NO_CLI');
         if (typeof err.stdout === 'string' && err.stdout.trim()) return interpretCliResult(endpoint, err.stdout, false);
         throw new SocialError(`Monid 실행 실패: ${err.message.slice(0, 200)}`, 'CLI_FAILED');
      }
   };
}
