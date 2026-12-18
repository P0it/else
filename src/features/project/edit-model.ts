import type { Asset, EditClip, Shot } from '@/lib/api';

/** Mirrors server/edit/edl.ts limits so problems show before saving (the server validates again). */
export const MIN_CLIP_SEC = 0.1;
const SLACK = 0.05;
export const DEFAULT_IMAGE_SEC = 3;

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const clipLength = (c: Pick<EditClip, 'inSec' | 'outSec'>) => round2(c.outSec - c.inSec);
export const totalLength = (clips: Pick<EditClip, 'inSec' | 'outSec'>[]) => round2(clips.reduce((s, c) => s + c.outSec - c.inSec, 0));

export function newClipId() {
   return `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function isUsableSource(a: Asset) {
   return a.status === 'ok' && (a.kind === 'image' || (a.kind === 'video' && !!a.durationSec));
}

/** A clip covering the whole source (images get a default still duration). */
export function clipFor(a: Asset, lengthSec?: number): EditClip {
   const full = a.kind === 'video' ? round2(a.durationSec ?? DEFAULT_IMAGE_SEC) : DEFAULT_IMAGE_SEC;
   const out = lengthSec && lengthSec > 0 ? (a.kind === 'video' ? Math.min(full, lengthSec) : lengthSec) : full;
   return { id: newClipId(), assetId: a.id, inSec: 0, outSec: round2(out) };
}

/** Problem text for one clip, or undefined when it can be saved. */
export function clipProblem(c: EditClip, asset: Asset | undefined): string | undefined {
   if (!asset) return '라이브러리에 없는 에셋입니다';
   if (asset.status === 'missing') return '원본 파일이 없습니다. 라이브러리에서 다시 연결하세요';
   if (!Number.isFinite(c.inSec) || !Number.isFinite(c.outSec)) return '시작·끝 지점을 숫자로 입력하세요';
   if (c.inSec < 0) return '시작 지점은 0 이상이어야 합니다';
   if (c.outSec - c.inSec < MIN_CLIP_SEC - 1e-9) return `끝 지점은 시작보다 ${MIN_CLIP_SEC}초 이상 뒤여야 합니다`;
   if (asset.kind === 'image' && c.inSec !== 0) return '이미지는 시작 지점이 0이어야 합니다';
   if (asset.kind === 'video' && asset.durationSec !== undefined && c.outSec > asset.durationSec + SLACK) return `원본 길이(${asset.durationSec.toFixed(2)}초)를 넘습니다`;
   return undefined;
}

export type FillResult = { clips: EditClip[]; skipped: string[] };

/** Rough cut from the storyboard: each shot's approved candidate, in shot order, cut to the planned shot length. */
export function clipsFromShots(shots: Shot[], assetsById: Map<string, Asset>): FillResult {
   const clips: EditClip[] = [];
   const skipped: string[] = [];
   for (const s of shots) {
      const cand = s.candidates.find((c) => c.id === s.approvedCandidateId);
      const asset = cand?.assetId ? assetsById.get(cand.assetId) : undefined;
      if (!asset || !isUsableSource(asset)) {
         skipped.push(s.title);
         continue;
      }
      clips.push(clipFor(asset, s.durationSec));
   }
   return { clips, skipped };
}

export function sameClips(a: EditClip[], b: EditClip[]) {
   return a.length === b.length && a.every((c, i) => c.assetId === b[i].assetId && c.inSec === b[i].inSec && c.outSec === b[i].outSec);
}

export function move<T>(list: T[], from: number, to: number) {
   if (to < 0 || to >= list.length) return list;
   const next = list.slice();
   const [item] = next.splice(from, 1);
   next.splice(to, 0, item);
   return next;
}
