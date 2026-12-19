import path from 'node:path';
import type { AssetRepo } from '../assets/repo';
import { resolveInsideRoots } from '../paths';
import { validateCaptions } from './captions';
import { edlDuration, ROLE_LABELS, validateAudio, validateClips, type Edl, type RenderAudio, type RenderClip } from './edl';

export type PreparedEdl = { clips: RenderClip[]; audio: RenderAudio[]; total: number; sourceHashes: string[] };

/**
 * Checks an EDL against the library and resolves every source inside the approved roots, in render order.
 * Shared by the final render and the preview so both read exactly the same files with the same rules.
 * Throws an Error with an owner-readable message on the first kind of problem found.
 */
export async function prepareEdl(edl: Pick<Edl, 'clips' | 'audio' | 'captions'>, assets: AssetRepo, roots: string[], opts: { checkCaptions: boolean }): Promise<PreparedEdl> {
   const rows = new Map([...edl.clips, ...edl.audio].map((c) => [c.assetId, assets.get(c.assetId)]));
   const sourceOf = (id: string) => {
      const r = rows.get(id);
      return r && { kind: r.kind, durationSec: r.duration_sec, hasAudio: r.kind === 'audio' || !!r.audio_codec };
   };
   const problems = validateClips(edl.clips, sourceOf);
   if (problems.length) throw new Error(problems.join(' / '));
   const total = edlDuration(edl.clips);
   const audioProblems = validateAudio(edl.audio, total, sourceOf);
   if (audioProblems.length) throw new Error(audioProblems.join(' / '));
   const captionProblems = opts.checkCaptions ? validateCaptions(edl.captions, total) : [];
   if (captionProblems.length) throw new Error(captionProblems.join(' / '));

   const clips: RenderClip[] = [];
   for (const [i, c] of edl.clips.entries()) {
      const row = rows.get(c.assetId)!;
      let file: string;
      try {
         file = await resolveInsideRoots(row.path, roots);
      } catch (e) {
         throw new Error(`${i + 1}번 클립 원본을 읽을 수 없습니다 (${path.basename(row.path)}): ${(e as Error).message}`);
      }
      clips.push({ file, kind: row.kind as 'image' | 'video', hasAudio: row.kind === 'video' && !!row.audio_codec, inSec: c.inSec, outSec: c.outSec });
   }
   const audio: RenderAudio[] = [];
   for (const a of edl.audio) {
      const row = rows.get(a.assetId)!;
      try {
         audio.push({ file: await resolveInsideRoots(row.path, roots), role: a.role, startSec: a.startSec, inSec: a.inSec, outSec: a.outSec, gainDb: a.gainDb });
      } catch (e) {
         throw new Error(`${ROLE_LABELS[a.role]} 원본을 읽을 수 없습니다 (${path.basename(row.path)}): ${(e as Error).message}`);
      }
   }
   const sourceHashes = [...edl.clips, ...edl.audio].map((c) => rows.get(c.assetId)!.hash);
   return { clips, audio, total, sourceHashes };
}
