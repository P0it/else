import { existsSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import send from '@fastify/send';
import { z } from 'zod';
import type { AppContext } from '../context';
import type { AssetRepo } from '../assets/repo';
import type { CreativeRepo } from '../creative/repo';
import type { EditRepo } from '../edit/repo';
import type { JobQueue } from '../jobs/queue';
import { EdlSchema, PRESET_IDS, PRESETS, validateClips } from '../edit/edl';
import type { RenderInput } from '../jobs/handlers/render-edit';

const Id = z.object({ id: z.string().uuid() });
const VersionBody = EdlSchema.extend({ note: z.string().max(500).optional(), parentId: z.string().uuid().nullable().optional() });
const RenderBody = z.object({ editVersionId: z.string().uuid(), preset: z.enum(PRESET_IDS), fit: z.enum(['contain', 'cover']) });

export function registerEditRoutes(app: FastifyInstance, ctx: AppContext, creative: CreativeRepo, edits: EditRepo, assets: AssetRepo, queue: JobQueue) {
   const projectOf = (params: unknown) => {
      const p = Id.safeParse(params);
      return p.success ? creative.getProject(p.data.id) : undefined;
   };

   app.get('/api/edit/presets', async () => ({ presets: PRESET_IDS.map((id) => ({ id, ...PRESETS[id] })) }));

   app.get('/api/projects/:id/edits', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      return { versions: edits.listVersions(project.id) };
   });

   /** Saves a new immutable edit version. Every clip must reference a library video/image and stay within the source length. */
   app.post('/api/projects/:id/edits', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = VersionBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: body.error.issues[0]?.message ?? '편집 내용이 올바르지 않습니다' });
      const problems = validateClips(body.data.clips, (id) => {
         const a = assets.get(id);
         return a && { kind: a.kind, durationSec: a.duration_sec };
      });
      if (problems.length) return reply.code(400).send({ code: 'INVALID_CLIPS', message: problems[0], problems });
      if (body.data.parentId && edits.getVersion(body.data.parentId)?.projectId !== project.id) return reply.code(400).send({ code: 'INVALID_PARENT' });
      creative.touchProject(project.id);
      return reply.code(201).send(edits.createVersion(project.id, body.data));
   });

   /** Renders and the edit.render jobs of this project (queued/running/failed runs are shown from jobs, never faked as renders). */
   app.get('/api/projects/:id/renders', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const jobs = queue
         .list(200)
         .filter((j) => j.type === 'edit.render' && (j.input as Partial<RenderInput> | null)?.projectId === project.id)
         .slice(0, 20);
      return { renders: edits.listRenders(project.id), jobs };
   });

   app.post('/api/projects/:id/renders', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = RenderBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: '렌더 설정이 올바르지 않습니다' });
      const version = edits.getVersion(body.data.editVersionId);
      if (!version || version.projectId !== project.id) return reply.code(404).send({ code: 'NOT_FOUND', message: '편집 버전을 찾을 수 없습니다' });
      const input: RenderInput = { projectId: project.id, ...body.data };
      return reply.code(201).send({ jobId: queue.enqueue('edit.render', input).id });
   });

   /** Rendered MP4 with HTTP Range. Path comes from the DB (basename only) inside workspace/renders. */
   app.get('/api/renders/:id/media', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const row = p.success ? edits.getRender(p.data.id) : undefined;
      if (!row) return reply.code(404).send({ code: 'NOT_FOUND' });
      const file = path.join(ctx.layout.renders, path.basename(row.file));
      if (!existsSync(file)) return reply.code(404).send({ code: 'FILE_MISSING' });
      const r = await send(req.raw, file, { maxAge: 0, dotfiles: 'deny', acceptRanges: true });
      return reply.code(r.statusCode).headers(r.headers).send(r.stream);
   });
}
