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
export const EdlSchema = z.object({ clips: z.array(ClipSchema).min(1).max(200), captions: z.array(CaptionSchema).max(500).default([]) });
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

export type SourceInfo = { kind: 'image' | 'video' | 'audio'; durationSec?: number | null };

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

export type RenderClip = { file: string; kind: 'image' | 'video'; hasAudio: boolean; inSec: number; outSec: number };

const sec = (n: number) => n.toFixed(3);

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
}): string[] {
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
      filters.push(
         c.hasAudio
            ? `[${i}:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=duration=${dur},asetpts=PTS-STARTPTS[a${i}]`
            : `anullsrc=r=48000:cl=stereo,atrim=duration=${dur},asetpts=PTS-STARTPTS[a${i}]`
      );
   });
   filters.push(`${clips.map((_, i) => `[v${i}][a${i}]`).join('')}concat=n=${clips.length}:v=1:a=1[vc][ac]`);
   filters.push(opts.subtitles ? `[vc]subtitles=filename=${ffFilterPath(opts.subtitles.file)}:fontsdir=${ffFilterPath(opts.subtitles.fontsDir)}[v]` : '[vc]null[v]');
   filters.push(opts.loudness ? `[ac]${LOUDNORM},aresample=48000[a]` : '[ac]anull[a]');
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
      'medium',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      '-r',
      String(RENDER_FPS),
      '-c:a',
      'aac',
      '-b:a',
      '192k',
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
 * FFmpeg arguments that mix the edit's audio (same trims and order as the render, silence where a clip has none)
 * and run it through FFmpeg's whisper filter (whisper.cpp), writing SRT on the output timeline.
 */
export function buildTranscribeArgs(opts: { clips: RenderClip[]; model: string; language: string; srtOut: string }): string[] {
   const inputs: string[] = [];
   const filters: string[] = [];
   let n = 0;
   opts.clips.forEach((c, i) => {
      const dur = sec(clipDuration(c));
      if (c.hasAudio) {
         inputs.push('-ss', sec(c.inSec), '-t', dur, '-i', c.file);
         filters.push(`[${n++}:a:0]aresample=16000,aformat=sample_fmts=s16:channel_layouts=mono,apad,atrim=duration=${dur},asetpts=PTS-STARTPTS[a${i}]`);
      } else {
         filters.push(`anullsrc=r=16000:cl=mono,aformat=sample_fmts=s16,atrim=duration=${dur},asetpts=PTS-STARTPTS[a${i}]`);
      }
   });
   filters.push(`${opts.clips.map((_, i) => `[a${i}]`).join('')}concat=n=${opts.clips.length}:v=0:a=1[mix]`);
   filters.push(`[mix]whisper=model=${ffFilterPath(opts.model)}:language=${opts.language}:queue=10:destination=${ffFilterPath(opts.srtOut)}:format=srt[out]`);
   return ['-hide_banner', '-loglevel', 'error', '-nostdin', ...inputs, '-filter_complex', filters.join(';'), '-map', '[out]', '-f', 'null', '-progress', 'pipe:1', '-nostats', '-'];
}
