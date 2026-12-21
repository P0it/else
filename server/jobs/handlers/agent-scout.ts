import type { JobHandler } from '../queue';
import type { AgentRepo } from '../../agent/repo';
import type { AgentRunner, AgentRunResult } from '../../agent/types';
import type { ScoutRepo } from '../../scout/repo';
import type { SocialClient } from '../../social/monid';
import { scoutAgent, scoutPrompt, ScoutRequest, scoutTools } from '../../agent/scout';

type Deps = { scout: ScoutRepo; agents: AgentRepo; runner: AgentRunner; client: SocialClient };
export type ScoutJobInput = ScoutRequest & { actor: string };

const RUN_LIMIT_MS = 15 * 60 * 1000;

/**
 * agent.scout — finds public videos for a topic and records them in the scout inbox. The inbox itself is
 * the review step (keep / discard), so the job ends when the run ends instead of waiting for the owner.
 * Nothing recorded and nothing flagged = failure (never a silent success).
 */
export function agentScoutHandler(deps: Deps): JobHandler {
   return async ({ jobId, input, signal, log }) => {
      const { actor, ...rest } = input as ScoutJobInput;
      const request = ScoutRequest.parse(rest);
      const runId = deps.agents.startRun({ jobId, agent: scoutAgent.name, actor, projectId: null });

      const limit = new AbortController();
      const timer = setTimeout(() => limit.abort(), RUN_LIMIT_MS);
      const runSignal = AbortSignal.any([signal, limit.signal]);
      const { tools, stats } = scoutTools({ client: deps.client, scout: deps.scout, runId, jobId, request, signal: runSignal, log });
      let result: AgentRunResult | undefined;
      try {
         const target = request.analyzeId ? deps.scout.get(request.analyzeId) : undefined;
         result = await deps.runner({ agent: scoutAgent, prompt: scoutPrompt(request, target), tools, signal: runSignal, log });
      } catch (e) {
         const msg = limit.signal.aborted && !signal.aborted ? '실행 시간 한도(15분)를 넘겨 중단했습니다' : (e as Error).message;
         deps.agents.finishRun(runId, result ?? {}, msg);
         if (stats.recorded || stats.flagged) log('warn', `중단 전까지 기록 ${stats.recorded}개, 직접 확인 필요 ${stats.flagged}개는 받은편지함에 남아 있습니다`);
         throw limit.signal.aborted && !signal.aborted ? new Error(msg) : e;
      } finally {
         clearTimeout(timer);
      }
      log('info', `Monid 무료 호출 ${stats.calls}회 — 기록 ${stats.recorded}개, 직접 확인 필요 ${stats.flagged}개`);
      if (!stats.recorded && !stats.flagged) {
         const msg = request.analyzeId ? '에이전트가 분석을 기록하지 않았습니다' : '에이전트가 레퍼런스를 하나도 기록하지 않았습니다';
         deps.agents.finishRun(runId, result, msg);
         throw new Error(msg);
      }
      deps.agents.finishRun(runId, result);
      if (result.costUsd != null) log('info', `사용량 환산 비용 $${result.costUsd.toFixed(4)} (구독 한도에서 차감, 청구 아님)`);
      return { runId, recorded: stats.recorded, flagged: stats.flagged, calls: stats.calls };
   };
}
