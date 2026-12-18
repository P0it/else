import { waitForUser, type JobHandler } from '../queue';
import type { CreativeRepo } from '../../creative/repo';
import type { AgentRepo } from '../../agent/repo';
import type { AgentRunner, AgentRunResult } from '../../agent/types';
import { DIRECTOR_KIND, directorAgent, directorTools } from '../../agent/director';

type Deps = { creative: CreativeRepo; agents: AgentRepo; runner: AgentRunner };
export type DirectorJobInput = { projectId: string; actor: string };

/**
 * agent.director — runs the director agent against one project. The agent can only read and propose.
 * On success the proposal is stored and the job waits for the owner ('waiting_user'); deciding the
 * proposal finishes the job. No proposal = failure (never a silent success).
 */
export function agentDirectorHandler(deps: Deps): JobHandler {
   return async ({ jobId, input, signal, log }) => {
      const { projectId, actor } = input as DirectorJobInput;
      const project = deps.creative.getProject(projectId);
      if (!project) throw new Error('프로젝트를 찾을 수 없습니다');

      const runId = deps.agents.startRun({ jobId, agent: directorAgent.name, actor, projectId });
      const { tools, getProposal } = directorTools(deps.creative, projectId);
      let result: AgentRunResult | undefined;
      try {
         result = await deps.runner({
            agent: directorAgent,
            prompt: `프로젝트 "${project.title}"의 대본 초안과 샷리스트를 제안해 줘.`,
            tools,
            signal,
            log,
         });
      } catch (e) {
         deps.agents.finishRun(runId, result ?? {}, (e as Error).message);
         throw e;
      }
      const proposal = getProposal();
      if (!proposal) {
         const msg = '에이전트가 제안을 내지 않았습니다';
         deps.agents.finishRun(runId, result, msg);
         throw new Error(msg);
      }
      deps.agents.finishRun(runId, result);
      const saved = deps.agents.addProposal({ runId, projectId, kind: DIRECTOR_KIND, payload: proposal });
      if (result.costUsd != null) log('info', `사용량 환산 비용 $${result.costUsd.toFixed(4)} (구독 한도에서 차감, 청구 아님)`);
      log('info', `제안 기록: 대본 ${proposal.script ? '1' : '0'}개, 샷 ${proposal.shots.length}개`);
      return waitForUser({ proposalId: saved.id });
   };
}
