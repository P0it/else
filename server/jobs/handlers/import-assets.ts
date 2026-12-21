import { randomUUID } from 'node:crypto';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import type { JobHandler } from '../queue';
import type { AssetRepo } from '../../assets/repo';
import { hashFile, makeThumbnail, probeMedia } from '../../assets/media-info';
import { mediaKindOf } from '../../media';
import { resolveInsideRoots } from '../../paths';
import { FFMPEG_INSTALL_HINT, locateTool } from '../../tools';

type Deps = { repo: AssetRepo; thumbsDir: string; roots: () => string[]; env: NodeJS.ProcessEnv };

/**
 * assets.import — for each path: re-validate inside approved roots, hash, dedupe, ffprobe, thumbnail.
 * Originals are only read. Failures on one file are logged and do not stop the others.
 */
export function importAssetsHandler(deps: Deps): JobHandler {
   return async ({ input, signal, log, progress }) => {
      const paths = (input as { paths?: unknown }).paths;
      if (!Array.isArray(paths) || paths.length === 0) throw new Error('가져올 파일이 없습니다');
      const ffprobe = locateTool('ffprobe', deps.env);
      const ffmpeg = locateTool('ffmpeg', deps.env);
      if (!ffprobe || !ffmpeg) throw new Error(`FFmpeg/ffprobe를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);

      const summary = { imported: 0, duplicates: 0, skipped: 0, failed: 0, assetIds: [] as string[] };
      for (const [i, raw] of paths.entries()) {
         if (signal.aborted) throw new DOMException('aborted', 'AbortError');
         const label = path.basename(String(raw));
         try {
            const file = await resolveInsideRoots(String(raw), deps.roots());
            const r = await importFile(deps, file, signal, log);
            if (r.status === 'skipped') {
               summary.skipped++;
               continue;
            }
            summary.assetIds.push(r.assetId);
            if (r.status === 'duplicate') {
               summary.duplicates++;
               continue;
            }
            log('info', `가져옴: ${label}`);
            summary.imported++;
         } catch (e) {
            if (signal.aborted) throw e;
            log('error', `실패: ${label} — ${(e as Error).message}`);
            summary.failed++;
         } finally {
            progress((i + 1) / paths.length);
         }
      }
      log('info', `요약: 가져옴 ${summary.imported}, 중복 ${summary.duplicates}, 건너뜀 ${summary.skipped}, 실패 ${summary.failed}`);
      if (summary.imported + summary.duplicates === 0 && summary.failed > 0) throw new Error('모든 파일을 가져오지 못했습니다');
      return summary;
   };
}

type ImportDeps = Pick<Deps, 'repo' | 'thumbsDir' | 'env'>;
export type ImportResult = { status: 'imported' | 'duplicate'; assetId: string } | { status: 'skipped' };

/** Imports one already-validated file: hash, dedupe, ffprobe, thumbnail. The original is only read. */
export async function importFile(deps: ImportDeps, file: string, signal: AbortSignal, log: (level: 'info' | 'warn' | 'error', msg: string) => void): Promise<ImportResult> {
   const ffprobe = locateTool('ffprobe', deps.env);
   const ffmpeg = locateTool('ffmpeg', deps.env);
   if (!ffprobe || !ffmpeg) throw new Error(`FFmpeg/ffprobe를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);
   const label = path.basename(file);
   const kind = mediaKindOf(file);
   if (!kind) {
      log('warn', `건너뜀 (미디어 아님): ${label}`);
      return { status: 'skipped' };
   }
   const st = await stat(file);
   if (!st.isFile()) return { status: 'skipped' };
   log('info', `해시 계산: ${label}`);
   const hash = await hashFile(file, signal);
   const existing = deps.repo.byHash(hash);
   if (existing) {
      if (existing.path.toLowerCase() !== file.toLowerCase()) deps.repo.addAlias(existing.id, file);
      log('info', `중복: ${label} — 같은 내용의 에셋이 이미 있어 위치만 기록했습니다`);
      return { status: 'duplicate', assetId: existing.id };
   }
   const info = await probeMedia(ffprobe, file, signal);
   const id = randomUUID();
   const now = new Date().toISOString();
   deps.repo.insert({
      id,
      path: file,
      hash,
      kind,
      size_bytes: st.size,
      mtime_ms: Math.round(st.mtimeMs),
      width: info.width ?? null,
      height: info.height ?? null,
      duration_sec: info.durationSec ?? null,
      codec: info.codec ?? null,
      fps: info.fps ?? null,
      audio_codec: info.audioCodec ?? null,
      thumb_file: null,
      tags: '[]',
      rights: '',
      parent_id: null,
      imported_at: now,
      updated_at: now,
   });
   try {
      const thumb = `${id}.jpg`;
      await makeThumbnail(ffmpeg, { file, kind, durationSec: info.durationSec }, path.join(deps.thumbsDir, thumb), signal);
      deps.repo.setThumb(id, thumb);
   } catch (e) {
      if (signal.aborted) throw e;
      log('warn', `썸네일 실패: ${label} — ${(e as Error).message}`);
   }
   return { status: 'imported', assetId: id };
}
