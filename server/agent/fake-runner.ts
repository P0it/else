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

/** Scout stand-in: searches each chosen platform, reads one transcript, records new videos, flags a direct link it cannot read. */
export const fakeScoutRunner: AgentRunner = async ({ tools, log, signal, prompt }) => {
   const call = async (name: string, args: Record<string, unknown> = {}) => {
      if (signal.aborted) throw new Error('aborted');
      const t = tools.find((x) => x.name === name);
      if (!t) throw new Error(`tool missing: ${name}`);
      return t.handler(args);
   };
   log('info', '에이전트 시작 — 모델 fake (테스트용), 인증 구독');
   const one = /분석할 영상 하나: (\S+)/.exec(prompt)?.[1];
   if (one) {
      await call('read_comments', { url: one }).catch(() => undefined);
      await call('record_reference', { url: one, lane: 'trend', analysis: { signal: '[데모] 담은 영상 신호', audienceHypothesis: '[데모] 가설', creativeNotes: '[데모] 구성', originalityAngle: '[데모] 다른 시선' } });
      return { model: 'fake', authSource: 'none', costUsd: 0, usage: null, turns: 2, finalText: 'ok' };
   }
   const count = Number(/기록할 개수: (\d+)/.exec(prompt)?.[1] ?? 1);
   const platforms = (/플랫폼: (.+)/.exec(prompt)?.[1] ?? '').split(', ');
   const candidates: string[] = [];
   for (const platform of platforms.filter((p) => p === 'youtube' || p === 'tiktok')) {
      const r = JSON.parse(await call('search_videos', { platform, query: '데모' })) as { videos: { url: string; known?: boolean }[] };
      candidates.push(...r.videos.filter((v) => !v.known).map((v) => v.url));
   }
   if (candidates[0]) {
      await call('read_transcript', { url: candidates[0] });
      await call('read_comments', { url: candidates[0] });
      await call('creator_videos', { platform: 'youtube', creatorId: 'UCdemo' }).catch(() => undefined);
   }
   if (candidates.length) await call('reddit_search', { query: '데모', sort: 'top' });
   const lanes = ['trend', 'original', 'experimental'] as const;
   for (const [i, url] of candidates.slice(0, count).entries()) {
      await call('record_reference', {
         url,
         lane: lanes[i % 3],
         analysis: { signal: '[데모] 신호', audienceHypothesis: '[데모] 가설', creativeNotes: '[데모] 첫 3초 질문', originalityAngle: '[데모] 다른 시선' },
      });
   }
   for (const link of prompt.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2))) {
      try {
         await call('video_details', { url: link });
      } catch (e) {
         await call('flag_blocked', { url: link, reason: (e as Error).message });
      }
   }
   return { model: 'fake', authSource: 'none', costUsd: 0, usage: null, turns: 6, finalText: 'ok' };
};

/** Picks the stand-in by agent name, so one fake serves the whole app. */
export const fakeAgentRunner: AgentRunner = (req) => (req.agent.name === 'scout' ? fakeScoutRunner(req) : fakeDirectorRunner(req));
