import { existsSync, mkdirSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { JobHandler } from '../queue';
import { runProcess } from '../process';
import type { AssetRepo } from '../../assets/repo';
import { probeMedia } from '../../assets/media-info';
import { FFMPEG_INSTALL_HINT, locateTool } from '../../tools';
import { toAss } from '../../edit/captions';
import { buildRenderArgs, progressSeconds, type Edl, type Fit } from '../../edit/edl';
import { prepareEdl } from '../../edit/prepare';

export type PreviewAspect = '16:9' | '9:16';
export const PREVIEW_SIZE: Record<PreviewAspect, { width: number; height: number }> = { '16:9': { width: 640, height: 360 }, '9:16': { width: 360, height: 640 } };
/** Previews kept per project (newest first); older ones are removed after each new preview. */
export const PREVIEWS_KEPT = 4;

export type PreviewInput = { projectId: string; key: string; edl: Edl; aspect: PreviewAspect; fit: Fit; burnCaptions: boolean; loudness: 'off' | 'platform' };

export const previewFile = (previewsDir: string, projectId: string, key: string) => path.join(previewsDir, projectId, `${key}.mp4`);

type Deps = { assets: AssetRepo; previewsDir: string; fontsDir: string; roots: () => string[]; env: NodeJS.ProcessEnv };

/**
 * edit.preview — renders the current (possibly unsaved) edit at low resolution with the same filter graph as the
 * final render: clip trims and order, burned captions, narration, music, ducking and loudness. Nothing is recorded as a
 * render and nothing can be approved or exported from it. Output lives in workspace/cache/previews/<project>/<key>.mp4.
 */
export function previewEditHandler(deps: Deps): JobHandler {
   return async ({ input, signal, log, progress }) => {
      const { projectId, key, edl, aspect, fit, burnCaptions, loudness } = input as PreviewInput;
      const size = PREVIEW_SIZE[aspect];
      if (!size || !/^[a-f0-9]{24}$/.test(key)) throw new Error('미리보기 설정이 올바르지 않습니다');
      const ffmpeg = locateTool('ffmpeg', deps.env);
      const ffprobe = locateTool('ffprobe', deps.env);
      if (!ffmpeg || !ffprobe) throw new Error(`FFmpeg/ffprobe를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);

      const burn = burnCaptions && edl.captions.length > 0;
      const { clips, audio, total } = await prepareEdl(edl, deps.assets, deps.roots(), { checkCaptions: burn });
      if (burn && !existsSync(deps.fontsDir)) throw new Error(`자막 글꼴 폴더가 없습니다: ${deps.fontsDir}`);

      const dir = path.dirname(previewFile(deps.previewsDir, projectId, key));
      mkdirSync(dir, { recursive: true });
      const final = previewFile(deps.previewsDir, projectId, key);
      const partial = path.join(dir, `${key}.partial.mp4`);
      const assFile = path.join(dir, `${key}.ass`);
      if (burn) writeFileSync(assFile, toAss(edl.captions, size.width, size.height), 'utf8');
      log('info', `미리보기 ${size.width}×${size.height} · 클립 ${clips.length}개 · ${total.toFixed(2)}초${burn ? ` · 자막 ${edl.captions.length}개` : ''}${audio.length ? ` · 오디오 트랙 ${audio.length}개` : ''}`);
      progress(0);
      try {
         await runProcess(
            ffmpeg,
            buildRenderArgs({ clips, width: size.width, height: size.height, fit, out: partial, loudness: loudness === 'platform', subtitles: burn ? { file: assFile, fontsDir: deps.fontsDir } : undefined, audio, mix: edl.mix, quality: 'preview' }),
            {
               signal,
               timeoutMs: Math.max(5 * 60_000, total * 30_000),
               onStdoutLine: (line) => {
                  const s = progressSeconds(line);
                  if (s !== undefined && total > 0) progress(Math.min(0.99, s / total));
               },
            }
         );
         const info = await probeMedia(ffprobe, partial, signal);
         if (info.width !== size.width || info.height !== size.height || !info.audioCodec) throw new Error(`미리보기 검증 실패: ${info.width}x${info.height}, 오디오 ${info.audioCodec ?? '없음'}`);
         renameSync(partial, final);
         pruneOld(dir);
         progress(1);
         return { key, durationSec: info.durationSec, sizeBytes: statSync(final).size };
      } finally {
         if (existsSync(partial)) rmSync(partial, { force: true });
         rmSync(assFile, { force: true });
      }
   };
}

/** Keep only the newest PREVIEWS_KEPT previews of one project. */
function pruneOld(dir: string) {
   const files = readdirSync(dir)
      .filter((f) => /^[a-f0-9]{24}\.mp4$/.test(f))
      .map((f) => ({ f, t: statSync(path.join(dir, f)).mtimeMs }))
      .sort((a, b) => b.t - a.t);
   for (const { f } of files.slice(PREVIEWS_KEPT)) rmSync(path.join(dir, f), { force: true });
}
