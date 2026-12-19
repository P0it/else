import { z } from 'zod';
import { CaptionSchema, ffFilterPath } from './captions';

export const MIN_CLIP_SEC = 0.1;
/** Tolerance when checking a clip's out point against the probed source duration (container rounding). */
export const DURATION_SLACK_SEC = 0.05;

/** else.edl/v1 — one video track; array order is playback order. Sources are referenced, never modified. */
export const ClipSchema = z
   .object({
      id: z.string().min(1).max(64),
      assetId: z.string().uuid(),
      inSec: z.number().finite().min(0),
      outSec: z.number().finite().positive(),
   })
   .refine((c) => c.outSec - c.inSec >= MIN_CLIP_SEC - 1e-9, { message: `클립은 ${MIN_CLIP_SEC}초 이상이어야 합니다` });
/**
 * Extra audio on the output timeline: narration (`voice`: recorded or synthesized) and background `music`.
 * startSec is where it starts in the edit; inSec/outSec trim the source. gainDb is a level offset.
 */
export const AUDIO_ROLES = ['voice', 'music'] as const;
export type AudioRole = (typeof AUDIO_ROLES)[number];
export const AudioClipSchema = z
   .object({
      id: z.string().min(1).max(64),
      assetId: z.string().uuid(),
      role: z.enum(AUDIO_ROLES),
      startSec: z.number().finite().min(0),
      inSec: z.number().finite().min(0),
      outSec: z.number().finite().positive(),
      gainDb: z.number().finite().min(-30).max(12).default(0),
   })
   .refine((c) => c.outSec - c.inSec >= MIN_CLIP_SEC - 1e-9, { message: `오디오는 ${MIN_CLIP_SEC}초 이상이어야 합니다` });
/** originalGainDb: level of the clips' own sound (-60 = off). ducking: lower music while narration plays. */
export const MixSchema = z.object({ originalGainDb: z.number().finite().min(-60).max(12).default(0), ducking: z.boolean().default(true) });
export const DEFAULT_MIX = { originalGainDb: 0, ducking: true };
export const EdlSchema = z.object({
   clips: z.array(ClipSchema).min(1).max(200),
   captions: z.array(CaptionSchema).max(500).default([]),
   audio: z.array(AudioClipSchema).max(50).default([]),
   mix: MixSchema.default(DEFAULT_MIX),
});
export type AudioClip = z.infer<typeof AudioClipSchema>;
export type Mix = z.infer<typeof MixSchema>;
export type Clip = z.infer<typeof ClipSchema>;
export type Edl = z.infer<typeof EdlSchema>;

export const PRESETS = {
   '16:9-1080': { width: 1920, height: 1080, label: '16:9 · 1080p' },
   '16:9-720': { width: 1280, height: 720, label: '16:9 · 720p' },
   '9:16-1080': { width: 1080, height: 1920, label: '9:16 · 1080p' },
   '9:16-720': { width: 720, height: 1280, label: '9:16 · 720p' },
} as const;
export type PresetId = keyof typeof PRESETS;
export const PRESET_IDS = Object.keys(PRESETS) as [PresetId, ...PresetId[]];
export type Fit = 'contain' | 'cover';
export const RENDER_FPS = 30;

export const clipDuration = (c: Pick<Clip, 'inSec' | 'outSec'>) => c.outSec - c.inSec;
export const edlDuration = (clips: Pick<Clip, 'inSec' | 'outSec'>[]) => clips.reduce((s, c) => s + clipDuration(c), 0);

export type SourceInfo = { kind: 'image' | 'video' | 'audio'; durationSec?: number | null; hasAudio?: boolean };

/** Checks an EDL against what the library knows about each source. Returns human-readable problems (empty = ok). */
export function validateClips(clips: Clip[], sourceOf: (assetId: string) => SourceInfo | undefined): string[] {
   const problems: string[] = [];
   clips.forEach((c, i) => {
      const n = i + 1;
      const src = sourceOf(c.assetId);
      if (!src) return problems.push(`${n}번 클립: 라이브러리에 없는 에셋입니다`);
      if (src.kind === 'audio') return problems.push(`${n}번 클립: 오디오 파일은 영상 트랙에 넣을 수 없습니다`);
      if (src.kind === 'video') {
         if (src.durationSec == null) return problems.push(`${n}번 클립: 원본 길이를 알 수 없습니다`);
         if (c.outSec > src.durationSec + DURATION_SLACK_SEC) problems.push(`${n}번 클립: 끝 지점(${c.outSec.toFixed(2)}초)이 원본 길이(${src.durationSec.toFixed(2)}초)를 넘습니다`);
      } else if (c.inSec !== 0) {
         problems.push(`${n}번 클립: 이미지는 시작 지점이 0이어야 합니다`);
      }
   });
   return problems;
}

