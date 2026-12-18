import type { AgentRunner } from './types';

/**
 * Deterministic stand-in for the SDK runner, used by tests and the e2e server (ELSE_AGENT_FAKE=1).
 * It exercises the same tools the real agent gets: reads first, then one proposal. Never used otherwise.
 */
export const fakeDirectorRunner: AgentRunner = async ({ tools, log, signal }) => {
   const call = async (name: string, args: Record<string, unknown> = {}) => {
      if (signal.aborted) throw new Error('aborted');
      const t = tools.find((x) => x.name === name);
      if (!t) throw new Error(`tool missing: ${name}`);
      return t.handler(args);
   };
   log('info', '에이전트 시작 — 모델 fake (테스트용), 인증 구독');
   const project = JSON.parse(await call('get_project')) as { title: string };
   await call('list_scripts');
   await call('list_shots');
   await call('propose_director_draft', {
      script: { text: `[데모] ${project.title} — 첫 장면에서 질문을 던지고, 마지막 장면에서 답한다.`, note: '데모 초안' },
      shots: [
         { title: '[데모] 오프닝 클로즈업', purpose: '질문 제시', durationSec: 3, framing: '클로즈업', sourceType: 'A-roll' },
         { title: '[데모] 전경 B-roll', purpose: '장소 소개', durationSec: 4, framing: '와이드', sourceType: 'B-roll' },
      ],
      missingFacts: ['촬영 장소의 실제 이름'],
      notes: '데모 러너가 만든 제안입니다',
   });
   return { model: 'fake', authSource: 'none', costUsd: 0, usage: null, turns: 4, finalText: 'ok' };
};
