import { randomUUID } from 'node:crypto';
import { existsSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { JobHandler } from '../queue';
import { runProcess } from '../process';
import type { AssetRepo } from '../../assets/repo';
import type { EditRepo } from '../../edit/repo';
import { probeMedia } from '../../assets/media-info';
import { resolveInsideRoots } from '../../paths';
import { FFMPEG_INSTALL_HINT, locateTool } from '../../tools';
import { toAss, validateCaptions } from '../../edit/captions';
import { ROLE_LABELS, validateAudio, type RenderAudio } from '../../edit/edl';
import { buildRenderArgs, edlDuration, PRESETS, progressSeconds, validateClips, type Fit, type PresetId, type RenderClip } from '../../edit/edl';

type Deps = { edits: EditRepo; assets: AssetRepo; rendersDir: string; fontsDir: string; roots: () => string[]; env: NodeJS.ProcessEnv };
export type RenderInput = { projectId: string; editVersionId: string; preset: PresetId; fit: Fit; burnCaptions?: boolean; loudness?: 'off' | 'platform' };

/** Allowed difference between the EDL length and the probed output length (frame rounding at 30 fps per clip). */
const durationTolerance = (clipCount: number) => 0.1 + clipCount / 30;

/**
 * edit.render — renders one edit version to a new MP4 in workspace/renders. Each run writes a new file
 * (never overwrites an earlier render), writes to a .partial file first, validates the result with ffprobe,
 * and only then records it. Sources are re-validated inside approved roots and only read.
 */
export function renderEditHandler(deps: Deps): JobHandler {
   return async ({ jobId, input, signal, log, progress }) => {
      const { projectId, editVersionId, preset, fit, burnCaptions = false, loudness = 'off' } = input as RenderInput;
      const version = deps.edits.getVersion(editVersionId);
      if (!version || version.projectId !== projectId) throw new Error('편집 버전을 찾을 수 없습니다');
      const spec = PRESETS[preset];
      if (!spec) throw new Error(`알 수 없는 프리셋: ${preset}`);
      const ffmpeg = locateTool('ffmpeg', deps.env);
      const ffprobe = locateTool('ffprobe', deps.env);
      if (!ffmpeg || !ffprobe) throw new Error(`FFmpeg/ffprobe를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);

      const rows = new Map([...version.clips, ...version.audio].map((c) => [c.assetId, deps.assets.get(c.assetId)]));
      const problems = validateClips(version.clips, (id) => {
         const r = rows.get(id);
         return r && { kind: r.kind, durationSec: r.duration_sec };
      });
      if (problems.length) throw new Error(problems.join(' / '));
      const audioProblems = validateAudio(version.audio, edlDuration(version.clips), (id) => {
         const r = rows.get(id);
         return r && { kind: r.kind, durationSec: r.duration_sec, hasAudio: r.kind === 'audio' || !!r.audio_codec };
      });
      if (audioProblems.length) throw new Error(audioProblems.join(' / '));
      const audio: RenderAudio[] = [];
      for (const a of version.audio) {
         const row = rows.get(a.assetId)!;
         try {
            audio.push({ file: await resolveInsideRoots(row.path, deps.roots()), role: a.role, startSec: a.startSec, inSec: a.inSec, outSec: a.outSec, gainDb: a.gainDb });
         } catch (e) {
            throw new Error(`${ROLE_LABELS[a.role]} 원본을 읽을 수 없습니다 (${path.basename(row.path)}): ${(e as Error).message}`);
         }
      }

      const clips: RenderClip[] = [];
      for (const [i, c] of version.clips.entries()) {
         const row = rows.get(c.assetId)!;
         let file: string;
         try {
            file = await resolveInsideRoots(row.path, deps.roots());
         } catch (e) {
            throw new Error(`${i + 1}번 클립 원본을 읽을 수 없습니다 (${path.basename(row.path)}): ${(e as Error).message}`);
         }
         clips.push({ file, kind: row.kind as 'image' | 'video', hasAudio: row.kind === 'video' && !!row.audio_codec, inSec: c.inSec, outSec: c.outSec });
      }

      const total = edlDuration(version.clips);
      const burn = burnCaptions && version.captions.length > 0;
      if (burnCaptions && !burn) throw new Error('이 편집 버전에는 자막이 없습니다. 자막을 넣고 저장한 뒤 다시 렌더하세요');
      const captionProblems = burn ? validateCaptions(version.captions, total) : [];
      if (captionProblems.length) throw new Error(captionProblems.join(' / '));
      if (burn && !existsSync(deps.fontsDir)) throw new Error(`자막 글꼴 폴더가 없습니다: ${deps.fontsDir}`);
      const id = randomUUID();
      const partial = path.join(deps.rendersDir, `${id}.partial.mp4`);
      const final = path.join(deps.rendersDir, `${id}.mp4`);
      const assFile = path.join(deps.rendersDir, `${id}.ass`);
      if (burn) writeFileSync(assFile, toAss(version.captions, spec.width, spec.height), 'utf8');
      log(
         'info',
         `${version.label} · ${spec.label} · ${fit === 'cover' ? '채우기' : '맞추기'} · 클립 ${clips.length}개 · ${total.toFixed(2)}초` +
            (burn ? ` · 자막 ${version.captions.length}개 입힘` : '') +
            (loudness === 'platform' ? ' · 음량 -14 LUFS' : '') +
            (audio.length ? ` · ${audio.map((a) => ROLE_LABELS[a.role]).join(', ')}` : '') +
            (version.mix.originalGainDb !== 0 ? ` · 원본 소리 ${version.mix.originalGainDb <= -60 ? '끔' : `${version.mix.originalGainDb}dB`}` : '')
      );
      progress(0);
      try {
         await runProcess(ffmpeg, buildRenderArgs({
               clips,
               width: spec.width,
               height: spec.height,
               fit,
               out: partial,
               loudness: loudness === 'platform',
               subtitles: burn ? { file: assFile, fontsDir: deps.fontsDir } : undefined,
               audio,
               mix: version.mix,
            }), {
            signal,
            timeoutMs: Math.max(10 * 60_000, total * 60_000),
            onStdoutLine: (line) => {
               const s = progressSeconds(line);
               if (s !== undefined && total > 0) progress(Math.min(0.99, s / total));
            },
         });

         const info = await probeMedia(ffprobe, partial, signal);
         const checks = [
            info.width === spec.width && info.height === spec.height ? null : `해상도 ${info.width}x${info.height} (기대값 ${spec.width}x${spec.height})`,
            info.audioCodec ? null : '오디오 스트림 없음',
            info.durationSec !== undefined && Math.abs(info.durationSec - total) <= durationTolerance(clips.length)
               ? null
               : `길이 ${info.durationSec?.toFixed(2) ?? '알 수 없음'}초 (기대값 ${total.toFixed(2)}초)`,
         ].filter(Boolean);
         if (checks.length) throw new Error(`렌더 결과 검증 실패: ${checks.join(', ')}`);

         renameSync(partial, final);
         const sizeBytes = statSync(final).size;
         deps.edits.insertRender({
            id,
            project_id: projectId,
            edit_version_id: version.id,
            job_id: jobId,
            preset,
            fit,
            file: path.basename(final),
            width: info.width!,
            height: info.height!,
            duration_sec: info.durationSec!,
            size_bytes: sizeBytes,
            captions_burned: burn ? 1 : 0,
            loudness,
         });
         progress(1);
         log('info', `검증 통과: ${info.width}x${info.height}, ${info.durationSec!.toFixed(2)}초, 오디오 ${info.audioCodec}`);
         return { renderId: id, file: final, durationSec: info.durationSec, sizeBytes };
      } finally {
         // A failed or canceled run leaves nothing half-written behind; earlier renders are separate files and stay.
         if (existsSync(partial)) rmSync(partial, { force: true });
         rmSync(assFile, { force: true });
      }
   };
}
