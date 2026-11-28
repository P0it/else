import { createHash } from 'node:crypto';
import { createReadStream } from 'node:fs';
import { runProcess } from '../jobs/process';

/** Streaming SHA-256 (abortable). Never loads whole files into memory. */
export function hashFile(file: string, signal: AbortSignal): Promise<string> {
   return new Promise((resolve, reject) => {
      const h = createHash('sha256');
      const s = createReadStream(file, { highWaterMark: 1024 * 1024 });
      const onAbort = () => s.destroy(new DOMException('aborted', 'AbortError'));
      signal.addEventListener('abort', onAbort, { once: true });
      s.on('data', (d) => h.update(d));
      s.on('error', (e) => {
         signal.removeEventListener('abort', onAbort);
         reject(e);
      });
      s.on('end', () => {
         signal.removeEventListener('abort', onAbort);
         resolve(h.digest('hex'));
      });
   });
}

export type MediaInfo = {
   width?: number;
   height?: number;
   durationSec?: number;
   codec?: string;
   fps?: number;
   audioCodec?: string;
};

type ProbeStream = { codec_type?: string; codec_name?: string; width?: number; height?: number; avg_frame_rate?: string; duration?: string };

/** ffprobe JSON → the fields the library shows. Throws if ffprobe cannot read the file. */
export async function probeMedia(ffprobe: string, file: string, signal: AbortSignal): Promise<MediaInfo> {
   const r = await runProcess(ffprobe, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file], { signal, timeoutMs: 30000 });
   const data = JSON.parse(r.stdout) as { streams?: ProbeStream[]; format?: { duration?: string } };
   const video = data.streams?.find((s) => s.codec_type === 'video');
   const audio = data.streams?.find((s) => s.codec_type === 'audio');
   const rate = video?.avg_frame_rate?.split('/').map(Number);
   const fps = rate && rate[1] ? rate[0] / rate[1] : undefined;
   const duration = Number(data.format?.duration ?? video?.duration ?? NaN);
   return {
      width: video?.width,
      height: video?.height,
      codec: video?.codec_name ?? audio?.codec_name,
      audioCodec: audio?.codec_name,
      fps: fps && Number.isFinite(fps) && fps > 0 && fps < 1000 ? Math.round(fps * 100) / 100 : undefined,
      durationSec: Number.isFinite(duration) && duration > 0 ? duration : undefined,
   };
}

/** Derived thumbnail (JPEG, 480px wide) in the workspace. Audio gets a waveform image. */
export async function makeThumbnail(
   ffmpeg: string,
   input: { file: string; kind: 'image' | 'video' | 'audio'; durationSec?: number },
   out: string,
   signal: AbortSignal
) {
   const common = ['-hide_banner', '-loglevel', 'error', '-y'];
   let args: string[];
   if (input.kind === 'video') {
      const at = input.durationSec ? Math.min(1, input.durationSec * 0.1) : 0;
      args = [...common, '-ss', at.toFixed(2), '-i', input.file, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', out];
   } else if (input.kind === 'image') {
      args = [...common, '-i', input.file, '-frames:v', '1', '-vf', 'scale=480:-2', '-q:v', '4', out];
   } else {
      args = [...common, '-i', input.file, '-filter_complex', 'showwavespic=s=480x270:colors=0x94949A', '-frames:v', '1', out];
   }
   await runProcess(ffmpeg, args, { signal, timeoutMs: 60000 });
}
