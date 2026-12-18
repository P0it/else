import { describe, expect, it } from 'vitest';
import { ffFilterPath, parseSrt, toAss, toSrt, validateCaptions } from '../../server/edit/captions';
import { audioMix, buildRenderArgs, buildTranscribeArgs, validateAudio } from '../../server/edit/edl';
import { parseSayVoices } from '../../server/voice/tts';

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
      expect(g({})).toContain('[vc]null[v];[ac]anull[orig];[orig]anull[am];[am]anull[a]');
      const full = g({ loudness: true, subtitles: { file: 'C:\\r\\x.ass', fontsDir: 'C:\\f' } });
      expect(full).toContain('[vc]subtitles=filename=C\\\\:/r/x.ass:fontsdir=C\\\\:/f[v]');
      expect(full).toContain('[am]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[a]');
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
      expect(graph).toContain('anullsrc=r=48000:cl=stereo');
      expect(graph).toContain('[0:a:0]aresample=48000');
      expect(graph).toContain('[a0][a1]concat=n=2:v=0:a=1[ac]');
      expect(graph).toContain('[am]aresample=16000,aformat=sample_fmts=s16:channel_layouts=mono,whisper=model=C\\\\:/m/ggml-small.bin:language=ko');
   });

   it('mixes narration and music on the timeline with ducking and an end fade', () => {
      const voice = { file: 'v.wav', role: 'voice' as const, startSec: 1.5, inSec: 0, outSec: 2, gainDb: 0 };
      const music = { file: 'm.mp3', role: 'music' as const, startSec: 0, inSec: 10, outSec: 40, gainDb: -6 };
      const { inputs, filters } = audioMix([voice, music], { originalGainDb: -60, ducking: true }, 8, 3);
      expect(inputs).toEqual(['-ss', '0.000', '-t', '2.000', '-i', 'v.wav', '-ss', '10.000', '-t', '30.000', '-i', 'm.mp3']);
      const g = filters.join(';');
      expect(g).toContain('[ac]volume=-60dB[orig]');
      expect(g).toContain('[3:a:0]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,atrim=duration=2.000,asetpts=PTS-STARTPTS,anull,adelay=delays=1500:all=1[t0]');
      expect(g).toContain('[4:a:0]');
      expect(g).toContain('volume=-6dB,adelay=delays=0:all=1[t1]');
      expect(g).toContain('[music][voicekeyp]sidechaincompress');
      expect(g).toContain('[musicd]atrim=duration=8.000,afade=t=out:st=6.500:d=1.500[musicf]');
      expect(g).toContain('[orig][voicemix][musicf]amix=inputs=3:duration=first:normalize=0');
      const flat = audioMix([voice, music], { originalGainDb: 0, ducking: false }, 8, 3).filters.join(';');
      expect(flat).not.toContain('sidechaincompress');
      expect(flat).toContain('[orig][voice][musicf]amix=inputs=3');
   });

   it('validates audio tracks by role with their own numbering', () => {
      const src = { a: { kind: 'audio' as const, durationSec: 5 }, img: { kind: 'image' as const }, mute: { kind: 'video' as const, durationSec: 5, hasAudio: false } };
      const t = (assetId: string, role: 'voice' | 'music', over = {}) => ({ id: assetId, assetId, role, startSec: 0, inSec: 0, outSec: 2, gainDb: 0, ...over });
      const problems = validateAudio([t('a', 'voice'), t('img', 'music'), t('mute', 'music'), t('a', 'voice', { startSec: 9 })], 6, (id) => src[id as keyof typeof src]);
      expect(problems).toEqual(['배경음악 1번: 이미지는 오디오로 쓸 수 없습니다', '배경음악 2번: 소리가 없는 영상입니다', '내레이션 2번: 시작(9.00초)이 편집 길이(6.00초) 뒤입니다']);
   });

   it('reads macOS say voice lists', () => {
      const out = 'Yuna                ko_KR    # 안녕하세요. 제 이름은 유나입니다.\nEddy (Korean (South Korea)) ko_KR    # 안녕하세요.\nAlex                en_US    # Hello';
      expect(parseSayVoices(out)).toEqual([
         { id: 'Yuna', language: 'ko-KR' },
         { id: 'Eddy (Korean (South Korea))', language: 'ko-KR' },
         { id: 'Alex', language: 'en-US' },
      ]);
   });
});
