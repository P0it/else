import { createHash, randomUUID } from 'node:crypto';
import type { Db } from '../db';
import type { AgentRunResult } from './types';

const now = () => new Date().toISOString();
export const hashPayload = (payloadJson: string) => createHash('sha256').update(payloadJson).digest('hex');

type ProposalRow = {
   id: string;
   run_id: string;
   project_id: string;
   kind: string;
   payload: string;
   payload_hash: string;
   status: 'pending' | 'applied' | 'rejected';
   decision: string | null;
   decided_by: string | null;
   decided_at: string | null;
   created_at: string;
};
type RunRow = { id: string; job_id: string | null; agent: string; actor: string; model: string | null; auth_source: string | null; cost_usd: number | null; turns: number | null; status: string; error: string | null; created_at: string; finished_at: string | null };

const proposalDto = (r: ProposalRow, run?: RunRow) => ({
   id: r.id,
   runId: r.run_id,
   jobId: run?.job_id ?? null,
   projectId: r.project_id,
   kind: r.kind,
   payload: JSON.parse(r.payload) as unknown,
   payloadHash: r.payload_hash,
   status: r.status,
   decision: r.decision ? (JSON.parse(r.decision) as unknown) : null,
   decidedBy: r.decided_by,
   decidedAt: r.decided_at,
   createdAt: r.created_at,
   run: run && { agent: run.agent, model: run.model, costUsd: run.cost_usd, turns: run.turns },
});
export type ProposalDto = ReturnType<typeof proposalDto>;

export function createAgentRepo(db: Db) {
   const runRow = (id: string) => db.prepare('select * from agent_runs where id = ?').get(id) as RunRow | undefined;
   const repo = {
      startRun(input: { jobId: string; agent: string; actor: string; projectId: string | null }) {
         const id = randomUUID();
         db.prepare('insert into agent_runs(id, job_id, agent, actor, project_id, status, created_at) values (?, ?, ?, ?, ?, ?, ?)').run(
            id,
            input.jobId,
            input.agent,
            input.actor,
            input.projectId,
            'running',
            now()
         );
         return id;
      },
      finishRun(id: string, result: Partial<AgentRunResult>, error?: string) {
         db.prepare('update agent_runs set model = ?, auth_source = ?, cost_usd = ?, usage = ?, turns = ?, status = ?, error = ?, finished_at = ? where id = ?').run(
            result.model ?? null,
            result.authSource ?? null,
            result.costUsd ?? null,
            result.usage == null ? null : JSON.stringify(result.usage),
            result.turns ?? null,
            error ? 'failed' : 'succeeded',
            error ?? null,
            now(),
            id
         );
      },
      addProposal(input: { runId: string; projectId: string; kind: string; payload: unknown }) {
         const id = randomUUID();
         const json = JSON.stringify(input.payload);
         db.prepare('insert into agent_proposals(id, run_id, project_id, kind, payload, payload_hash, created_at) values (?, ?, ?, ?, ?, ?, ?)').run(
            id,
            input.runId,
            input.projectId,
            input.kind,
            json,
            hashPayload(json),
            now()
         );
         return repo.getProposal(id)!;
      },
      getProposal(id: string) {
         const r = db.prepare('select * from agent_proposals where id = ?').get(id) as ProposalRow | undefined;
         return r && proposalDto(r, runRow(r.run_id));
      },
      listProposals(projectId: string, limit = 20) {
         const rows = db.prepare('select * from agent_proposals where project_id = ? order by created_at desc, rowid desc limit ?').all(projectId, limit) as ProposalRow[];
         return rows.map((r) => proposalDto(r, runRow(r.run_id)));
      },
      /** Marks a pending proposal decided. Returns false if it was no longer pending (double submit, race). */
      decide(id: string, status: 'applied' | 'rejected', decision: unknown, actor: string) {
         return (
            db
               .prepare("update agent_proposals set status = ?, decision = ?, decided_by = ?, decided_at = ? where id = ? and status = 'pending'")
               .run(status, JSON.stringify(decision ?? null), actor, now(), id).changes > 0
         );
      },
      rejectPendingForJob(jobId: string, actor: string) {
         db.prepare(
            "update agent_proposals set status = 'rejected', decision = ?, decided_by = ?, decided_at = ? where status = 'pending' and run_id in (select id from agent_runs where job_id = ?)"
         ).run(JSON.stringify({ reason: 'job canceled' }), actor, now(), jobId);
      },
   };
   return repo;
}

export type AgentRepo = ReturnType<typeof createAgentRepo>;
