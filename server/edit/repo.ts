import { randomUUID } from 'node:crypto';
import type { Db } from '../db';
import type { Clip, Fit, PresetId } from './edl';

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
};

const versionDto = (r: EditVersionRow) => ({
   id: r.id,
   projectId: r.project_id,
   parentId: r.parent_id,
   number: r.number,
   label: `v${r.number}`,
   clips: (JSON.parse(r.edl) as { clips: Clip[] }).clips,
   note: r.note,
   createdAt: r.created_at,
});
export type EditVersionDto = ReturnType<typeof versionDto>;

const renderDto = (r: RenderRow, versionNumber: number | null) => ({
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
});
export type RenderDto = ReturnType<typeof renderDto>;

export function createEditRepo(db: Db) {
   const versionRow = (id: string) => db.prepare('select * from edit_versions where id = ?').get(id) as EditVersionRow | undefined;
   const numberOf = (versionId: string) => (db.prepare('select number from edit_versions where id = ?').get(versionId) as { number: number } | undefined)?.number ?? null;
   return {
      listVersions: (projectId: string) =>
         (db.prepare('select * from edit_versions where project_id = ? order by number desc').all(projectId) as EditVersionRow[]).map(versionDto),
      getVersion(id: string) {
         const r = versionRow(id);
         return r && versionDto(r);
      },
      /** Versions are append-only snapshots: saving never rewrites an earlier version (renders keep pointing at what they used). */
      createVersion(projectId: string, input: { clips: Clip[]; note?: string; parentId?: string | null }) {
         const id = randomUUID();
         const next = ((db.prepare('select max(number) n from edit_versions where project_id = ?').get(projectId) as { n: number | null }).n ?? 0) + 1;
         db.prepare('insert into edit_versions(id, project_id, parent_id, number, edl, note, created_at) values (?, ?, ?, ?, ?, ?, ?)').run(
            id,
            projectId,
            input.parentId ?? null,
            next,
            JSON.stringify({ format: 'else.edl/v1', clips: input.clips }),
            input.note ?? '',
            new Date().toISOString()
         );
         return versionDto(versionRow(id)!);
      },
      insertRender(r: Omit<RenderRow, 'created_at'>) {
         db.prepare(
            'insert into renders(id, project_id, edit_version_id, job_id, preset, fit, file, width, height, duration_sec, size_bytes, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
         ).run(r.id, r.project_id, r.edit_version_id, r.job_id, r.preset, r.fit, r.file, r.width, r.height, r.duration_sec, r.size_bytes, new Date().toISOString());
      },
      getRender(id: string) {
         return db.prepare('select * from renders where id = ?').get(id) as RenderRow | undefined;
      },
      listRenders: (projectId: string) =>
         (db.prepare('select * from renders where project_id = ? order by created_at desc, rowid desc').all(projectId) as RenderRow[]).map((r) =>
            renderDto(r, numberOf(r.edit_version_id))
         ),
      renderDto: (r: RenderRow) => renderDto(r, numberOf(r.edit_version_id)),
   };
}
export type EditRepo = ReturnType<typeof createEditRepo>;
