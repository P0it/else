import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { AppContext } from '../context';
import type { CreativeRepo } from '../creative/repo';
import type { EditRepo } from '../edit/repo';
import type { ReviewRepo } from '../review/repo';
import type { JobQueue } from '../jobs/queue';
import { PathError } from '../paths';
import { resolveExportBase, type ExportInput } from '../jobs/handlers/export-render';

const Id = z.object({ id: z.string().uuid() });
const NoteBody = z.object({ atSec: z.number().finite().min(0), text: z.string().trim().min(1).max(1000) });
/** Human review (PRD FR-06): every item must be confirmed by the owner before a render counts as approved. */
const ApproveBody = z.object({
   checklist: z.object({ quality: z.literal(true), identity: z.literal(true), rights: z.literal(true), facts: z.literal(true), disclosure: z.literal(true) }),
   note: z.string().max(1000).default(''),
});
const ExportBody = z.object({ renderId: z.string().uuid(), target: z.string().min(1).max(1024) });

export function registerReviewRoutes(app: FastifyInstance, ctx: AppContext, creative: CreativeRepo, edits: EditRepo, review: ReviewRepo, queue: JobQueue) {
   const renderOf = (params: unknown) => {
      const p = Id.safeParse(params);
      return p.success ? edits.getRender(p.data.id) : undefined;
   };

   app.get('/api/renders/:id/notes', async (req, reply) => {
      const r = renderOf(req.params);
      if (!r) return reply.code(404).send({ code: 'NOT_FOUND' });
      return { notes: review.listNotes(r.id) };
   });
   app.post('/api/renders/:id/notes', async (req, reply) => {
      const r = renderOf(req.params);
      const body = NoteBody.safeParse(req.body);
      if (!r) return reply.code(404).send({ code: 'NOT_FOUND' });
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: '메모 내용이 필요합니다' });
      if (body.data.atSec > r.duration_sec + 0.05) return reply.code(400).send({ code: 'INVALID', message: '렌더 길이를 넘는 위치입니다' });
      return reply.code(201).send(review.addNote(r.id, body.data.atSec, body.data.text));
   });
   app.delete('/api/notes/:id', async (req, reply) => {
      const p = Id.safeParse(req.params);
      if (!p.success || !review.deleteNote(p.data.id)) return reply.code(404).send({ code: 'NOT_FOUND' });
      return { ok: true };
   });

   app.post('/api/renders/:id/approve', async (req, reply) => {
      const r = renderOf(req.params);
      if (!r) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = ApproveBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'CHECKLIST_INCOMPLETE', message: '검토 항목을 모두 확인해야 승인할 수 있습니다' });
      edits.approveRender(r.id, body.data);
      creative.touchProject(r.project_id);
      return edits.renderDto(edits.getRender(r.id)!);
   });
   app.delete('/api/renders/:id/approval', async (req, reply) => {
      const r = renderOf(req.params);
      if (!r) return reply.code(404).send({ code: 'NOT_FOUND' });
      edits.revokeApproval(r.id);
      return edits.renderDto(edits.getRender(r.id)!);
   });

   app.get('/api/projects/:id/exports', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const project = p.success ? creative.getProject(p.data.id) : undefined;
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const jobs = queue
         .list(200)
         .filter((j) => j.type === 'review.export' && (j.input as Partial<ExportInput> | null)?.projectId === project.id)
         .slice(0, 20);
      const targets = [{ id: 'workspace', label: '작업 폴더 exports', path: ctx.layout.exports }, ...ctx.settings.approvedRoots.map((r) => ({ id: r, label: r, path: r }))];
      return { exports: review.listExports(project.id), jobs, targets };
   });

   /** Only approved renders can be exported. The target is checked now and again when the job runs. */
   app.post('/api/projects/:id/exports', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const project = p.success ? creative.getProject(p.data.id) : undefined;
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = ExportBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID' });
      const render = edits.getRender(body.data.renderId);
      if (!render || render.project_id !== project.id) return reply.code(404).send({ code: 'NOT_FOUND', message: '렌더를 찾을 수 없습니다' });
      if (!render.approved_at) return reply.code(409).send({ code: 'NOT_APPROVED', message: '승인된 렌더만 내보낼 수 있습니다' });
      try {
         await resolveExportBase(body.data.target, ctx.layout.exports, ctx.settings.approvedRoots);
      } catch (e) {
         if (e instanceof PathError) return reply.code(400).send({ code: e.code, message: e.message });
         return reply.code(400).send({ code: 'INVALID_TARGET', message: (e as Error).message });
      }
      const input: ExportInput = { projectId: project.id, renderId: render.id, target: body.data.target };
      return reply.code(201).send({ jobId: queue.enqueue('review.export', input).id });
   });
}
