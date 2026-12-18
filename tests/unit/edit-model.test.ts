import { describe, expect, it } from 'vitest';
import type { Asset, Shot } from '@/lib/api';
import { clipFor, clipProblem, clipsFromShots, move, sameClips, totalLength } from '@/features/project/edit-model';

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
