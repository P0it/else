// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { fakeAgentRunner } from '../../server/agent/fake-runner';
import { decideToolCall, qualified, type RiskTier } from '../../server/agent/policy';
import { interpretCliResult, SocialError, type SocialClient } from '../../server/social/monid';
import { fakeSocialClient } from '../../server/social/fake';
import { commentsFromOutput, normalizeVideoUrl, redditPostsFromOutput, videosFromOutput } from '../../server/social/normalize';
import type { AgentRunner } from '../../server/agent/types';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const boot = async (agentRunner: AgentRunner = fakeAgentRunner, socialClient: SocialClient = fakeSocialClient) => {
   const root = path.join(ws.dir, 'Videos');
   mkdirSync(root, { recursive: true });
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root], agentRunner, socialClient });
};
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
const run = async (body: Record<string, unknown>) => {
   const r = await req('POST', '/api/scout/runs', { topic: '새벽 산책', platforms: ['youtube', 'tiktok'], count: 3, ...body });
   expect(r.status).toBe(201);
   return waitStatus(r.body.id, ['succeeded', 'failed']);
};

beforeEach(() => {
   ws = tempWorkspace();
});
afterEach(async () => {
   await app?.close();
   ws.cleanup();
});

describe('policy', () => {
   const tiers = new Map<string, RiskTier>([
      [qualified('search_videos'), 'browse'],
      [qualified('record_reference'), 'propose'],
      [qualified('buy'), 'paid'],
   ]);
   it('allows browse only for agents that list it, and never paid tools', () => {
      expect(decideToolCall(qualified('search_videos'), tiers).allow).toBe(false);
      expect(decideToolCall(qualified('search_videos'), tiers, ['browse', 'propose']).allow).toBe(true);
      expect(decideToolCall(qualified('buy'), tiers, ['browse', 'paid' as RiskTier]).allow).toBe(false);
   });
});

describe('url normalization and Monid output', () => {
   it('gives one canonical form per video and rejects other sites', () => {
      expect(normalizeVideoUrl('https://youtu.be/w5ERmmI17kg?si=x')?.url).toBe('https://www.youtube.com/watch?v=w5ERmmI17kg');
      expect(normalizeVideoUrl('https://m.youtube.com/shorts/w5ERmmI17kg')?.url).toBe('https://www.youtube.com/watch?v=w5ERmmI17kg');
      expect(normalizeVideoUrl('https://www.tiktok.com/@a.b/video/123?is_from_webapp=1')?.url).toBe('https://www.tiktok.com/@a.b/video/123');
      expect(normalizeVideoUrl('https://www.instagram.com/someone/reel/AbC_1/?igsh=1')?.url).toBe('https://www.instagram.com/reel/AbC_1/');
      expect(normalizeVideoUrl('http://127.0.0.1:5174/api')).toBeNull();
      expect(normalizeVideoUrl('file:///etc/passwd')).toBeNull();
   });
   it('keeps missing metrics unknown (null), not zero', () => {
      const [v] = videosFromOutput({ videos: [{ url: 'https://www.youtube.com/watch?v=w5ERmmI17kg', title: 't', channel: { name: 'c' }, views: 5, likes: null }] }, 'youtube');
      expect(v.metrics.find((m) => m.label === '좋아요')?.value).toBeNull();
      expect(v.metrics.find((m) => m.label === '댓글')?.value).toBeNull();
      expect(v.metrics.find((m) => m.label === '조회수')).toEqual({ label: '조회수', value: 5, unit: '회' });
   });
   it('reads comments (unknown likes stay null) and Reddit posts, and exposes the creator id the creator tools take', () => {
      const c = commentsFromOutput({ comments: [{ text: '  좋아요\n정말 ', likes: 3 }, { text: '', likes: 1 }, { text: 'x', likes: 'n/a' }] });
      expect(c).toEqual([
         { text: '좋아요 정말', likes: 3, postedAt: null },
         { text: 'x', likes: null, postedAt: null },
      ]);
      const posts = redditPostsFromOutput({ posts: [{ url: 'https://www.reddit.com/r/a/comments/1/x/', title: 't', subreddit: 'a', likes: 5, comments: null }, { url: 'https://evil.example/x', title: 'no' }] });
      expect(posts).toHaveLength(1);
      expect(posts[0]).toMatchObject({ subreddit: 'a', score: 5, comments: null });
      const [yt] = videosFromOutput({ videos: [{ url: 'https://www.youtube.com/watch?v=w5ERmmI17kg', channel: { id: 'UCx', handle: 'h' } }] }, 'youtube');
      expect(yt.creatorId).toBe('UCx');
      const [tt] = videosFromOutput({ videos: [{ url: 'https://www.tiktok.com/@abc/video/1', author: { handle: 'abc' } }] }, 'tiktok');
      expect(tt.creatorId).toBe('abc');
   });
   it('turns CLI errors and paid runs into readable failures', () => {
      const ok = JSON.stringify({ runId: 'r', status: 'COMPLETED', providerResponse: { httpStatus: 200 }, cost: { value: 0 }, output: { videos: [] } });
      expect(interpretCliResult('/free/youtube/search', ok, true).output).toEqual({ videos: [] });
      const paid = JSON.stringify({ status: 'COMPLETED', providerResponse: { httpStatus: 200 }, cost: { value: 0.01 } });
      expect(() => interpretCliResult('/free/youtube/search', paid, true)).toThrow(/무료가 아닌/);
      const nokey = JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'No active API key.' } });
      expect(() => interpretCliResult('/free/youtube/search', nokey, false)).toThrow(/monid keys add/);
      const missing = JSON.stringify({ status: 'COMPLETED', providerResponse: { httpStatus: 404 }, cost: { value: 0 } });
      expect(() => interpretCliResult('/free/youtube/search', missing, false)).toThrow(SocialError);
   });
});

