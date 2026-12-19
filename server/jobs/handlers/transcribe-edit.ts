import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { JobHandler } from '../queue';
import { runProcess } from '../process';
import type { AssetRepo } from '../../assets/repo';
import type { EditRepo } from '../../edit/repo';
import { resolveInsideRoots } from '../../paths';
import { FFMPEG_INSTALL_HINT, locateTool } from '../../tools';
import { buildTranscribeArgs, edlDuration, progressSeconds, type RenderAudio, type RenderClip } from '../../edit/edl';
import { parseSrt } from '../../edit/captions';

type Deps = { edits: EditRepo; assets: AssetRepo; tempDir: string; model: () => string | undefined; roots: () => string[]; env: NodeJS.ProcessEnv };
export type TranscribeInput = { projectId: string; editVersionId: string; language: 'ko' | 'en' | 'auto' };

/**
 * edit.transcribe — local speech recognition (FFmpeg whisper filter + whisper.cpp model) over the edit's mixed audio.
 * Audio never leaves the machine. The result is a caption proposal in the job output; nothing is saved until the
 * owner applies it in the edit screen and saves a new version.
 */
export function transcribeEditHandler(deps: Deps): JobHandler {
   return async ({ input, signal, log, progress }) => {
      const { projectId, editVersionId, language } = input as TranscribeInput;
      const version = deps.edits.getVersion(editVersionId);
      if (!version || version.projectId !== projectId) throw new Error('편집 버전을 찾을 수 없습니다');
      const model = deps.model();
      if (!model) throw new Error('음성 인식 모델이 없습니다. 작업 폴더 models/ 에 ggml-small.bin 을 두거나 ELSE_WHISPER_MODEL 을 지정하세요');
      const ffmpeg = locateTool('ffmpeg', deps.env);
      if (!ffmpeg) throw new Error(`FFmpeg를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);

      const clips: RenderClip[] = [];
      for (const [i, c] of version.clips.entries()) {
         const row = deps.assets.get(c.assetId);
         if (!row) throw new Error(`${i + 1}번 클립: 라이브러리에 없는 에셋입니다`);
         let file: string;
         try {
            file = await resolveInsideRoots(row.path, deps.roots());
         } catch (e) {
            throw new Error(`${i + 1}번 클립 원본을 읽을 수 없습니다 (${path.basename(row.path)}): ${(e as Error).message}`);
         }
         clips.push({ file, kind: row.kind as 'image' | 'video', hasAudio: row.kind === 'video' && !!row.audio_codec, inSec: c.inSec, outSec: c.outSec });
      }
      const voice: RenderAudio[] = [];
      for (const a of version.audio.filter((x) => x.role === 'voice')) {
         const row = deps.assets.get(a.assetId);
         if (!row) throw new Error('내레이션: 라이브러리에 없는 에셋입니다');
         voice.push({ file: await resolveInsideRoots(row.path, deps.roots()), role: 'voice', startSec: a.startSec, inSec: a.inSec, outSec: a.outSec, gainDb: a.gainDb });
      }
      const originalAudible = clips.some((c) => c.hasAudio) && version.mix.originalGainDb > -60;
      if (!originalAudible && voice.length === 0) throw new Error('소리가 있는 클립이나 내레이션이 없어 인식할 음성이 없습니다');

      const total = edlDuration(version.clips);
      const srt = path.join(deps.tempDir, `${randomUUID()}.srt`);
      log('info', `${version.label} · ${total.toFixed(2)}초 · 언어 ${language} · 모델 ${path.basename(model)} (로컬)`);
      progress(0);
      try {
         await runProcess(ffmpeg, buildTranscribeArgs({ clips, voice, mix: version.mix, model, language, srtOut: srt }), {
            signal,
            timeoutMs: Math.max(10 * 60_000, total * 120_000),
            onStdoutLine: (line) => {
               const s = progressSeconds(line);
               if (s !== undefined && total > 0) progress(Math.min(0.99, s / total));
            },
         });
         const cues = existsSync(srt) ? parseSrt(readFileSync(srt, 'utf8')) : [];
         const captions = cues
            .map((c, i) => ({ id: `t${i + 1}`, startSec: Math.round(c.startSec * 100) / 100, endSec: Math.round(Math.min(c.endSec, total) * 100) / 100, text: c.text }))
            .filter((c) => c.endSec - c.startSec >= 0.2);
         progress(1);
         log('info', `자막 제안 ${captions.length}개`);
         return { editVersionId: version.id, language, model: path.basename(model), captions };
      } finally {
         rmSync(srt, { force: true });
      }
   };
}
