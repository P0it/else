import { existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import type { JobHandler } from '../queue';
import type { AssetRepo } from '../../assets/repo';
import type { CreativeRepo } from '../../creative/repo';
import { probeMedia } from '../../assets/media-info';
import { FFMPEG_INSTALL_HINT, locateTool } from '../../tools';
import { slug, stamp } from '../../names';
import { synthesize, type TtsEngine, type TtsVoice } from '../../voice/tts';
import { importFile } from './import-assets';

type Deps = {
   assets: AssetRepo;
   creative: CreativeRepo;
   engine: TtsEngine | null;
   voices: (signal: AbortSignal) => Promise<TtsVoice[]>;
   generatedDir: string;
   tempDir: string;
   thumbsDir: string;
   env: NodeJS.ProcessEnv;
};
export type VoiceInput = { projectId: string; text: string; voiceId: string; rate: number };

/**
 * voice.tts — narration from text with the operating system's own voices (free, local). The WAV goes to
 * workspace/generated/voice, is imported into the library with a rights note saying how it was made, and is linked to
 * the project as narration. Adding it to the edit is the owner's choice.
 */
export function voiceTtsHandler(deps: Deps): JobHandler {
   return async ({ input, signal, log, progress }) => {
      const { projectId, text, voiceId, rate } = input as VoiceInput;
      if (!deps.engine) throw new Error('이 운영체제에는 쓸 수 있는 로컬 음성 합성이 없습니다');
      if (!deps.creative.getProject(projectId)) throw new Error('프로젝트를 찾을 수 없습니다');
      const voices = await deps.voices(signal);
      const voice = voices.find((v) => v.id === voiceId);
      if (!voice) throw new Error(`설치된 음성에 없습니다: ${voiceId}`);
      const ffmpeg = locateTool('ffmpeg', deps.env);
      const ffprobe = locateTool('ffprobe', deps.env);
      if (!ffmpeg || !ffprobe) throw new Error(`FFmpeg/ffprobe를 찾을 수 없습니다. 설치: ${FFMPEG_INSTALL_HINT}`);

      const dir = path.join(deps.generatedDir, 'voice');
      mkdirSync(dir, { recursive: true });
      const out = path.join(dir, `${slug(text.slice(0, 24)) || 'narration'}-${stamp()}.wav`);
      if (existsSync(out)) throw new Error('같은 이름의 음성 파일이 이미 있습니다. 잠시 후 다시 시도하세요');
      log('info', `${deps.engine.label} · ${voice.id} (${voice.language}) · 속도 ${rate} · ${text.length}자 · 로컬에서 합성`);
      progress(0);
      try {
         await synthesize({ engine: deps.engine, text, voiceId, rate, out, tempDir: deps.tempDir, ffmpeg, signal, env: deps.env });
         progress(0.7);
         const info = await probeMedia(ffprobe, out, signal);
         if (!info.durationSec || info.durationSec < 0.1) throw new Error('합성된 음성이 비어 있습니다');
         const r = await importFile({ repo: deps.assets, thumbsDir: deps.thumbsDir, env: deps.env }, out, signal, log);
         if (r.status === 'skipped') throw new Error('합성된 파일을 라이브러리에 넣지 못했습니다');
         const day = new Date().toISOString().slice(0, 10);
         if (r.status === 'imported') {
            deps.assets.update(r.assetId, {
               tags: ['내레이션', '음성 합성'],
               rights: `로컬 음성 합성 (${deps.engine.label}: ${voice.id}), else.에서 ${day} 생성. 외부 전송·비용 없음.`,
            });
         }
         deps.creative.linkAsset(projectId, r.assetId, 'narration');
         progress(1);
         log('info', `만듦: ${path.basename(out)} · ${info.durationSec.toFixed(2)}초`);
         return { assetId: r.assetId, durationSec: info.durationSec, voiceId, file: out };
      } catch (e) {
         rmSync(out, { force: true });
         throw e;
      }
   };
}
