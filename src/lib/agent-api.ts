/** Client for the agent endpoints (M4a). Kept apart from api.ts so other milestones touch fewer shared lines. */
import { request, type JobDetail, type ShotSourceType } from '@/lib/api';

export type DraftShot = {
   title: string;
   purpose: string;
   durationSec: number;
   framing: string;
   motion: string;
   lighting: string;
   audio: string;
   sourceType: ShotSourceType;
   prompt: string;
};
export type DirectorDraft = {
   script: { text: string; note: string } | null;
   shots: DraftShot[];
   missingFacts: string[];
   notes: string;
};
export type Proposal = {
   id: string;
   runId: string;
   jobId: string | null;
   projectId: string;
   kind: 'director.draft';
   payload: DirectorDraft;
   payloadHash: string;
   status: 'pending' | 'applied' | 'rejected';
   decision: unknown;
   decidedAt: string | null;
   createdAt: string;
   run?: { agent: string; model: string | null; costUsd: number | null; turns: number | null };
};

export const agentApi = {
   startDirector: (projectId: string) => request<JobDetail>('POST', `/api/projects/${projectId}/agent/director`, {}),
   proposals: (projectId: string) => request<{ proposals: Proposal[] }>('GET', `/api/projects/${projectId}/agent/proposals`),
   apply: (id: string, body: { payloadHash: string; script: boolean; shotIndexes: number[] }) =>
      request<{ proposal: Proposal; applied: { scriptId: string | null; shotIds: string[] } }>('POST', `/api/agent/proposals/${id}/apply`, body),
   reject: (id: string, payloadHash: string) => request<{ proposal: Proposal }>('POST', `/api/agent/proposals/${id}/reject`, { payloadHash }),
};
