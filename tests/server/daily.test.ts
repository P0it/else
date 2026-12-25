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
import { fakeTrendsFetcher, parseTrendsRss, type TrendsFetcher } from '../../server/radar/trends';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const noTrends: TrendsFetcher = async () => [];
const boot = async (socialClient: SocialClient = fakeSocialClient, trendsFetcher: TrendsFetcher = noTrends) => {
   const root = path.join(ws.dir, 'Videos');
   mkdirSync(root, { recursive: true });
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root], agentRunner: fakeAgentRunner, socialClient, dailySchedule: false, thumbFetcher: fakeThumbFetcher, trendsFetcher });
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

   it('schedules one pull per day, even with nothing watched (trends need no list)', () => {
      const queued: string[] = [];
      let ran = false;
      const daily = { watch: () => [], hasRunFor: () => ran } as unknown as DailyRepo;
      scheduleDailyRadar({ daily, enqueue: (d) => queued.push(d), intervalMs: 60_000 })();
      expect(queued).toEqual([localDay()]);
      ran = true;
      scheduleDailyRadar({ daily, enqueue: (d) => queued.push(d), intervalMs: 60_000 })();
      expect(queued).toHaveLength(1);
   });

   it('fills the feed from today\'s topics with nothing watched, and records why each row is there', async () => {
      await boot(fakeSocialClient, fakeTrendsFetcher);
      const job = await waitStatus((await req('POST', '/api/radar/daily/run')).body.id);
      expect(job.status).toBe('succeeded');
      expect(job.output).toMatchObject({ topics: 2, calls: 4, failed: 0, trendError: null });
      const d = (await req('GET', '/api/radar/daily')).body;
      expect(d.trends.map((t: { topic: string }) => t.topic)).toEqual(['[데모] 오늘 첫눈', '[데모] 오늘 연말 선물']);
      expect(d.trends[0]).toMatchObject({ rank: 1, traffic: '2000+', provenance: 'google-trends:rss:KR', news: [{ source: '데모 뉴스' }] });
      expect(d.items.length).toBeGreaterThan(0);
      for (const i of d.items) expect(i.origin).toBe('trend');
      expect(d.items[0].source).toBe('[데모] 오늘 첫눈');
      // a second pull the same day keeps one list of topics
      await waitStatus((await req('POST', '/api/radar/daily/run')).body.id);
      expect((await req('GET', '/api/radar/daily')).body.trends).toHaveLength(2);
   });

   it('keeps going without trends when Google Trends fails, and fails only when nothing else was asked', async () => {
      const broken: TrendsFetcher = async () => {
         throw new Error('응답 503');
      };
      await boot(fakeSocialClient, broken);
      const failed = await waitStatus((await req('POST', '/api/radar/daily/run')).body.id);
      expect(failed.status).toBe('failed');
      expect(failed.error).toMatch(/Google 트렌드.*503/);
      await req('POST', '/api/radar/watch', { kind: 'keyword', value: '오늘 철학' });
      const ok = await waitStatus((await req('POST', '/api/radar/daily/run')).body.id);
      expect(ok.status).toBe('succeeded');
      expect(ok.output.trendError).toMatch(/503/);
      const items = (await req('GET', '/api/radar/daily')).body.items;
      expect(items.every((i: { origin: string }) => i.origin === 'keyword')).toBe(true);
   });

   it('parses the trends RSS: entities decoded, only https links, malformed items skipped', () => {
      const xml = `<rss><channel>
         <item><title>A &amp; B</title><ht:approx_traffic>200+</ht:approx_traffic><pubDate>Thu, 24 Dec 2026 21:50:00 -0800</pubDate>
           <ht:picture>http://insecure.example/p.jpg</ht:picture>
           <ht:news_item><ht:news_item_title>뉴스 &quot;1&quot;</ht:news_item_title><ht:news_item_url>https://news.example/1</ht:news_item_url><ht:news_item_source>S</ht:news_item_source></ht:news_item>
           <ht:news_item><ht:news_item_title>javascript</ht:news_item_title><ht:news_item_url>javascript:alert(1)</ht:news_item_url></ht:news_item>
         </item>
         <item><description>no title</description></item>
         <item><title>&#xD55C;&#44544;</title></item>
      </channel></rss>`;
      const t = parseTrendsRss(xml);
      expect(t.map((x) => x.topic)).toEqual(['A & B', '한글']);
      expect(t[0]).toMatchObject({ traffic: '200+', pictureUrl: null, news: [{ title: '뉴스 "1"', url: 'https://news.example/1', source: 'S' }], publishedAt: '2026-12-25T05:50:00.000Z' });
      expect(t[1]).toMatchObject({ traffic: null, news: [], publishedAt: null });
   });

   it('makes a project from a feed video: reference in the brief, transcript read once, director draft started', async () => {
      await boot();
      await req('POST', '/api/radar/watch', { kind: 'keyword', value: '오늘 철학' });
      await waitStatus((await req('POST', '/api/radar/daily/run')).body.id);
      const items = (await req('GET', '/api/radar/daily')).body.items as { id: string; platform: string; url: string }[];
      const tt = items.find((i) => i.platform === 'tiktok')!;
      const x = items.find((i) => i.platform === 'x')!;

      expect((await req('POST', `/api/radar/daily/items/${tt.id}/make`, { mode: 'copy' })).status).toBe(400);
      expect((await req('POST', `/api/radar/daily/items/${x.id}/make`, { mode: 'footage' })).status).toBe(400);
      expect((await req('POST', '/api/radar/daily/items/nope/make', { mode: 'footage' })).status).toBe(404);

      const footage = await req('POST', `/api/radar/daily/items/${tt.id}/make`, { mode: 'footage' });
      expect(footage.status).toBe(201);
      expect(footage.body.transcript).toBe(true);
      expect(footage.body.project).toMatchObject({ mode: 'raw', stage: 'edit', format: '9:16 · 31초', brief: { format: '세로 9:16 숏폼', length: '약 31초 (레퍼런스와 비슷하게)', language: '한국어' } });
      expect(footage.body.project.title).toMatch(/— 내 버전$/);
      expect(footage.body.project.brief.reference).toContain(tt.url);
      expect(footage.body.project.brief.reference).toContain('대본 앞부분: [데모]');
      expect(footage.body.project.brief.reference).toContain('직접 찍은 영상');
      const job = (await req('GET', `/api/jobs/${footage.body.jobId}`)).body;
      expect(job).toMatchObject({ type: 'agent.director', input: { projectId: footage.body.project.id } });

      const gen = await req('POST', `/api/radar/daily/items/${tt.id}/make`, { mode: 'generate' });
      expect(gen.body.project).toMatchObject({ mode: 'idea', stage: 'script', nextStep: 'AI 초안 검토' });
      expect(gen.body.project.brief.reference).toContain('생성형');
   });

   it('makes the project without a transcript when it cannot be read', async () => {
      const noTranscript: SocialClient = async (endpoint, input, signal) => {
         if (endpoint.endsWith('/transcript')) throw new SocialError('결과가 없습니다', 'NOT_FOUND');
         return fakeSocialClient(endpoint, input, signal);
      };
      await boot(noTranscript);
      await req('POST', '/api/radar/watch', { kind: 'keyword', value: '오늘 철학' });
      await waitStatus((await req('POST', '/api/radar/daily/run')).body.id);
      const yt = (await req('GET', '/api/radar/daily')).body.items.find((i: { platform: string }) => i.platform === 'youtube');
      const r = await req('POST', `/api/radar/daily/items/${yt.id}/make`, { mode: 'footage' });
      expect(r.status).toBe(201);
      expect(r.body.transcript).toBe(false);
      expect(r.body.project.brief.reference).toContain('대본: 읽지 못함');
      expect(r.body.project.brief.format).toBe('가로 16:9'); // 320 s YouTube video
   });
});
