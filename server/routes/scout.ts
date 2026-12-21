import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db';
import type { CreativeRepo } from '../creative/repo';
import type { JobQueue } from '../jobs/queue';
import type { ScoutReference, ScoutRepo } from '../scout/repo';
import { ScoutRequest } from '../agent/scout';
import { LOCAL_ACTOR } from './agent';

const Id = z.object({ id: z.string().min(1).max(64) });
const StatusQuery = z.object({ status: z.enum(['new', 'kept', 'discarded', 'needs_human']).optional() });
const LinkBody = z.object({ ideaId: z.string().min(1).max(64) });
const NewIdeaBody = z.object({
   title: z.string().trim().min(1).max(200),
   lane: z.enum(['trend', 'original', 'experimental']),
   medium: z.enum(['short', 'long', 'vertical']).optional(),
   why: z.string().max(2000).optional(),
   signal: z.string().max(2000).nullable().optional(),
   audienceHypothesis: z.string().max(2000).nullable().optional(),
   originality: z.string().max(2000).optional(),
});
const ACTIVE = ['queued', 'running'];
const PLATFORM_LABEL = { youtube: 'YouTube', tiktok: 'TikTok', instagram: 'Instagram' } as const;

/** The idea source a kept reference becomes: title, URL, observation time, provenance and one metric with its unit. */
const sourceFor = (r: ScoutReference) => {
   const views = r.metrics.find((m) => m.label === '조회수');
   return {
      title: `${PLATFORM_LABEL[r.platform]} · ${r.title || r.url}`.slice(0, 300),
      url: r.url,
      observedAt: r.observedAt,
      provenance: `scout:${r.provenance}`,
      metric: views ? { label: views.label, value: views.value, unit: views.unit } : undefined,
   };
};

export function registerScoutRoutes(app: FastifyInstance, deps: { db: Db; creative: CreativeRepo; scout: ScoutRepo; queue: JobQueue }) {
   const { db, creative, scout, queue } = deps;

   app.post('/api/scout/runs', async (req, reply) => {
      const body = ScoutRequest.omit({ analyzeId: true }).safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'BAD_REQUEST', message: body.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ') });
      const active = db.prepare(`select id from jobs where type = 'agent.scout' and status in (${ACTIVE.map(() => '?').join(',')}) limit 1`).get(...ACTIVE) as { id: string } | undefined;
      if (active) return reply.code(409).send({ code: 'ALREADY_RUNNING', message: '스카우트가 이미 실행 중입니다', jobId: active.id });
      return reply.code(201).send(queue.enqueue('agent.scout', { ...body.data, actor: LOCAL_ACTOR }));
   });

   /** Runs the scout on one reference that has no analysis yet (e.g. kept from the daily radar). */
   app.post('/api/scout/references/:id/analyze', async (req, reply) => {
      const { id } = z.object({ id: z.string().min(1).max(64) }).parse(req.params);
      const ref = scout.get(id);
      if (!ref) return reply.code(404).send({ code: 'NOT_FOUND' });
      if (Object.keys(ref.analysis).length) return reply.code(409).send({ code: 'ALREADY_ANALYZED', message: '이미 분석된 레퍼런스입니다' });
      const active = db.prepare(`select id from jobs where type = 'agent.scout' and status in (${ACTIVE.map(() => '?').join(',')}) limit 1`).get(...ACTIVE) as { id: string } | undefined;
      if (active) return reply.code(409).send({ code: 'ALREADY_RUNNING', message: '스카우트가 이미 실행 중입니다. 끝난 뒤 다시 누르세요', jobId: active.id });
      const platform = ref.platform as 'youtube' | 'tiktok' | 'instagram';
      return reply.code(201).send(queue.enqueue('agent.scout', { topic: ref.topic.slice(0, 200) || ref.title.slice(0, 200) || '레퍼런스 분석', platforms: [platform], count: 1, links: [], instagramHandles: [], analyzeId: id, actor: LOCAL_ACTOR }));
   });

   app.get('/api/scout/references', async (req) => {
      const q = StatusQuery.parse(req.query ?? {});
      return { references: scout.list(q.status) };
   });

   const decidable = (id: string, reply: { code: (n: number) => { send: (b: unknown) => unknown } }) => {
      const r = scout.get(id);
      if (!r) return void reply.code(404).send({ code: 'NOT_FOUND' });
      if (r.status === 'kept' || r.status === 'discarded') return void reply.code(409).send({ code: 'ALREADY_DECIDED', message: '이미 정리한 레퍼런스입니다' });
      return r;
   };
   const conflict = () => Object.assign(new Error('이미 정리한 레퍼런스입니다'), { code: 'ALREADY_DECIDED' });

   app.post('/api/scout/references/:id/link', async (req, reply) => {
      const { id } = Id.parse(req.params);
      const body = LinkBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'BAD_REQUEST' });
      const r = decidable(id, reply);
      if (!r) return;
      if (!creative.getIdea(body.data.ideaId)) return reply.code(404).send({ code: 'IDEA_NOT_FOUND', message: '아이디어를 찾을 수 없습니다' });
      try {
         const source = db.transaction(() => {
            if (!scout.decide(id, 'kept', body.data.ideaId)) throw conflict();
            return creative.addSource(body.data.ideaId, sourceFor(r));
         })();
         return { reference: scout.get(id), source };
      } catch (e) {
         return reply.code(409).send({ code: 'ALREADY_DECIDED', message: (e as Error).message });
      }
   });

   app.post('/api/scout/references/:id/new-idea', async (req, reply) => {
      const { id } = Id.parse(req.params);
      const body = NewIdeaBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'BAD_REQUEST', message: '아이디어 제목과 레인을 확인하세요' });
      const r = decidable(id, reply);
      if (!r) return;
      try {
         const idea = db.transaction(() => {
            // commercial evidence is never prefilled: views are not payment evidence
            const created = creative.createIdea({ ...body.data, commercialEvidence: null });
            if (!scout.decide(id, 'kept', created.id)) throw conflict();
            creative.addSource(created.id, sourceFor(r));
            return creative.getIdea(created.id)!;
         })();
         return reply.code(201).send({ reference: scout.get(id), idea });
      } catch (e) {
         return reply.code(409).send({ code: 'ALREADY_DECIDED', message: (e as Error).message });
      }
   });

   app.post('/api/scout/references/:id/discard', async (req, reply) => {
      const { id } = Id.parse(req.params);
      const r = decidable(id, reply);
      if (!r) return;
      if (!scout.decide(id, 'discarded', null)) return reply.code(409).send({ code: 'ALREADY_DECIDED', message: '이미 정리한 레퍼런스입니다' });
      return { reference: scout.get(id) };
   });
}
