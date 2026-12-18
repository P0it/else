import { randomUUID } from 'node:crypto';
import type { Db } from '../db';

type NoteRow = { id: string; render_id: string; at_sec: number; text: string; created_at: string };
type ExportRow = {
   id: string;
   project_id: string;
   render_id: string;
   edit_version_id: string;
   job_id: string | null;
   folder: string;
   file: string;
   sha256: string;
   size_bytes: number;
   created_at: string;
};

const noteDto = (r: NoteRow) => ({ id: r.id, renderId: r.render_id, atSec: r.at_sec, text: r.text, createdAt: r.created_at });
const exportDto = (r: ExportRow) => ({
   id: r.id,
   projectId: r.project_id,
   renderId: r.render_id,
   editVersionId: r.edit_version_id,
   jobId: r.job_id,
   folder: r.folder,
   file: r.file,
   sha256: r.sha256,
   sizeBytes: r.size_bytes,
   createdAt: r.created_at,
});
export type ExportDto = ReturnType<typeof exportDto>;

export function createReviewRepo(db: Db) {
   return {
      listNotes: (renderId: string) => (db.prepare('select * from review_notes where render_id = ? order by at_sec, created_at').all(renderId) as NoteRow[]).map(noteDto),
      addNote(renderId: string, atSec: number, text: string) {
         const id = randomUUID();
         db.prepare('insert into review_notes(id, render_id, at_sec, text, created_at) values (?, ?, ?, ?, ?)').run(id, renderId, atSec, text, new Date().toISOString());
         return noteDto(db.prepare('select * from review_notes where id = ?').get(id) as NoteRow);
      },
      deleteNote: (id: string) => db.prepare('delete from review_notes where id = ?').run(id).changes > 0,
      insertExport(r: Omit<ExportRow, 'created_at'>) {
         db.prepare(
            'insert into exports(id, project_id, render_id, edit_version_id, job_id, folder, file, sha256, size_bytes, created_at) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
         ).run(r.id, r.project_id, r.render_id, r.edit_version_id, r.job_id, r.folder, r.file, r.sha256, r.size_bytes, new Date().toISOString());
      },
      listExports: (projectId: string) => (db.prepare('select * from exports where project_id = ? order by created_at desc, rowid desc').all(projectId) as ExportRow[]).map(exportDto),
   };
}
export type ReviewRepo = ReturnType<typeof createReviewRepo>;
