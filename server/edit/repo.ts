import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import { DEFAULT_MIX, type AudioClip, type Clip, type Fit, type Mix, type PresetId } from './edl';
import type { Caption } from './captions';

type EditVersionRow = { id: string; project_id: string; parent_id: string | null; number: number; edl: string; note: string; created_at: string };
type RenderRow = {
   id: string;
   project_id: string;
   edit_version_id: string;
   job_id: string | null;
   preset: PresetId;
   fit: Fit;
   file: string;
   width: number;
   height: number;
   duration_sec: number;
   size_bytes: number;
   created_at: string;
   approved_at: string | null;
   approval: string | null;
   captions_burned: number;
   loudness: 'off' | 'platform';
};
export type { RenderRow };

export type ApprovalChecklist = { quality: boolean; identity: boolean; rights: boolean; facts: boolean; disclosure: boolean };
export type Approval = { checklist: ApprovalChecklist; note: string };

const versionDto = (r: EditVersionRow) => ({
   id: r.id,
   projectId: r.project_id,
   parentId: r.parent_id,
   number: r.number,
   label: `v${r.number}`,
   clips: (JSON.parse(r.edl) as { clips: Clip[] }).clips,
   captions: (JSON.parse(r.edl) as { captions?: Caption[] }).captions ?? [],
   audio: (JSON.parse(r.edl) as { audio?: AudioClip[] }).audio ?? [],
   mix: (JSON.parse(r.edl) as { mix?: Mix }).mix ?? DEFAULT_MIX,
   note: r.note,
   createdAt: r.created_at,
});
export type EditVersionDto = ReturnType<typeof versionDto>;

/** latestNumber = newest edit version of the project; an approval on an older version needs reapproval. */
const renderDto = (r: RenderRow, versionNumber: number | null, latestNumber: number | null) => ({
   id: r.id,
   projectId: r.project_id,
   editVersionId: r.edit_version_id,
   editVersionLabel: versionNumber == null ? null : `v${versionNumber}`,
   jobId: r.job_id,
   preset: r.preset,
   fit: r.fit,
   file: r.file,
   width: r.width,
   height: r.height,
   durationSec: r.duration_sec,
   sizeBytes: r.size_bytes,
   createdAt: r.created_at,
   captionsBurned: !!r.captions_burned,
   loudness: r.loudness,
   approvedAt: r.approved_at,
   approval: r.approval ? (JSON.parse(r.approval) as Approval) : null,
   /** Approved, but a newer edit version exists: the approval does not cover the current edit. */
   needsReapproval: !!r.approved_at && versionNumber != null && latestNumber != null && versionNumber < latestNumber,
});
export type RenderDto = ReturnType<typeof renderDto>;

export function createEditRepo(db: Db) {
   const versionRow = (id: string) => db.prepare('select * from edit_versions where id = ?').get(id) as EditVersionRow | undefined;
   const latestOf = (projectId: string) => (db.prepare('select max(number) n from edit_versions where project_id = ?').get(projectId) as { n: number | null }).n;
   const toDto = (r: RenderRow) => renderDto(r, numberOf(r.edit_version_id), latestOf(r.project_id));
   const numberOf = (versionId: string) => (db.prepare('select number from edit_versions where id = ?').get(versionId) as { number: number } | undefined)?.number ?? null;
   return {
      listVersions: (projectId: string) =>
         (db.prepare('select * from edit_versions where project_id = ? order by number desc').all(projectId) as EditVersionRow[]).map(versionDto),
      getVersion(id: string) {
         const r = versionRow(id);
         return r && versionDto(r);
      },
      /** Versions are append-only snapshots: saving never rewrites an earlier version (renders keep pointing at what they used). */
      createVersion(projectId: string, input: { clips: Clip[]; captions?: Caption[]; audio?: AudioClip[]; mix?: Mix; note?: string; parentId?: string | null }) {
         const id = randomUUID();
         const next = ((db.prepare('select max(number) n from edit_versions where project_id = ?').get(projectId) as { n: number | null }).n ?? 0) + 1;
         db.prepare('insert into edit_versions(id, project_id, parent_id, number, edl, note, created_at) values (?, ?, ?, ?, ?, ?, ?)').run(
            id,
            projectId,
            input.parentId ?? null,
            next,
            JSON.stringify({ format: 'else.edl/v1', clips: input.clips, captions: input.captions ?? [], audio: input.audio ?? [], mix: input.mix ?? DEFAULT_MIX }),
            input.note ?? '',
            new Date().toISOString()
         );
         return versionDto(versionRow(id)!);
      },
      insertRender(r: Omit<RenderRow, 'created_at' | 'approved_at' | 'approval'>) {
         db.prepare(
            'insert into renders(id, project_id, edit_version_id, job_id, preset, fit, file, width, height, duration_sec, size_bytes, captions_burned, loudness, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
         ).run(r.id, r.project_id, r.edit_version_id, r.job_id, r.preset, r.fit, r.file, r.width, r.height, r.duration_sec, r.size_bytes, r.captions_burned, r.loudness, new Date().toISOString());
      },
      getRender(id: string) {
         return db.prepare('select * from renders where id = ?').get(id) as RenderRow | undefined;
      },
      listRenders: (projectId: string) =>
         (db.prepare('select * from renders where project_id = ? order by created_at desc, rowid desc').all(projectId) as RenderRow[]).map(toDto),
      renderDto: toDto,
      approveRender(id: string, approval: Approval) {
         db.prepare('update renders set approved_at = ?, approval = ? where id = ?').run(new Date().toISOString(), JSON.stringify(approval), id);
      },
      revokeApproval(id: string) {
         db.prepare('update renders set approved_at = null, approval = null where id = ?').run(id);
      },
   };
}
export type EditRepo = ReturnType<typeof createEditRepo>;
