import { describe, expect, it } from 'vitest';
import type { Asset, Shot } from '@/lib/api';
import { applyCuts, audioProblem, captionProblem, cutForSilence, mapTime, normalizeCuts, captionsFromSrt, clipFor, clipProblem, clipsFromShots, isAudioSource, move, nextCaption, sameAudio, sameCaptions, sameClips, sameMix, totalLength, trackFor } from '@/features/project/edit-model';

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

describe('cuts', () => {
   const kind = (id: string) => (id === 'img' ? ('image' as const) : ('video' as const));
   const state = () => ({
      clips: [
         { id: 'a', assetId: 'v1', inSec: 10, outSec: 14 }, // 0–4
         { id: 'b', assetId: 'img', inSec: 0, outSec: 2 }, // 4–6
         { id: 'c', assetId: 'v2', inSec: 0, outSec: 4 }, // 6–10
      ],
      captions: [
         { id: 's1', startSec: 0.5, endSec: 1.5, text: '앞' },
         { id: 's2', startSec: 2.2, endSec: 2.8, text: '잘림' },
         { id: 's3', startSec: 7, endSec: 8, text: '뒤' },
      ],
      audio: [
         { id: 'v', assetId: 'n1', role: 'voice' as const, startSec: 1, inSec: 0, outSec: 3, gainDb: 0 },
         { id: 'm', assetId: 'm1', role: 'music' as const, startSec: 0, inSec: 0, outSec: 10, gainDb: -6 },
         { id: 'v2', assetId: 'n2', role: 'voice' as const, startSec: 8, inSec: 0, outSec: 1, gainDb: 0 },
      ],
   });

   it('normalizes cuts: sorted, merged, clamped, empty dropped', () => {
      expect(normalizeCuts([{ startSec: 5, endSec: 6 }, { startSec: -1, endSec: 1 }, { startSec: 0.5, endSec: 2 }, { startSec: 3, endSec: 3 }, { startSec: 9, endSec: 12 }], 10)).toEqual([
         { startSec: 0, endSec: 2 },
         { startSec: 5, endSec: 6 },
         { startSec: 9, endSec: 10 },
      ]);
   });

   it('keeps a little quiet around speech, but cuts all the way at the edges', () => {
      expect(cutForSilence({ startSec: 2, endSec: 4 }, 0.15, 10)).toEqual({ startSec: 2.15, endSec: 3.85 });
      expect(cutForSilence({ startSec: 0, endSec: 1 }, 0.15, 10)).toEqual({ startSec: 0, endSec: 0.85 });
      expect(cutForSilence({ startSec: 9, endSec: 10 }, 0.15, 10)).toEqual({ startSec: 9.15, endSec: 10 });
      expect(cutForSilence({ startSec: 2, endSec: 2.35 }, 0.15, 10)).toBeUndefined();
   });

   it('maps times past and inside cuts', () => {
      const cuts = [{ startSec: 2, endSec: 3 }];
      expect([mapTime(1, cuts), mapTime(2.5, cuts), mapTime(3, cuts), mapTime(5, cuts)]).toEqual([1, 2, 2, 4]);
   });

   it('splits clips around cuts and moves captions and audio with the timeline', () => {
      const r = applyCuts(state(), [{ startSec: 2, endSec: 3 }, { startSec: 5, endSec: 6.5 }], kind);
      expect(r.clips.map(({ assetId, inSec, outSec }) => [assetId, inSec, outSec])).toEqual([
         ['v1', 10, 12],
         ['v1', 13, 14],
         ['img', 0, 1], // image keeps in = 0; its length shrinks
         ['v2', 0.5, 4],
      ]);
      expect(r.clips[0].id).toBe('a');
      expect(r.clips[1].id).not.toBe('a');
      expect(r.removedSec).toBe(2.5);
      expect(totalLength(r.clips)).toBe(7.5);
      expect(r.captions.map((c) => [c.text, c.startSec, c.endSec])).toEqual([
         ['앞', 0.5, 1.5],
         ['뒤', 4.5, 5.5],
      ]);
      expect(r.audio.map((t) => t.startSec)).toEqual([1, 0, 5.5]);
      expect(r.warnings).toEqual(['내레이션 1번이 잘린 구간과 겹칩니다. 자르지 않고 그대로 이어 재생되니 위치를 확인하세요.', '잘린 구간에 있던 자막 1개를 뺐습니다.']);
   });

   it('drops slivers shorter than the minimum clip length', () => {
      const r = applyCuts({ clips: [{ id: 'a', assetId: 'v1', inSec: 0, outSec: 3 }], captions: [], audio: [] }, [{ startSec: 0.05, endSec: 2.95 }], kind);
      expect(r.clips).toEqual([]);
      expect(r.removedSec).toBe(3);
   });
});