export const ROLE_LABELS: Record<AudioRole, string> = { voice: '내레이션', music: '배경음악' };

/** Checks narration/music tracks against the library and the edit length. Returns human-readable problems. */
export function validateAudio(audio: AudioClip[], totalSec: number, sourceOf: (assetId: string) => SourceInfo | undefined): string[] {
   const problems: string[] = [];
   const seen: Record<AudioRole, number> = { voice: 0, music: 0 };
   for (const a of audio) {
      const name = `${ROLE_LABELS[a.role]} ${++seen[a.role]}번`;
      const src = sourceOf(a.assetId);
      if (!src) problems.push(`${name}: 라이브러리에 없는 에셋입니다`);
      else if (src.kind === 'image') problems.push(`${name}: 이미지는 오디오로 쓸 수 없습니다`);
      else if (src.kind === 'video' && !src.hasAudio) problems.push(`${name}: 소리가 없는 영상입니다`);
      else if (src.durationSec == null) problems.push(`${name}: 원본 길이를 알 수 없습니다`);
      else if (a.outSec > src.durationSec + DURATION_SLACK_SEC) problems.push(`${name}: 끝 지점(${a.outSec.toFixed(2)}초)이 원본 길이(${src.durationSec.toFixed(2)}초)를 넘습니다`);
      if (a.startSec >= totalSec) problems.push(`${name}: 시작(${a.startSec.toFixed(2)}초)이 편집 길이(${totalSec.toFixed(2)}초) 뒤입니다`);
   }
   return problems;
}

export type RenderClip = { file: string; kind: 'image' | 'video'; hasAudio: boolean; inSec: number; outSec: number };
export type RenderAudio = { file: string; role: AudioRole; startSec: number; inSec: number; outSec: number; gainDb: number };

const sec = (n: number) => n.toFixed(3);
const gain = (db: number) => (db === 0 ? 'anull' : `volume=${db}dB`);
const AFMT = 'aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo';

/** Per-clip audio (48 kHz stereo, silence where a clip has none) concatenated into [ac]. Inputs are shared with video when withVideo. */
function clipAudio(clips: RenderClip[], inputIndex: (i: number) => number): string[] {
   const filters = clips.map((c, i) => {
      const dur = sec(clipDuration(c));
      return c.hasAudio
         ? `[${inputIndex(i)}:a:0]${AFMT},apad,atrim=duration=${dur},asetpts=PTS-STARTPTS[a${i}]`
         : `anullsrc=r=48000:cl=stereo,atrim=duration=${dur},asetpts=PTS-STARTPTS[a${i}]`;
   });
   return filters;
}

/**
 * Mixes [ac] (the clips' own sound, at mix.originalGainDb) with narration and music placed on the output timeline,
 * into [am] of exactly totalSec. Music is ducked under narration (sidechain compressor) when mix.ducking, and fades out
 * over the last 1.5 s. Track inputs start at firstInput.
 */
export function audioMix(tracks: RenderAudio[], mix: Mix, totalSec: number, firstInput: number): { inputs: string[]; filters: string[] } {
   const inputs: string[] = [];
   const filters: string[] = [`[ac]${gain(mix.originalGainDb)}[orig]`];
   const labels: Record<AudioRole, string[]> = { voice: [], music: [] };
   tracks.forEach((t, k) => {
      const dur = sec(clipDuration(t));
      inputs.push('-ss', sec(t.inSec), '-t', dur, '-i', t.file);
      filters.push(`[${firstInput + k}:a:0]${AFMT},atrim=duration=${dur},asetpts=PTS-STARTPTS,${gain(t.gainDb)},adelay=delays=${Math.round(t.startSec * 1000)}:all=1[t${k}]`);
      labels[t.role].push(`[t${k}]`);
   });
   const bus = (role: AudioRole) => {
      const l = labels[role];
      if (l.length === 0) return false;
      filters.push(l.length === 1 ? `${l[0]}anull[${role}]` : `${l.join('')}amix=inputs=${l.length}:duration=longest:normalize=0[${role}]`);
      return true;
   };
   const hasVoice = bus('voice');
   const hasMusic = bus('music');
   const mixIn = ['[orig]'];
   if (hasVoice && hasMusic && mix.ducking) {
      filters.push('[voice]asplit=2[voicemix][voicekey]', '[voicekey]apad[voicekeyp]', '[music][voicekeyp]sidechaincompress=threshold=0.015:ratio=20:attack=20:release=400[musicd]');
      mixIn.push('[voicemix]');
   } else if (hasVoice) {
      mixIn.push('[voice]');
   }
   if (hasMusic) {
      const fade = Math.min(1.5, totalSec);
      filters.push(`[${hasVoice && mix.ducking ? 'musicd' : 'music'}]atrim=duration=${sec(totalSec)},afade=t=out:st=${sec(totalSec - fade)}:d=${sec(fade)}[musicf]`);
      mixIn.push('[musicf]');
   }
   filters.push(mixIn.length === 1 ? '[orig]anull[am]' : `${mixIn.join('')}amix=inputs=${mixIn.length}:duration=first:normalize=0:dropout_transition=0[am]`);
   return { inputs, filters };
}

