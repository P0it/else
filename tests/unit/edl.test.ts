import { describe, expect, it } from 'vitest';
import { buildRenderArgs, buildSilenceArgs, edlDuration, EdlSchema, parseSilences, progressSeconds, validateClips } from '../../server/edit/edl';

const A = '11111111-1111-4111-8111-111111111111';

describe('EDL', () => {
   it('sums clip durations', () => {
      expect(edlDuration([{ inSec: 1, outSec: 3 }, { inSec: 0, outSec: 1.5 }])).toBeCloseTo(3.5);
   });

   it('schema rejects out <= in and clips shorter than 0.1s', () => {
      expect(EdlSchema.safeParse({ clips: [{ id: 'a', assetId: A, inSec: 2, outSec: 1 }] }).success).toBe(false);
      expect(EdlSchema.safeParse({ clips: [{ id: 'a', assetId: A, inSec: 0, outSec: 0.05 }] }).success).toBe(false);
      expect(EdlSchema.safeParse({ clips: [{ id: 'a', assetId: A, inSec: 0, outSec: 0.1 }] }).success).toBe(true);
   });

   it('validates against source kind and length', () => {
      const clip = (outSec: number, inSec = 0) => ({ id: 'a', assetId: A, inSec, outSec });
      expect(validateClips([clip(4.04)], () => ({ kind: 'video', durationSec: 4 }))).toEqual([]);
      expect(validateClips([clip(4.2)], () => ({ kind: 'video', durationSec: 4 }))[0]).toMatch(/원본 길이/);
      expect(validateClips([clip(1)], () => ({ kind: 'audio', durationSec: 4 }))[0]).toMatch(/오디오/);
      expect(validateClips([clip(2, 1)], () => ({ kind: 'image' }))[0]).toMatch(/이미지/);
      expect(validateClips([clip(1)], () => undefined)[0]).toMatch(/없는 에셋/);
   });
});

describe('render arguments', () => {
   const args = buildRenderArgs({
      clips: [
         { file: 'C:\\v\\a.mp4', kind: 'video', hasAudio: false, inSec: 1, outSec: 3 },
         { file: 'C:\\v\\b.jpg', kind: 'image', hasAudio: false, inSec: 0, outSec: 1.5 },
         { file: 'C:\\v\\c.mp4', kind: 'video', hasAudio: true, inSec: 0.5, outSec: 2.5 },
      ],
      width: 1080,
      height: 1920,
      fit: 'cover',
      out: 'out.mp4',
   });
   const graph = args[args.indexOf('-filter_complex') + 1];

   it('seeks and trims each video on input; loops images for their duration', () => {
      expect(args.join(' ')).toContain('-ss 1.000 -t 2.000 -i C:\\v\\a.mp4');
      expect(args.join(' ')).toContain('-loop 1 -framerate 30 -t 1.500 -i C:\\v\\b.jpg');
      expect(args.join(' ')).toContain('-ss 0.500 -t 2.000 -i C:\\v\\c.mp4');
   });

   it('fills silence for clips without audio and concatenates in order', () => {
      expect(graph).toContain('anullsrc=r=48000:cl=stereo,atrim=duration=2.000');
      expect(graph).toContain('[2:a:0]aresample=48000');
      expect(graph).toContain('crop=1080:1920');
      expect(graph).toMatch(/\[v0\]\[a0\]\[v1\]\[a1\]\[v2\]\[a2\]concat=n=3:v=1:a=1\[vc\]\[ac\];\[vc\]null\[v\];\[ac\]anull\[orig\];\[orig\]anull\[am\];\[am\]anull\[a\]$/);
   });

   it('never invokes a shell and writes a faststart MP4', () => {
      expect(args).toContain('+faststart');
      expect(args.at(-1)).toBe('out.mp4');
      expect(args.some((a) => /[;&|]\s*\w/.test(a) && !a.includes('['))).toBe(false);
   });

   it('parses ffmpeg -progress lines', () => {
      expect(progressSeconds('out_time_us=2500000')).toBe(2.5);
      expect(progressSeconds('out_time_ms=1000000')).toBe(1);
      expect(progressSeconds('frame=12')).toBeUndefined();
   });
});

describe('silence detection', () => {
   it('reads silencedetect metadata, closing a silence that runs to the end', () => {
      const meta = ['frame:10 pts:48000 pts_time:1', 'lavfi.silence_start=1.002', 'frame:20 pts:120000 pts_time:2.5', 'lavfi.silence_end=2.5', 'lavfi.silence_duration=1.498', 'lavfi.silence_start=3.6'].join('\n');
      expect(parseSilences(meta, 4)).toEqual([
         { startSec: 1.002, endSec: 2.5 },
         { startSec: 3.6, endSec: 4 },
      ]);
      expect(parseSilences('lavfi.silence_start=-0.01\r\nlavfi.silence_end=0.9\r\n', 4)).toEqual([{ startSec: 0, endSec: 0.9 }]);
      expect(parseSilences('', 4)).toEqual([]);
   });

   it('builds a silencedetect graph over clip sound and narration only', () => {
      const args = buildSilenceArgs({
         clips: [{ file: 'a.mp4', kind: 'video', hasAudio: true, inSec: 1, outSec: 3 }],
         voice: [
            { file: 'v.wav', role: 'voice', startSec: 0.5, inSec: 0, outSec: 1, gainDb: 0 },
            { file: 'm.wav', role: 'music', startSec: 0, inSec: 0, outSec: 2, gainDb: 0 },
         ],
         noiseDb: -35,
         minSec: 0.8,
         metaOut: 'C:\\tmp\\meta.txt',
      });
      const graph = args[args.indexOf('-filter_complex') + 1];
      expect(graph).toContain('silencedetect=n=-35dB:d=0.800');
      expect(graph).toContain('ametadata=mode=print:file=C\\\\:/tmp/meta.txt');
      expect(args.filter((a) => a === '-i')).toHaveLength(2); // clip + narration; music left out
   });
});
