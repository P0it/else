import { existsSync, readFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { JobHandler } from '../queue';
import { runProcess } from '../process';
import type { AssetRepo } from '../../assets/repo';
import type { EditRepo } from '../../edit/repo';
import { FFMPEG_INSTALL_HINT, locateTool } from '../../tools';
import { buildSilenceArgs, parseSilences, progressSeconds } from '../../edit/edl';
import { prepareEdl } from '../../edit/prepare';

type Deps = { edits: EditRepo; assets: AssetRepo; tempDir: string; roots: () => string[]; env: NodeJS.ProcessEnv };
export type SilenceInput = { projectId: string; editVersionId: string; noiseDb: number; minSec: number };
export type SilenceOutput = { editVersionId: string; noiseDb: number; minSec: number; totalSec: number; silences: { startSec: number; endSec: number }[] };

/**
 * edit.silence — finds quiet stretches in a saved edit version's speech audio (clip sound + narration, music left out)
 * with FFmpeg silencedetect. Deterministic and local; no model. The result is a cut proposal in the job output; the edit
 * changes only when the owner applies chosen cuts and saves a new version.
 */
export function silenceEditHandler(deps: Deps): JobHandler {
   return async ({ input, signal, log, progress }) => {
      const { projectId, editVersionId, noiseDb, minSec } = input as SilenceInput;
      const version = deps.edits.getVersion(editVersionId);
      if (!version || version.projectId !== projectId) throw new Error('편집 버전을 찾을 수 없습니다');
      const ffmpeg = locateTool('ffmpeg', deps.env);
      if (!ffmpeg) throw new Error(`FFmpeg를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);
      const { clips, audio, total } = await prepareEdl(version, deps.assets, deps.roots(), { checkCaptions: false });
      const voice = audio.filter((a) => a.role === 'voice');
      if (!(clips.some((c) => c.hasAudio) && version.mix.originalGainDb > -60) && voice.length === 0) throw new Error('소리가 있는 클립이나 내레이션이 없어 정적을 찾을 수 없습니다');

      const meta = path.join(deps.tempDir, `${randomUUID()}.txt`);
      log('info', `${version.label} · ${total.toFixed(2)}초 · ${noiseDb}dB 아래로 ${minSec}초 이상`);
      progress(0);
      try {
         await runProcess(ffmpeg, buildSilenceArgs({ clips, voice, mix: version.mix, noiseDb, minSec, metaOut: meta }), {
            signal,
            timeoutMs: Math.max(5 * 60_000, total * 10_000),
            onStdoutLine: (line) => {
               const s = progressSeconds(line);
               if (s !== undefined && total > 0) progress(Math.min(0.99, s / total));
            },
         });
         const r2 = (n: number) => Math.round(n * 100) / 100;
         const silences = (existsSync(meta) ? parseSilences(readFileSync(meta, 'utf8'), total) : []).map((x) => ({ startSec: r2(x.startSec), endSec: r2(x.endSec) }));
         progress(1);
         log('info', `정적 ${silences.length}곳, 합계 ${silences.reduce((s, x) => s + x.endSec - x.startSec, 0).toFixed(2)}초`);
         const out: SilenceOutput = { editVersionId: version.id, noiseDb, minSec, totalSec: r2(total), silences };
         return out;
      } finally {
         rmSync(meta, { force: true });
      }
   };
}
