import { describe, expect, it } from 'vitest';
import { ffFilterPath, parseSrt, toAss, toSrt, validateCaptions } from '../../server/edit/captions';
import { buildRenderArgs, buildTranscribeArgs } from '../../server/edit/edl';

const caps = [
   { id: 'b', startSec: 3.2, endSec: 5.8, text: '둘째 줄\n다음 줄' },
   { id: 'a', startSec: 0.5, endSec: 3, text: '첫 {자막}' },
];

describe('captions', () => {
   it('writes SRT in time order and parses it back', () => {
      const srt = toSrt(caps);
      expect(srt.startsWith('1\n00:00:00,500 --> 00:00:03,000\n첫 {자막}\n')).toBe(true);
      expect(parseSrt(srt)).toEqual([
         { startSec: 0.5, endSec: 3, text: '첫 {자막}' },
         { startSec: 3.2, endSec: 5.8, text: '둘째 줄\n다음 줄' },
      ]);
   });

   it('parses whisper-style SRT with CRLF and a BOM, dropping empty cues', () => {
      const srt = '\uFEFF0\r\n00:00:00,000 --> 00:00:03,040\r\nRain falls.\r\n\r\n1\r\n00:00:03,040 --> 00:00:04,000\r\n\r\n';
      expect(parseSrt(srt)).toEqual([{ startSec: 0, endSec: 3.04, text: 'Rain falls.' }]);
   });

   it('sizes ASS to the frame, keeps 9:16 captions above the platform UI, and strips override braces', () => {
      const wide = toAss(caps, 1920, 1080);
      expect(wide).toContain('PlayResX: 1920');
      expect(wide).toContain('Style: Default,Pretendard,59,');
      expect(wide).toContain('Dialogue: 0,0:00:00.50,0:00:03.00,Default,첫 자막');
      expect(wide).toContain('둘째 줄\\N다음 줄');
      const tall = toAss(caps, 1080, 1920);
      expect(tall).toMatch(/,2,65,65,384$/m); // bottom-center, MarginV = 20% of 1920
   });

   it('rejects captions past the edit length', () => {
      expect(validateCaptions(caps, 6)).toEqual([]);
      expect(validateCaptions(caps, 5)[0]).toMatch(/편집 길이/);
   });

   it('escapes Windows paths for filter options', () => {
      expect(ffFilterPath("C:\\a b\\it's.ass")).toBe("C\\\\:/a b/it\\\\\\'s.ass");
   });

   it('adds subtitles and loudnorm after the concat only when asked', () => {
      const clips = [{ file: 'a.mp4', kind: 'video' as const, hasAudio: true, inSec: 0, outSec: 2 }];
      const g = (o: object) => {
         const a = buildRenderArgs({ clips, width: 1280, height: 720, fit: 'contain', out: 'o.mp4', ...o });
         return a[a.indexOf('-filter_complex') + 1];
      };
      expect(g({})).toContain('[vc]null[v];[ac]anull[a]');
      const full = g({ loudness: true, subtitles: { file: 'C:\\r\\x.ass', fontsDir: 'C:\\f' } });
      expect(full).toContain('[vc]subtitles=filename=C\\\\:/r/x.ass:fontsdir=C\\\\:/f[v]');
      expect(full).toContain('[ac]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]');
   });

   it('transcription mixes only clips with audio and fills silence for the rest', () => {
      const args = buildTranscribeArgs({
         clips: [
            { file: 'still.jpg', kind: 'image', hasAudio: false, inSec: 0, outSec: 1 },
            { file: 'talk.mp4', kind: 'video', hasAudio: true, inSec: 2, outSec: 4 },
         ],
         model: 'C:\\m\\ggml-small.bin',
         language: 'ko',
         srtOut: 'C:\\t\\o.srt',
      });
      expect(args.filter((a) => a === '-i')).toHaveLength(1);
      const graph = args[args.indexOf('-filter_complex') + 1];
      expect(graph).toContain('anullsrc=r=16000:cl=mono');
      expect(graph).toContain('[0:a:0]aresample=16000');
      expect(graph).toContain('[a0][a1]concat=n=2:v=0:a=1[mix]');
      expect(graph).toContain('whisper=model=C\\\\:/m/ggml-small.bin:language=ko');
   });
});
