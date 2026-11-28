import type { Candidate as CardCandidate, Shot as CardShot } from '@/domain/types';
import { assetThumbUrl, type Candidate, type Shot } from '@/lib/api';

/** API candidate → the shape CandidateStrip renders (thumbnail from the linked library asset). */
export function toCardCandidate(c: Candidate): CardCandidate {
   return {
      id: c.id,
      provider: c.provider,
      mode: c.mode,
      thumb: c.assetId ? assetThumbUrl(c.assetId) : '',
      prompt: c.prompt,
      cost: c.cost ?? undefined,
      note: c.note || undefined,
   };
}

/** API shot → the shape ShotCard renders. Preview = approved candidate, else the newest candidate with an asset. */
export function toCardShot(s: Shot): CardShot {
   const approved = s.candidates.find((c) => c.id === s.approvedCandidateId && c.assetId);
   const latest = [...s.candidates].reverse().find((c) => c.assetId);
   const preview = approved ?? latest;
   return {
      id: s.id,
      projectId: s.projectId,
      title: s.title,
      purpose: s.purpose,
      durationSec: s.durationSec,
      framing: s.framing,
      motion: s.motion,
      lighting: s.lighting,
      audio: s.audio,
      sourceType: s.sourceType,
      references: s.references,
      prompt: s.prompt,
      status: s.status,
      thumb: preview?.assetId ? assetThumbUrl(preview.assetId) : undefined,
      candidates: s.candidates.map(toCardCandidate),
      approvedCandidateId: s.approvedCandidateId ?? undefined,
   };
}
