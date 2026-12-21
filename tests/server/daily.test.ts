// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { fakeAgentRunner } from '../../server/agent/fake-runner';
import { fakeSocialClient, fakeThumbFetcher } from '../../server/social/fake';
import { SocialError, type SocialClient } from '../../server/social/monid';
import { localDay, scheduleDailyRadar, type DailyRepo } from '../../server/radar/daily';
import { xPostsFromOutput } from '../../server/social/normalize';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const boot = async (socialClient: SocialClient = fakeSocialClient) => {
   const root = path.join(ws.dir, 'Videos');
   mkdirSync(root, { recursive: true });
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root], agentRunner: fakeAgentRunner, socialClient, dailySchedule: false, thumbFetcher: fakeThumbFetcher });
};
const req = async (method: 'GET' | 'POST' | 'DELETE', url: string, payload?: unknown) => {
   const r = await app.inject({ method, url, headers, payload: payload as object });
   return { status: r.statusCode, body: r.body ? r.json() : null };
};
const waitStatus = async (jobId: string, ms = 5000) => {
   const t = Date.now();
   for (;;) {
      const j = (await req('GET', `/api/jobs/${jobId}`)).body;
      if (['succeeded', 'failed'].includes(j.status)) return j;
      if (Date.now() - t > ms) throw new Error(`job stuck in ${j.status}`);
      await new Promise((r) => setTimeout(r, 20));
   }
};

beforeEach(() => {
   ws = tempWorkspace();
});
afterEach(async () => {
   await app?.close();
   ws.cleanup();
});

describe('x posts', () => {
   it('keeps only x.com/twitter.com status links in one canonical form; unknown metrics stay null', () => {
      const posts = xPostsFromOutput({
         posts: [
            { url: 'https://twitter.com/a_b/status/123?s=20', text: 't', author: { handle: 'a_b' }, likes: 3, views: null },
            { url: 'https://evil.example/a/status/1' },
            { url: 'http://x.com/a/status/2' },
         ],
      });
      expect(posts).toHaveLength(1);
      expect(posts[0].url).toBe('https://x.com/a_b/status/123');
      expect(posts[0].metrics.find((m) => m.label === '조회수')?.value).toBeNull();
   });
});