/**
 * FFmpeg arguments for a deterministic trim + concat render. Each clip is seeked/trimmed on input,
 * scaled to the preset (fit = letterbox, cover = center crop), normalized to RENDER_FPS / yuv420p / 48 kHz stereo,
 * and padded with silence when the source has no audio. Writes progress key=value lines to stdout.
 */
/** Platform loudness target (EBU R128 single pass): -14 LUFS integrated, -1.5 dBTP, LRA 11. */
export const LOUDNORM = 'loudnorm=I=-14:TP=-1.5:LRA=11';

export function buildRenderArgs(opts: {
   clips: RenderClip[];
   width: number;
   height: number;
   fit: Fit;
   out: string;
   /** Normalize the mixed audio to the platform loudness target. */
   loudness?: boolean;
   /** Burn an ASS subtitle file (output timeline) using fonts from fontsDir. */
   subtitles?: { file: string; fontsDir: string };
   /** Narration and music tracks on the output timeline, mixed with the clips' sound. */
   audio?: RenderAudio[];
   mix?: Mix;
   /** 'preview': same filter graph, faster and smaller encode (x264 ultrafast, CRF 30, AAC 128k). Default 'final'. */
   quality?: 'final' | 'preview';
}): string[] {
   const preview = opts.quality === 'preview';
   const { clips, width: W, height: H, fit } = opts;
   const inputs: string[] = [];
   const filters: string[] = [];
   const scale =
      fit === 'cover'
         ? `scale=${W}:${H}:force_original_aspect_ratio=increase,crop=${W}:${H}`
         : `scale=${W}:${H}:force_original_aspect_ratio=decrease,pad=${W}:${H}:(ow-iw)/2:(oh-ih)/2:color=black`;
   clips.forEach((c, i) => {
      const dur = sec(clipDuration(c));
      if (c.kind === 'image') inputs.push('-loop', '1', '-framerate', String(RENDER_FPS), '-t', dur, '-i', c.file);
      else inputs.push('-ss', sec(c.inSec), '-t', dur, '-i', c.file);
      filters.push(`[${i}:v:0]${scale},setsar=1,fps=${RENDER_FPS},format=yuv420p,trim=duration=${dur},setpts=PTS-STARTPTS[v${i}]`);
   });
   filters.push(...clipAudio(clips, (i) => i));
   filters.push(`${clips.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${clips.length}:v=1:a=1[vc][ac]`);
   filters.push(opts.subtitles ? `[vc]subtitles=filename=${ffFilterPath(opts.subtitles.file)}:fontsdir=${ffFilterPath(opts.subtitles.fontsDir)}[v]` : '[vc]null[v]');
   const mixed = audioMix(opts.audio ?? [], opts.mix ?? DEFAULT_MIX, edlDuration(clips), clips.length);
   inputs.push(...mixed.inputs);
   filters.push(...mixed.filters);
   filters.push(opts.loudness ? `[am]${LOUDNORM},aresample=48000[a]` : '[am]anull[a]');
   return [
      '-hide_banner',
      '-loglevel',
      'error',
      '-nostdin',
      ...inputs,
      '-filter_complex',
      filters.join(';'),
      '-map',
      '[v]',
      '-map',
      '[a]',
      '-c:v',
      'libx264',
      '-preset',
      preview ? 'ultrafast' : 'medium',
      '-crf',
      preview ? '30' : '20',
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(RENDER_FPS),
      '-c:a',
      'aac',
      '-b:a',
      preview ? '128k' : '192k',
      '-ar',
      '48000',
      '-movflags',
      '+faststart',
      '-f',
      'mp4',
      '-progress',
      'pipe:1',
      '-nostats',
      '-y',
      opts.out,
   ];
}

