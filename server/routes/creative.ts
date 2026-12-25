import type { FastifyInstance, FastifyReply } from 'fastify';
import { z } from 'zod';
import { ConflictError, type CreativeRepo } from '../creative/repo';
import type { AssetRepo } from '../assets/repo';

const text = (max: number) => z.string().trim().max(max);
const nullableText = (max: number) => z.string().trim().max(max).nullable();
const Id = z.object({ id: z.string().uuid() });
const Lane = z.enum(['trend', 'original', 'experimental']);
const Medium = z.enum(['short', 'long', 'vertical']);

const IdeaBase = z.object({
   lane: Lane,
   medium: Medium,
   status: z.enum(['new', 'saved', 'rejected']),
   pinned: z.boolean(),
   why: text(2000),
   signal: nullableText(2000),
   audienceHypothesis: nullableText(2000),
   commercialEvidence: nullableText(2000),
   originality: text(2000),
   alternatives: z.array(text(500)).max(20),
   tags: z.array(text(40)).max(30),
   coverAssetId: z.string().uuid().nullable(),
});
const IdeaCreate = IdeaBase.partial().extend({ title: text(200).min(1), lane: Lane });
const IdeaPatch = IdeaBase.partial().extend({ title: text(200).min(1).optional() });
const SourceCreate = z.object({
   title: text(200).min(1),
   url: z
      .string()
      .url()
      .max(2000)
      .refine((u) => /^https?:\/\//i.test(u), 'http(s) only'),
   observedAt: z.string().min(10).max(40),
   provenance: text(200).min(1),
   metric: z.object({ label: text(100).min(1), value: z.number().finite().nullable().optional(), unit: text(40).optional(), denominator: text(100).optional() }).optional(),
});
const Brief = z.object({
   audience: text(1000),
   format: text(500),
   length: text(100),
   language: text(200),
   mood: text(500),
   budget: text(500),
   boundaries: text(1000),
   reference: text(4000),
}).partial();
const Stage = z.enum(['brief', 'script', 'storyboard', 'production', 'edit', 'review']);
const ProjectCreate = z.object({ title: text(200).min(1), mode: z.enum(['idea', 'raw']), format: text(100).optional(), language: text(100).optional(), brief: Brief.optional() });
const ProjectPatch = z.object({
   title: text(200).min(1),
   stage: Stage,
   format: text(100),
   language: text(100),
   nextStep: text(300),
   brief: Brief,
   hooks: z.array(z.object({ id: z.enum(['A', 'B', 'C']), text: text(300) })).max(3),
   coverAssetId: z.string().uuid().nullable(),
}).partial();
const ScriptCreate = z.object({ text: z.string().max(100_000), note: text(300).optional(), parentId: z.string().uuid().optional() });
const SourceType = z.enum(['A-roll', 'B-roll', '생성형', '화면 녹화']);
const ShotFields = z.object({
   title: text(200).min(1),
   purpose: text(1000),
   durationSec: z.number().positive().max(3600),
   framing: text(200),
   motion: text(200),
   lighting: text(200),
   audio: text(200),
   sourceType: SourceType,
   references: z.array(text(500)).max(20),
   prompt: z.string().max(5000),
   status: z.enum(['planned', 'ready', 'waiting', 'imported', 'approved', 'failed']),
});
const ShotCreate = ShotFields.partial().extend({ title: text(200).min(1) });
const ShotPatch = ShotFields.partial();
const Reorder = z.object({ ids: z.array(z.string().uuid()).max(500) });
const CandidateCreate = z.object({
   provider: text(100).min(1),
   prompt: z.string().max(5000).optional(),
   assetId: z.string().uuid().nullable().optional(),
   note: text(500).optional(),
   cost: z.object({ amount: z.number().nonnegative().finite(), currency: text(8).min(1) }).nullable().optional(),
});
const Approve = z.object({ candidateId: z.string().uuid() });
const LinkAsset = z.object({ assetId: z.string().uuid(), role: z.enum(['reference', 'footage', 'candidate', 'cover']).optional() });

function parse<T>(schema: z.ZodType<T>, value: unknown, reply: FastifyReply): T | undefined {
   const r = schema.safeParse(value);
   if (!r.success) {
      reply.code(400).send({ code: 'INVALID', message: r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
      return undefined;
   }
   return r.data;
}
const notFound = (reply: FastifyReply) => reply.code(404).send({ code: 'NOT_FOUND' });

export function registerCreativeRoutes(app: FastifyInstance, repo: CreativeRepo, assets: AssetRepo) {
   // ---- ideas ----
   app.get('/api/ideas', async () => ({ ideas: repo.listIdeas() }));
   app.post('/api/ideas', async (req, reply) => {
      const body = parse(IdeaCreate, req.body, reply);
      return body && reply.code(201).send(repo.createIdea(body));
   });
   app.patch('/api/ideas/:id', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(IdeaPatch, req.body, reply);
      if (!p || !body) return;
      return repo.updateIdea(p.id, body) ?? notFound(reply);
   });
   app.delete('/api/ideas/:id', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      if (!p) return;
      return repo.deleteIdea(p.id) ? { ok: true } : notFound(reply);
   });
   app.post('/api/ideas/:id/sources', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(SourceCreate, req.body, reply);
      if (!p || !body) return;
      if (!repo.getIdea(p.id)) return notFound(reply);
      return reply.code(201).send(repo.addSource(p.id, body));
   });
   app.delete('/api/sources/:id', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      if (!p) return;
      return repo.deleteSource(p.id) ? { ok: true } : notFound(reply);
   });
   app.post('/api/ideas/:id/promote', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(z.object({ mode: z.enum(['idea', 'raw']).default('idea') }), req.body ?? {}, reply);
      if (!p || !body) return;
      try {
         const project = repo.promoteIdea(p.id, body.mode);
         return project ? reply.code(201).send(project) : notFound(reply);
      } catch (e) {
         if (e instanceof ConflictError) return reply.code(409).send({ code: 'ALREADY_PROMOTED', message: e.message });
         throw e;
      }
   });

   // ---- projects ----
   app.get('/api/projects', async () => ({ projects: repo.listProjects() }));
   app.post('/api/projects', async (req, reply) => {
      const body = parse(ProjectCreate, req.body, reply);
      return body && reply.code(201).send(repo.createProject(body));
   });
   app.get('/api/projects/:id', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      if (!p) return;
      return repo.getProject(p.id) ?? notFound(reply);
   });
   app.patch('/api/projects/:id', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(ProjectPatch, req.body, reply);
      if (!p || !body) return;
      return repo.updateProject(p.id, body) ?? notFound(reply);
   });
   app.post('/api/projects/:id/assets', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(LinkAsset, req.body, reply);
      if (!p || !body) return;
      if (!repo.getProject(p.id) || !assets.get(body.assetId)) return notFound(reply);
      repo.linkAsset(p.id, body.assetId, body.role);
      return reply.code(201).send(repo.getProject(p.id));
   });
   app.delete('/api/projects/:id/assets/:assetId', async (req, reply) => {
      const p = parse(z.object({ id: z.string().uuid(), assetId: z.string().uuid() }), req.params, reply);
      if (!p) return;
      return repo.unlinkAsset(p.id, p.assetId) ? { ok: true } : notFound(reply);
   });

   // ---- scripts ----
   app.get('/api/projects/:id/scripts', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      if (!p) return;
      return repo.getProject(p.id) ? { versions: repo.listScripts(p.id) } : notFound(reply);
   });
   app.post('/api/projects/:id/scripts', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(ScriptCreate, req.body, reply);
      if (!p || !body) return;
      if (!repo.getProject(p.id)) return notFound(reply);
      return reply.code(201).send(repo.createScript(p.id, body));
   });
   app.post('/api/scripts/:id/approve', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      if (!p) return;
      return repo.approveScript(p.id) ?? notFound(reply);
   });

   // ---- shots ----
   app.get('/api/projects/:id/shots', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      if (!p) return;
      return repo.getProject(p.id) ? { shots: repo.listShots(p.id) } : notFound(reply);
   });
   app.post('/api/projects/:id/shots', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(ShotCreate, req.body, reply);
      if (!p || !body) return;
      if (!repo.getProject(p.id)) return notFound(reply);
      return reply.code(201).send(repo.createShot(p.id, body));
   });
   app.post('/api/projects/:id/shots/reorder', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(Reorder, req.body, reply);
      if (!p || !body) return;
      if (!repo.getProject(p.id)) return notFound(reply);
      return repo.reorderShots(p.id, body.ids) ? { shots: repo.listShots(p.id) } : reply.code(400).send({ code: 'INVALID_ORDER', message: '모든 샷을 한 번씩 포함해야 합니다' });
   });
   app.patch('/api/shots/:id', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(ShotPatch, req.body, reply);
      if (!p || !body) return;
      return repo.updateShot(p.id, body) ?? notFound(reply);
   });
   app.delete('/api/shots/:id', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      if (!p) return;
      return repo.deleteShot(p.id) ? { ok: true } : notFound(reply);
   });
   app.post('/api/shots/:id/candidates', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(CandidateCreate, req.body, reply);
      if (!p || !body) return;
      if (body.assetId && !assets.get(body.assetId)) return notFound(reply);
      const c = repo.addCandidate(p.id, body);
      return c ? reply.code(201).send(c) : notFound(reply);
   });
   app.post('/api/shots/:id/approve', async (req, reply) => {
      const p = parse(Id, req.params, reply);
      const body = p && parse(Approve, req.body, reply);
      if (!p || !body) return;
      return repo.approveCandidate(p.id, body.candidateId) ?? notFound(reply);
   });
}
