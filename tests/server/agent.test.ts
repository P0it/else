// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { fakeDirectorRunner } from '../../server/agent/fake-runner';
import { decideToolCall, qualified, type RiskTier } from '../../server/agent/policy';
import { agentEnv } from '../../server/agent/env';
import type { AgentRunner } from '../../server/agent/types';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let root: string;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const boot = async (agentRunner: AgentRunner = fakeDirectorRunner) =>
   (app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root], agentRunner }));
const req = async (method: 'GET' | 'POST', url: string, payload?: unknown) => {
   const r = await app.inject({ method, url, headers, payload: payload as object });
   return { status: r.statusCode, body: r.body ? r.json() : null };
};
const waitStatus = async (jobId: string, statuses: string[], ms = 5000) => {
   const t = Date.now();
   for (;;) {
      const j = (await req('GET', `/api/jobs/${jobId}`)).body;
      if (statuses.includes(j.status)) return j;
      if (Date.now() - t > ms) throw new Error(`job stuck in ${j.status}`);
      await new Promise((r) => setTimeout(r, 20));
   }
};
const newProject = async () => (await req('POST', '/api/projects', { title: '새벽 시장', mode: 'idea', brief: { audience: '도시 산책 좋아하는 사람' } })).body;

beforeEach(async () => {
   ws = tempWorkspace();
   root = path.join(ws.dir, 'Videos');
   mkdirSync(root, { recursive: true });
});
afterEach(async () => {
   await app?.close();
   ws.cleanup();
});

describe('policy and environment', () => {
   const tiers = new Map<string, RiskTier>([
      [qualified('get_project'), 'read'],
      [qualified('propose_director_draft'), 'propose'],
      [qualified('create_shot'), 'write'],
      [qualified('generate_video'), 'paid'],
   ]);
   it('allows only read/propose tools and denies unknown ones', () => {
      expect(decideToolCall('mcp__else__get_project', tiers).allow).toBe(true);
      expect(decideToolCall('mcp__else__propose_director_draft', tiers).allow).toBe(true);
      expect(decideToolCall('mcp__else__create_shot', tiers).allow).toBe(false);
      expect(decideToolCall('mcp__else__generate_video', tiers).allow).toBe(false);
      expect(decideToolCall('Bash', tiers).allow).toBe(false);
      expect(decideToolCall('mcp__other__get_project', tiers).allow).toBe(false);
   });
   it('never passes API keys or enclosing Claude Code session variables to the agent', () => {
      const env = agentEnv({
         PATH: '/bin',
         ANTHROPIC_API_KEY: 'sk-x',
         ANTHROPIC_AUTH_TOKEN: 't',
         ANTHROPIC_BASE_URL: 'http://evil',
         CLAUDE_CODE_USE_BEDROCK: '1',
         CLAUDECODE: '1',
         CLAUDE_CODE_SESSION_ID: 's',
         CLAUDE_CONFIG_DIR: '/home/me/.claude',
         CLAUDE_CODE_OAUTH_TOKEN: 'oauth',
         OPENAI_API_KEY: 'o',
      });
      expect(env).toEqual({ PATH: '/bin', CLAUDE_CONFIG_DIR: '/home/me/.claude', CLAUDE_CODE_OAUTH_TOKEN: 'oauth' });
   });
});