describe('scout job and inbox', () => {
   it('records observed videos with server-side metrics, flags unreadable links, and never repeats a URL', async () => {
      await boot();
      const job = await run({ links: ['https://www.instagram.com/reel/AbC_1/'], platforms: ['youtube', 'tiktok', 'instagram'] });
      expect(job.status).toBe('succeeded');
      expect(job.output).toMatchObject({ recorded: 3, flagged: 1 });
      const refs = (await req('GET', '/api/scout/references')).body.references;
      expect(refs).toHaveLength(4);
      const yt = refs.find((r: { url: string }) => r.url === 'https://www.youtube.com/watch?v=demoAAAAAA1');
      expect(yt.metrics.find((m: { label: string }) => m.label === '조회수')).toEqual({ label: '조회수', value: 37602, unit: '회' });
      expect(yt.provenance).toBe('monid:sft/free/youtube/search');
      expect(yt.transcriptExcerpt).toContain('[데모]');
      expect(yt.comments).toEqual([
         { text: '[데모] 저도 새벽에 걸으면 생각이 정리돼요', likes: 59, postedAt: '2026-11-20T00:00:00.000Z' },
         { text: '[데모] 어디인지 알려주세요', likes: null, postedAt: null },
      ]);
      expect(refs.find((r: { platform: string }) => r.platform === 'tiktok').comments).toBeNull();
      expect(yt.analysis.signal).toBe('[데모] 신호');
      const tt = refs.find((r: { platform: string }) => r.platform === 'tiktok');
      expect(tt.url).toBe('https://www.tiktok.com/@demo_user/video/7712820906669690119');
      const flagged = refs.find((r: { status: string }) => r.status === 'needs_human');
      expect(flagged.blockedReason).toMatch(/Instagram/);

      // a second run finds nothing new: every search result is already known
      const again = await run({});
      expect(again.status).toBe('failed');
      expect(again.error).toMatch(/하나도 기록하지/);
      expect((await req('GET', '/api/scout/references')).body.references).toHaveLength(4);
   });

   it('rejects a record of a video the run never saw, and anything past the requested count', async () => {
      const results: string[] = [];
      const runner: AgentRunner = async ({ tools }) => {
         const t = (n: string) => tools.find((x) => x.name === n)!;
         const analysis = { signal: 's', audienceHypothesis: 'a', creativeNotes: 'c', originalityAngle: 'o' };
         for (const url of ['https://www.youtube.com/watch?v=zzzzzzzzzzz']) {
            await t('record_reference').handler({ url, lane: 'trend', analysis }).catch((e: Error) => results.push(e.message));
         }
         await t('search_videos').handler({ platform: 'youtube', query: 'x' });
         results.push(await t('record_reference').handler({ url: 'https://youtu.be/demoAAAAAA1', lane: 'trend', analysis }));
         await t('record_reference').handler({ url: 'https://www.youtube.com/shorts/demoAAAAAA2', lane: 'original', analysis }).catch((e: Error) => results.push(e.message));
         await t('search_videos').handler({ platform: 'tiktok', query: 'x' }).catch((e: Error) => results.push(e.message));
         return { model: 'fake', authSource: 'none', costUsd: 0, usage: null, turns: 1, finalText: '' };
      };
      await boot(runner);
      const job = await run({ count: 1, platforms: ['youtube'] });
      expect(job.status).toBe('succeeded');
      expect(results[0]).toMatch(/이번 실행에서 도구로 본 영상만/);
      expect(results[1]).toMatch(/기록했습니다/);
      expect(results[2]).toMatch(/요청 개수/);
      expect(results[3]).toMatch(/고르지 않은 플랫폼/);
   });

   it('links a reference to an idea as a source, creates a new idea without payment evidence, and discards', async () => {
      await boot();
      await run({});
      const refs = (await req('GET', '/api/scout/references?status=new')).body.references;
      expect(refs).toHaveLength(3);
      const idea = (await req('POST', '/api/ideas', { title: '산책', lane: 'original' })).body;

      const linked = await req('POST', `/api/scout/references/${refs[0].id}/link`, { ideaId: idea.id });
      expect(linked.status).toBe(200);
      expect(linked.body.reference.status).toBe('kept');
      expect(linked.body.source).toMatchObject({ url: refs[0].url, provenance: `scout:${refs[0].provenance}` });
      expect((await req('POST', `/api/scout/references/${refs[0].id}/discard`)).status).toBe(409);

      const created = await req('POST', `/api/scout/references/${refs[1].id}/new-idea`, { title: '새 아이디어', lane: 'trend', signal: refs[1].analysis.signal });
      expect(created.status).toBe(201);
      expect(created.body.idea.commercialEvidence).toBeNull();
      expect(created.body.idea.sources).toHaveLength(1);
      expect(created.body.reference.ideaId).toBe(created.body.idea.id);

      const discarded = await req('POST', `/api/scout/references/${refs[2].id}/discard`);
      expect(discarded.body.reference.status).toBe('discarded');
      expect((await req('GET', '/api/scout/references?status=new')).body.references).toHaveLength(0);
   });

   it('rejects bad input and a second concurrent run; a source outage fails the job with its message', async () => {
      const down: SocialClient = async () => {
         throw new SocialError('Monid 무료 한도에 걸렸습니다', 'RATE_LIMITED');
      };
      let release!: () => void;
      const gate = new Promise<void>((r) => (release = r));
      const runner: AgentRunner = async (r) => {
         await gate;
         return fakeAgentRunner(r);
      };
      await boot(runner, down);
      expect((await req('POST', '/api/scout/runs', { topic: '', platforms: [], count: 0 })).status).toBe(400);
      expect((await req('POST', '/api/scout/runs', { topic: 'x', platforms: ['facebook'], count: 1 })).status).toBe(400);
      const first = await req('POST', '/api/scout/runs', { topic: 'x', platforms: ['youtube'], count: 1 });
      expect(first.status).toBe(201);
      expect((await req('POST', '/api/scout/runs', { topic: 'y', platforms: ['youtube'], count: 1 })).status).toBe(409);
      release();
      const job = await waitStatus(first.body.id, ['succeeded', 'failed']);
      expect(job.status).toBe('failed');
      expect(job.events.some((e: { message: string }) => /무료 한도/.test(e.message))).toBe(true);
   });
});