describe('daily radar', () => {
   it('manages the watch list with limits and cleans Instagram handles', async () => {
      await boot();
      expect((await req('POST', '/api/radar/daily/run')).status).toBe(400); // nothing to watch yet
      expect((await req('POST', '/api/radar/watch', { kind: 'instagram', value: 'https://www.instagram.com/natgeo/' })).status).toBe(201);
      expect((await req('POST', '/api/radar/watch', { kind: 'instagram', value: 'bad handle!' })).status).toBe(400);
      for (let i = 0; i < 8; i++) expect((await req('POST', '/api/radar/watch', { kind: 'keyword', value: `k${i}` })).status).toBe(201);
      expect((await req('POST', '/api/radar/watch', { kind: 'keyword', value: 'k9' })).status).toBe(409);
      const watch = (await req('GET', '/api/radar/watch')).body.watch;
      expect(watch.find((w: { kind: string }) => w.kind === 'instagram').value).toBe('natgeo');
      expect((await req('DELETE', `/api/radar/watch/${watch[0].id}`)).status).toBe(200);
   });

   it('pulls recent posts for keywords and accounts, drops old ones, and keeps a video in the inbox', async () => {
      await boot();
      await req('POST', '/api/radar/watch', { kind: 'keyword', value: '오늘 철학' });
      await req('POST', '/api/radar/watch', { kind: 'instagram', value: 'demo_ig' });
      const run = await req('POST', '/api/radar/daily/run');
      expect(run.status).toBe(201);
      const job = await waitStatus(run.body.id);
      expect(job.status).toBe('succeeded');
      expect(job.output).toMatchObject({ calls: 4, added: 4, failed: 0 });

      const d = (await req('GET', '/api/radar/daily')).body;
      expect(d.day).toBe(localDay());
      expect(d.items.map((i: { platform: string }) => i.platform).sort()).toEqual(['instagram', 'tiktok', 'x', 'youtube']);
      expect(d.items.some((i: { url: string }) => i.url.includes('demoOLD0001'))).toBe(false); // older than a week
      const x = d.items.find((i: { platform: string }) => i.platform === 'x');
      expect(x.source).toBe('오늘 철학');
      expect(x.creatorName).toBe('데모 계정');
      // thumbnails are local copies served by the app
      for (const i of d.items) expect(i.thumb).toBe(`/api/radar/daily/items/${i.id}/thumb`);
      const img = await app.inject({ method: 'GET', url: x.thumb, headers });
      expect(img.statusCode).toBe(200);
      expect(img.headers['content-type']).toMatch(/^image\/jpeg/);
      expect((await app.inject({ method: 'GET', url: '/api/radar/daily/items/nope/thumb', headers })).statusCode).toBe(404);
      expect(d.items.find((i: { platform: string }) => i.platform === 'youtube').durationSec).toBe(320);
      expect((await req('POST', `/api/radar/daily/items/${x.id}/keep`)).status).toBe(400);

      const tt = d.items.find((i: { platform: string }) => i.platform === 'tiktok');
      const kept = await req('POST', `/api/radar/daily/items/${tt.id}/keep`);
      expect(kept.status).toBe(200);
      expect(kept.body.reference).toMatchObject({ url: tt.url, status: 'new', lane: null, provenance: `daily:${tt.provenance}` });
      expect(kept.body.item.referenceId).toBe(kept.body.reference.id);
      const again = await req('POST', `/api/radar/daily/items/${tt.id}/keep`);
      expect(again.body.alreadyInInbox).toBe(true);
      expect((await req('GET', '/api/scout/references')).body.references).toHaveLength(1);

      // analyze the kept video: the scout fills its analysis in place (no new row), once
      const refId = kept.body.reference.id;
      const an = await req('POST', `/api/scout/references/${refId}/analyze`);
      expect(an.status).toBe(201);
      const aj = await waitStatus(an.body.id);
      expect(aj.status).toBe('succeeded');
      expect(aj.output.recorded).toBe(1);
      const refs = (await req('GET', '/api/scout/references')).body.references;
      expect(refs).toHaveLength(1);
      expect(refs[0]).toMatchObject({ id: refId, lane: 'trend', analysis: { signal: '[데모] 담은 영상 신호' } });
      expect((await req('POST', `/api/scout/references/${refId}/analyze`)).status).toBe(409);
      expect((await req('POST', '/api/scout/references/nope/analyze')).status).toBe(404);
      // the public run endpoint cannot smuggle analyze mode
      const plain = await req('POST', '/api/scout/runs', { topic: 't', platforms: ['youtube'], count: 1, analyzeId: refId });
      expect(plain.status).toBe(201);
      expect(JSON.stringify(plain.body.input ?? {})).not.toContain('analyzeId');
      await waitStatus(plain.body.id);

      // a second pull the same day adds nothing new
      const second = await waitStatus((await req('POST', '/api/radar/daily/run')).body.id);
      expect(second.output.added).toBe(0);
   });

   it('stops early when the free limit is hit and fails when nothing came back', async () => {
      let calls = 0;
      const limited: SocialClient = async () => {
         calls += 1;
         throw new SocialError('Monid 무료 한도에 걸렸습니다', 'RATE_LIMITED');
      };
      await boot(limited);
      await req('POST', '/api/radar/watch', { kind: 'keyword', value: 'a' });
      await req('POST', '/api/radar/watch', { kind: 'keyword', value: 'b' });
      const job = await waitStatus((await req('POST', '/api/radar/daily/run')).body.id);
      expect(job.status).toBe('failed');
      expect(job.error).toMatch(/무료 한도/);
      expect(calls).toBe(1);
   });

   it('schedules one pull per day, only when something is watched', () => {
      const queued: string[] = [];
      let watching = false;
      let ran = false;
      const daily = { watch: () => (watching ? [{ id: '1', kind: 'keyword', value: 'a', createdAt: '' }] : []), hasRunFor: () => ran } as unknown as DailyRepo;
      const stop = scheduleDailyRadar({ daily, enqueue: (d) => queued.push(d), intervalMs: 60_000 });
      expect(queued).toEqual([]);
      stop();
      watching = true;
      scheduleDailyRadar({ daily, enqueue: (d) => queued.push(d), intervalMs: 60_000 })();
      expect(queued).toEqual([localDay()]);
      ran = true;
      scheduleDailyRadar({ daily, enqueue: (d) => queued.push(d), intervalMs: 60_000 })();
      expect(queued).toHaveLength(1);
   });
});