/** Parses an FFmpeg `-progress` line; returns rendered seconds for out_time_us/out_time_ms lines (both are microseconds). */
export function progressSeconds(line: string): number | undefined {
   const m = /^out_time_(?:us|ms)=(\d+)$/.exec(line.trim());
   return m ? Number(m[1]) / 1_000_000 : undefined;
}

/**
 * The edit's speech audio as [am]: clip sound in render order and trims (silence where a clip has none, at
 * mix.originalGainDb) plus narration; music is left out. Shared by speech recognition and silence detection.
 */
function speechAudio(opts: { clips: RenderClip[]; voice?: RenderAudio[]; mix?: Mix }): { inputs: string[]; filters: string[] } {
   const inputs: string[] = [];
   const index: number[] = [];
   opts.clips.forEach((c) => {
      if (!c.hasAudio) return index.push(-1);
      index.push(inputs.filter((a) => a === '-i').length);
      inputs.push('-ss', sec(c.inSec), '-t', sec(clipDuration(c)), '-i', c.file);
   });
   const filters = clipAudio(opts.clips, (i) => index[i]);
   filters.push(`${opts.clips.map((_, i) => `[a${i}]`).join('')}concat=n=${opts.clips.length}:v=0:a=1[ac]`);
   const voice = (opts.voice ?? []).filter((t) => t.role === 'voice');
   const mixed = audioMix(voice, { ...(opts.mix ?? DEFAULT_MIX), ducking: false }, edlDuration(opts.clips), inputs.filter((a) => a === '-i').length);
   inputs.push(...mixed.inputs);
   filters.push(...mixed.filters);
   return { inputs, filters };
}

/** FFmpeg arguments that run the edit's speech audio through FFmpeg's whisper filter (whisper.cpp), writing SRT on the output timeline. */
export function buildTranscribeArgs(opts: { clips: RenderClip[]; voice?: RenderAudio[]; mix?: Mix; model: string; language: string; srtOut: string }): string[] {
   const { inputs, filters } = speechAudio(opts);
   filters.push(
      `[am]aresample=16000,aformat=sample_fmts=s16:channel_layouts=mono,whisper=model=${ffFilterPath(opts.model)}:language=${opts.language}:queue=10:destination=${ffFilterPath(opts.srtOut)}:format=srt[out]`
   );
   return ['-hide_banner', '-loglevel', 'error', '-nostdin', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-f', 'null', '-progress', 'pipe:1', '-nostats', '-'];
}

/**
 * FFmpeg arguments that find quiet stretches of the edit's speech audio (silencedetect: below noiseDb for at least
 * minSec) and write them as frame metadata to metaOut (parsed by parseSilences).
 */
export function buildSilenceArgs(opts: { clips: RenderClip[]; voice?: RenderAudio[]; mix?: Mix; noiseDb: number; minSec: number; metaOut: string }): string[] {
   const { inputs, filters } = speechAudio(opts);
   filters.push(`[am]silencedetect=n=${opts.noiseDb}dB:d=${sec(opts.minSec)},ametadata=mode=print:file=${ffFilterPath(opts.metaOut)}[out]`);
   return ['-hide_banner', '-loglevel', 'error', '-nostdin', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-f', 'null', '-progress', 'pipe:1', '-nostats', '-'];
}

/** Reads silencedetect metadata (lavfi.silence_start / lavfi.silence_end lines). A silence still open at the end closes at totalSec. */
export function parseSilences(meta: string, totalSec: number): { startSec: number; endSec: number }[] {
   const out: { startSec: number; endSec: number }[] = [];
   let open: number | null = null;
   for (const line of meta.split(/\r?\n/)) {
      const m = /^lavfi\.silence_(start|end)=(-?[\d.]+)/.exec(line.trim());
      if (!m) continue;
      const t = Math.min(Math.max(0, Number(m[2])), totalSec);
      if (m[1] === 'start') open = t;
      else if (open !== null) {
         if (t > open) out.push({ startSec: open, endSec: t });
         open = null;
      }
   }
   if (open !== null && totalSec > open) out.push({ startSec: open, endSec: totalSec });
   return out;
}