describe('director agent', () => {
   it('proposes without changing the project, waits for the owner, and applies only the chosen parts', async () => {
      await boot();
      const p = await newProject();
      const v1 = (await req('POST', `/api/projects/${p.id}/scripts`, { text: '원래 대본' })).body;
      await req('POST', `/api/scripts/${v1.id}/approve`);
      await req('POST', `/api/projects/${p.id}/shots`, { title: '기존 샷' });

      const job = await req('POST', `/api/projects/${p.id}/agent/director`);
      expect(job.status).toBe(201);
      const waiting = await waitStatus(job.body.id, ['waiting_user', 'failed']);
      expect(waiting.status).toBe('waiting_user');
      expect(waiting.finishedAt).toBeNull();

      // nothing changed yet
      expect((await req('GET', `/api/projects/${p.id}/scripts`)).body.versions).toHaveLength(1);
      expect((await req('GET', `/api/projects/${p.id}/shots`)).body.shots).toHaveLength(1);

      const [prop] = (await req('GET', `/api/projects/${p.id}/agent/proposals`)).body.proposals;
      expect(prop).toMatchObject({ status: 'pending', kind: 'director.draft', jobId: job.body.id });
      expect(prop.payload.shots).toHaveLength(2);
      expect(prop.payload.missingFacts).toEqual(['촬영 장소의 실제 이름']);

      // a second run for the same project is refused while one waits
      expect((await req('POST', `/api/projects/${p.id}/agent/director`)).status).toBe(409);

      // stale hash and empty selection are refused
      expect((await req('POST', `/api/agent/proposals/${prop.id}/apply`, { payloadHash: 'f'.repeat(64), script: true, shotIndexes: [] })).status).toBe(409);
      expect((await req('POST', `/api/agent/proposals/${prop.id}/apply`, { payloadHash: prop.payloadHash, script: false, shotIndexes: [] })).status).toBe(400);
      expect((await req('POST', `/api/agent/proposals/${prop.id}/apply`, { payloadHash: prop.payloadHash, script: false, shotIndexes: [5] })).status).toBe(400);

      const applied = await req('POST', `/api/agent/proposals/${prop.id}/apply`, { payloadHash: prop.payloadHash, script: true, shotIndexes: [1] });
      expect(applied.status).toBe(200);
      expect(applied.body.proposal.status).toBe('applied');

      const scripts = (await req('GET', `/api/projects/${p.id}/scripts`)).body.versions;
      expect(scripts).toHaveLength(2);
      expect(scripts.find((s: { approved: boolean }) => s.approved).text).toBe('원래 대본'); // approval unchanged
      const shots = (await req('GET', `/api/projects/${p.id}/shots`)).body.shots;
      expect(shots.map((s: { title: string }) => s.title)).toEqual(['기존 샷', '[데모] 전경 B-roll']);

      const done = await waitStatus(job.body.id, ['succeeded']);
      expect(done.output.applied.shotIds).toHaveLength(1);
      // deciding twice is refused
      expect((await req('POST', `/api/agent/proposals/${prop.id}/apply`, { payloadHash: prop.payloadHash, script: true, shotIndexes: [] })).status).toBe(409);
      expect((await req('POST', `/api/agent/proposals/${prop.id}/reject`, { payloadHash: prop.payloadHash })).status).toBe(409);
   });

   it('rejecting changes nothing and finishes the job', async () => {
      await boot();
      const p = await newProject();
      const job = (await req('POST', `/api/projects/${p.id}/agent/director`)).body;
      await waitStatus(job.id, ['waiting_user']);
      const [prop] = (await req('GET', `/api/projects/${p.id}/agent/proposals`)).body.proposals;
      expect((await req('POST', `/api/agent/proposals/${prop.id}/reject`, { payloadHash: prop.payloadHash })).status).toBe(200);
      expect((await waitStatus(job.id, ['succeeded'])).output).toMatchObject({ rejected: true });
      expect((await req('GET', `/api/projects/${p.id}/scripts`)).body.versions).toHaveLength(0);
      expect((await req('GET', `/api/projects/${p.id}/shots`)).body.shots).toHaveLength(0);
   });

   it('a waiting proposal survives a restart; canceling the job rejects it', async () => {
      await boot();
      const p = await newProject();
      const job = (await req('POST', `/api/projects/${p.id}/agent/director`)).body;
      await waitStatus(job.id, ['waiting_user']);
      await app.close();
      await boot();
      expect((await req('GET', `/api/jobs/${job.id}`)).body.status).toBe('waiting_user');
      expect((await req('POST', `/api/jobs/${job.id}/cancel`)).body.status).toBe('canceled');
      const [prop] = (await req('GET', `/api/projects/${p.id}/agent/proposals`)).body.proposals;
      expect(prop.status).toBe('rejected');
      expect((await req('POST', `/api/agent/proposals/${prop.id}/apply`, { payloadHash: prop.payloadHash, script: true, shotIndexes: [] })).status).toBe(409);
   });

   it('fails visibly when the agent proposes nothing, or the runner errors (e.g. logged out)', async () => {
      const silent: AgentRunner = async () => ({ model: 'x', authSource: 'none', costUsd: 0, usage: null, turns: 1, finalText: '' });
      await boot(silent);
      const p = await newProject();
      const j1 = (await req('POST', `/api/projects/${p.id}/agent/director`)).body;
      expect((await waitStatus(j1.id, ['failed', 'succeeded', 'waiting_user'])).error).toBe('에이전트가 제안을 내지 않았습니다');
      await app.close();

      await boot(async () => {
         throw new Error('Claude 구독 로그인이 필요합니다');
      });
      const j2 = (await req('POST', `/api/projects/${p.id}/agent/director`)).body;
      const failed = await waitStatus(j2.id, ['failed', 'succeeded', 'waiting_user']);
      expect(failed.status).toBe('failed');
      expect(failed.error).toContain('로그인');
      expect((await req('GET', `/api/projects/${p.id}/agent/proposals`)).body.proposals).toHaveLength(0);
   });

   it('rejects malformed proposals inside the tool so the agent can correct them', async () => {
      const results: string[] = [];
      const runner: AgentRunner = async ({ tools }) => {
         const propose = tools.find((t) => t.name === 'propose_director_draft')!;
         await propose.handler({ script: null, shots: [{ title: '', durationSec: -1, sourceType: '드론' }] }).catch((e: Error) => results.push(e.message));
         results.push(await propose.handler({ script: null, shots: [{ title: '컷', durationSec: 2, sourceType: 'B-roll' }] }));
         await propose.handler({ script: null, shots: [] }).catch((e: Error) => results.push(e.message));
         return { model: 'x', authSource: 'none', costUsd: 0, usage: null, turns: 3, finalText: '' };
      };
      await boot(runner);
      const p = await newProject();
      const job = (await req('POST', `/api/projects/${p.id}/agent/director`)).body;
      await waitStatus(job.id, ['waiting_user']);
      expect(results[0]).toContain('입력 형식 오류');
      expect(results[1]).toContain('샷 1개');
      expect(results[2]).toBe('제안은 한 번만 기록할 수 있습니다');
      const [prop] = (await req('GET', `/api/projects/${p.id}/agent/proposals`)).body.proposals;
      expect(prop.payload.shots).toHaveLength(1);
   });
});
