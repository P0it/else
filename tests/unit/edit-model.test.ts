import { describe, expect, it } from 'vitest';
import type { Asset, Shot } from '@/lib/api';
import { audioProblem, captionProblem, captionsFromSrt, clipFor, clipProblem, clipsFromShots, isAudioSource, move, nextCaption, sameAudio, sameCaptions, sameClips, sameMix, totalLength, trackFor } from '@/features/project/edit-model';

const asset = (id: string, over: Partial<Asset> = {}): Asset => ({
   id,
   name: `${id}.mp4`,
   path: `C:\\v\\${id}.mp4`,
   hashPrefix: 'abc',
   kind: 'video',
   status: 'ok',
   sizeBytes: 1,
   durationSec: 4,
   hasThumb: false,
   tags: [],
   rights: '',
   duplicatePaths: [],
   importedAt: '2026-12-18T00:00:00Z',
   ...over,
});
const shot = (id: string, durationSec: number, approvedAssetId: string | null): Shot => ({
   id,
   projectId: 'p',
   position: 0,
   title: `샷 ${id}`,
   purpose: '',
   durationSec,
   framing: '',
   motion: '',
   lighting: '',
   audio: '',
   sourceType: 'B-roll',
   references: [],
   prompt: '',
   status: 'approved',
   approvedCandidateId: approvedAssetId ? `cand-${id}` : null,
   candidates: approvedAssetId ? [{ id: `cand-${id}`, assetId: approvedAssetId, provider: '수동', mode: 'manual', prompt: '', cost: null, note: '', createdAt: '' }] : [],
   updatedAt: '',
});

