import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { Db } from '../db';
import type { CreativeRepo } from '../creative/repo';
import type { JobQueue } from '../jobs/queue';
import type { AgentRepo } from '../agent/repo';
import { applyDirectorDraft, DIRECTOR_KIND, DirectorDecision, DirectorDraft } from '../agent/director';

/** The person every request acts for. Single-user local app: always the owner. Multi-user would derive it from the session. */
export const LOCAL_ACTOR = 'owner';

const Id = z.object({ id: z.string().min(1).max(64) });
const RejectBody = z.object({ payloadHash: z.string().length(64) });
const ACTIVE = ['queued', 'running', 'waiting_user'];

export function registerAgentRoutes(app: FastifyInstance, deps: { db: Db; creative: CreativeRepo; agents: AgentRepo; queue: JobQueue }) {
   const { db, creative, agents, queue } = deps;

   app.post('/api/projects/:id/agent/director', async (req, reply) => {
      const { id } = Id.parse(req.params);
      if (!creative.getProject(id)) return reply.code(404).send({ code: 'NOT_FOUND' });
      const active = db
         .prepare(`select id from jobs where type = 'agent.director' and status in (${ACTIVE.map(() => '?').join(',')}) and json_extract(input, '$.projectId') = ? limit 1`)
         .get(...ACTIVE, id) as { id: string } | undefined;
      if (active) return reply.code(409).send({ code: 'ALREADY_RUNNING', message: '이 프로젝트의 디렉터 초안이 이미 진행 중이거나 검토를 기다립니다', jobId: active.id });
      return reply.code(201).send(queue.enqueue('agent.director', { projectId: id, actor: LOCAL_ACTOR }));
   });

   app.get('/api/projects/:id/agent/proposals', async (req, reply) => {
      const { id } = Id.parse(req.params);
      if (!creative.getProject(id)) return reply.code(404).send({ code: 'NOT_FOUND' });
      return { proposals: agents.listProposals(id) };
   });

   app.post('/api/agent/proposals/:id/apply', async (req, reply) => {
      const { id } = Id.parse(req.params);
      const body = DirectorDecision.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'BAD_REQUEST', message: '선택 형식이 올바르지 않습니다' });
      const p = agents.getProposal(id);
      if (!p) return reply.code(404).send({ code: 'NOT_FOUND' });
      if (p.kind !== DIRECTOR_KIND) return reply.code(400).send({ code: 'UNSUPPORTED_KIND' });
      if (p.status !== 'pending') return reply.code(409).send({ code: 'ALREADY_DECIDED', message: '이미 결정된 제안입니다' });
      if (p.payloadHash !== body.data.payloadHash) return reply.code(409).send({ code: 'STALE', message: '검토한 내용과 저장된 제안이 다릅니다. 새로고침 후 다시 확인하세요' });
      if (!body.data.script && body.data.shotIndexes.length === 0) return reply.code(400).send({ code: 'NOTHING_SELECTED', message: '반영할 항목을 선택하세요' });
      const draft = DirectorDraft.parse(p.payload);
      try {
         const applied = db.transaction(() => {
            if (!agents.decide(id, 'applied', body.data, LOCAL_ACTOR)) throw Object.assign(new Error('이미 결정된 제안입니다'), { code: 'ALREADY_DECIDED' });
            return applyDirectorDraft(creative, p.projectId, draft, body.data);
         })();
         if (p.jobId) queue.resolveWaiting(p.jobId, { proposalId: id, applied }, `제안 반영 — 대본 ${applied.scriptId ? 1 : 0}개, 샷 ${applied.shotIds.length}개`);
         return { proposal: agents.getProposal(id), applied };
      } catch (e) {
         const code = (e as { code?: string }).code;
         return reply.code(code === 'ALREADY_DECIDED' ? 409 : 400).send({ code: code ?? 'APPLY_FAILED', message: (e as Error).message });
      }
   });

   app.post('/api/agent/proposals/:id/reject', async (req, reply) => {
      const { id } = Id.parse(req.params);
      const body = RejectBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'BAD_REQUEST' });
      const p = agents.getProposal(id);
      if (!p) return reply.code(404).send({ code: 'NOT_FOUND' });
      if (p.payloadHash !== body.data.payloadHash) return reply.code(409).send({ code: 'STALE' });
      if (!agents.decide(id, 'rejected', { reason: 'owner rejected' }, LOCAL_ACTOR)) return reply.code(409).send({ code: 'ALREADY_DECIDED', message: '이미 결정된 제안입니다' });
      if (p.jobId) queue.resolveWaiting(p.jobId, { proposalId: id, rejected: true }, '제안 반려 — 반영하지 않음');
      return { proposal: agents.getProposal(id) };
   });
}