describe('edit model', () => {
   it('a new clip covers the whole video, or 3 s for an image', () => {
      expect(clipFor(asset('a'))).toMatchObject({ inSec: 0, outSec: 4 });
      expect(clipFor(asset('i', { kind: 'image', durationSec: undefined }))).toMatchObject({ inSec: 0, outSec: 3 });
   });

   it('fills from approved shot candidates in order, cut to the planned length, skipping shots without one', () => {
      const assets = new Map([
         ['a', asset('a')],
         ['b', asset('b', { kind: 'image', durationSec: undefined })],
      ]);
      const r = clipsFromShots([shot('1', 2.5, 'a'), shot('2', 9, null), shot('3', 6, 'a'), shot('4', 2, 'b')], assets);
      expect(r.clips.map((c) => [c.assetId, c.outSec])).toEqual([
         ['a', 2.5],
         ['a', 4], // shot wants 6 s, source has 4 s
         ['b', 2],
      ]);
      expect(r.skipped).toEqual(['샷 2']);
      expect(totalLength(r.clips)).toBe(8.5);
   });

   it('reports clip problems in plain language', () => {
      const a = asset('a');
      expect(clipProblem({ id: 'c', assetId: 'a', inSec: 0, outSec: 4 }, a)).toBeUndefined();
      expect(clipProblem({ id: 'c', assetId: 'a', inSec: 0, outSec: 5 }, a)).toMatch(/원본 길이/);
      expect(clipProblem({ id: 'c', assetId: 'a', inSec: 2, outSec: 2.05 }, a)).toMatch(/0.1초/);
      expect(clipProblem({ id: 'c', assetId: 'a', inSec: 0, outSec: 1 }, asset('a', { status: 'missing' }))).toMatch(/다시 연결/);
      expect(clipProblem({ id: 'c', assetId: 'x', inSec: 0, outSec: 1 }, undefined)).toMatch(/없는 에셋/);
   });

   it('compares clip lists by content, not id, and moves items within bounds', () => {
      expect(sameClips([{ id: '1', assetId: 'a', inSec: 0, outSec: 1 }], [{ id: '2', assetId: 'a', inSec: 0, outSec: 1 }])).toBe(true);
      expect(move([1, 2, 3], 0, 2)).toEqual([2, 3, 1]);
      expect(move([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
   });
});

describe('caption model', () => {
   const cap = (startSec: number, endSec: number, text = '자막') => ({ id: `${startSec}`, startSec, endSec, text });

   it('flags empty text, too-short cues and cues past the edit length', () => {
      expect(captionProblem(cap(0, 1), 5)).toBeUndefined();
      expect(captionProblem(cap(0, 1, '  '), 5)).toMatch(/내용/);
      expect(captionProblem(cap(1, 1.1), 5)).toMatch(/0.2초/);
      expect(captionProblem(cap(4, 6), 5)).toMatch(/편집 길이/);
   });

   it('adds the next caption after the last one, inside the edit', () => {
      expect(nextCaption([], 5)).toMatchObject({ startSec: 0, endSec: 2, text: '' });
      expect(nextCaption([cap(0, 4.5)], 5)).toMatchObject({ startSec: 4.5, endSec: 5 });
      expect(nextCaption([cap(0, 5)], 5)).toMatchObject({ startSec: 4.8, endSec: 5 });
   });

   it('imports SRT, clips cues to the edit length and drops unusable ones', () => {
      const srt = '\uFEFF1\r\n00:00:00,500 --> 00:00:02,000\r\n안녕\r\n둘째 줄\r\n\r\n2\r\n00:00:04,900 --> 00:00:08,000\r\n끝\r\n\r\n3\r\n00:00:05,500 --> 00:00:06,000\r\n밖\r\n';
      const list = captionsFromSrt(srt, 5);
      expect(list.map(({ startSec, endSec, text }) => ({ startSec, endSec, text }))).toEqual([{ startSec: 0.5, endSec: 2, text: '안녕\n둘째 줄' }]);
      expect(captionsFromSrt('not srt', 5)).toEqual([]);
   });

   it('compares caption lists by timing and text', () => {
      expect(sameCaptions([cap(0, 1)], [{ ...cap(0, 1), id: 'other' }])).toBe(true);
      expect(sameCaptions([cap(0, 1)], [cap(0, 1, '다름')])).toBe(false);
   });
});

describe('audio model', () => {
   const audioAsset = () => ({ id: 'a1', name: 'n.wav', kind: 'audio', status: 'ok', durationSec: 6, audioCodec: 'pcm_s16le', rights: '', tags: [] }) as unknown as Asset;

   it('places narration after the last one, or at 0 when less than 1 s is left; music from 0 at -6 dB', () => {
      const a = audioAsset();
      const first = trackFor(a, 'voice', [], 8);
      expect(first).toMatchObject({ startSec: 0, inSec: 0, outSec: 6, gainDb: 0 });
      expect(trackFor(a, 'voice', [first], 8)).toMatchObject({ startSec: 6, outSec: 2 });
      expect(trackFor(a, 'voice', [{ ...first, outSec: 7.5 }], 8)).toMatchObject({ startSec: 0 });
      expect(trackFor(a, 'music', [first], 4)).toMatchObject({ role: 'music', startSec: 0, outSec: 4, gainDb: -6 });
   });

   it('only offers sources that carry sound and flags bad placements', () => {
      expect(isAudioSource(audioAsset())).toBe(true);
      expect(isAudioSource({ ...audioAsset(), kind: 'video', audioCodec: undefined } as Asset)).toBe(false);
      const t = { id: 't', assetId: 'a1', role: 'voice' as const, startSec: 9, inSec: 0, outSec: 2, gainDb: 0 };
      expect(audioProblem(t, audioAsset(), 8)).toMatch(/편집 길이/);
      expect(audioProblem({ ...t, startSec: 0, outSec: 9 }, audioAsset(), 8)).toMatch(/원본 길이/);
      expect(audioProblem({ ...t, startSec: 0 }, undefined, 8)).toMatch(/라이브러리/);
      expect(sameAudio([t], [{ ...t, id: 'other' }])).toBe(true);
      expect(sameMix({ originalGainDb: 0, ducking: true }, { originalGainDb: -60, ducking: true })).toBe(false);
   });
});
