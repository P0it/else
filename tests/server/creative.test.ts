// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let root: string;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const boot = async () => (app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root] }));
const req = async (method: 'GET' | 'POST' | 'PATCH' | 'DELETE', url: string, payload?: unknown) => {
   const r = await app.inject({ method, url, headers, payload: payload as object });
   return { status: r.statusCode, body: r.body ? r.json() : null };
};

beforeEach(async () => {
   ws = tempWorkspace();
   root = path.join(ws.dir, 'Videos');
   mkdirSync(root, { recursive: true });
   await boot();
});
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

describe('ideas & sources', () => {
   it('creates an idea with unknowns kept unknown, adds a source, and persists across restart', async () => {
      const idea = await req('POST', '/api/ideas', { title: '버스 창문 빗방울', lane: 'original' });
      expect(idea.status).toBe(201);
      expect(idea.body).toMatchObject({ title: '버스 창문 빗방울', lane: 'original', status: 'new', signal: null, commercialEvidence: null });
      const src = await req('POST', `/api/ideas/${idea.body.id}/sources`, {
         title: '메모',
         url: 'https://example.com/a',
         observedAt: '2026-11-28T10:00:00+09:00',
         provenance: '수동 메모',
         metric: { label: '관찰 수', unit: '개' },
      });
      expect(src.status).toBe(201);
      expect(src.body.metric.value).toBeNull();
      await app.close();
      await boot();
      const list = await req('GET', '/api/ideas');
      expect(list.body.ideas).toHaveLength(1);
      expect(list.body.ideas[0].sources).toHaveLength(1);
   });

   it('rejects non-http source URLs and invalid lanes', async () => {
      const idea = await req('POST', '/api/ideas', { title: 'x', lane: 'original' });
      expect((await req('POST', `/api/ideas/${idea.body.id}/sources`, { title: 'x', url: 'javascript:alert(1)', observedAt: '2026-11-28', provenance: 'm' })).status).toBe(400);
      expect((await req('POST', '/api/ideas', { title: 'x', lane: 'viral' })).status).toBe(400);
   });

   it('promoting an idea creates a linked project and keeps the idea', async () => {
      const idea = await req('POST', '/api/ideas', { title: '새벽 시장', lane: 'original', why: '직접 촬영 가능' });
      const p = await req('POST', `/api/ideas/${idea.body.id}/promote`, { mode: 'raw' });
      expect(p.status).toBe(201);
      expect(p.body).toMatchObject({ title: '새벽 시장', mode: 'raw', stage: 'brief', ideaId: idea.body.id });
      const again = (await req('GET', '/api/ideas')).body.ideas[0];
      expect(again.projectId).toBe(p.body.id);
      expect((await req('POST', `/api/ideas/${idea.body.id}/promote`, { mode: 'raw' })).status).toBe(409);
   });
});

describe('projects, scripts, shots', () => {
   let projectId: string;
   beforeEach(async () => {
      projectId = (await req('POST', '/api/projects', { title: '비 오는 도시', mode: 'raw' })).body.id;
   });

   it('updates brief fields and stage', async () => {
      const r = await req('PATCH', `/api/projects/${projectId}`, { stage: 'script', brief: { audience: '글로벌', mood: '고요' } });
      expect(r.status).toBe(200);
      expect(r.body.stage).toBe('script');
      expect(r.body.brief).toMatchObject({ audience: '글로벌', mood: '고요' });
   });

   it('keeps the approved script version when a newer version is written', async () => {
      const v1 = (await req('POST', `/api/projects/${projectId}/scripts`, { text: 'v1 text', note: '초안' })).body;
      expect(v1.number).toBe(1);
      await req('POST', `/api/scripts/${v1.id}/approve`);
      const v2 = (await req('POST', `/api/projects/${projectId}/scripts`, { text: 'v2 text', parentId: v1.id })).body;
      expect(v2.number).toBe(2);
      const list = (await req('GET', `/api/projects/${projectId}/scripts`)).body.versions;
      expect(list.find((v: { id: string }) => v.id === v1.id)).toMatchObject({ approved: true, text: 'v1 text' });
      expect(list.find((v: { id: string }) => v.id === v2.id)).toMatchObject({ approved: false, parentId: v1.id });
      await req('POST', `/api/scripts/${v2.id}/approve`);
      const after = (await req('GET', `/api/projects/${projectId}/scripts`)).body.versions;
      expect(after.filter((v: { approved: boolean }) => v.approved).map((v: { id: string }) => v.id)).toEqual([v2.id]);
   });

   it('reorders shots and persists the order', async () => {
      const a = (await req('POST', `/api/projects/${projectId}/shots`, { title: 'A', durationSec: 6 })).body;
      const b = (await req('POST', `/api/projects/${projectId}/shots`, { title: 'B', durationSec: 5 })).body;
      const c = (await req('POST', `/api/projects/${projectId}/shots`, { title: 'C', durationSec: 7 })).body;
      expect((await req('POST', `/api/projects/${projectId}/shots/reorder`, { ids: [b.id, a.id, c.id] })).status).toBe(200);
      await app.close();
      await boot();
      const shots = (await req('GET', `/api/projects/${projectId}/shots`)).body.shots;
      expect(shots.map((s: { title: string }) => s.title)).toEqual(['B', 'A', 'C']);
      expect((await req('POST', `/api/projects/${projectId}/shots/reorder`, { ids: [a.id, b.id] })).status).toBe(400); // must include every shot exactly once
   });

   it('editing one shot does not overwrite others', async () => {
      const a = (await req('POST', `/api/projects/${projectId}/shots`, { title: 'A', prompt: 'pa' })).body;
      const b = (await req('POST', `/api/projects/${projectId}/shots`, { title: 'B', prompt: 'pb' })).body;
      await req('PATCH', `/api/shots/${a.id}`, { prompt: 'pa2', framing: '와이드' });
      const shots = (await req('GET', `/api/projects/${projectId}/shots`)).body.shots;
      expect(shots.find((s: { id: string }) => s.id === a.id)).toMatchObject({ prompt: 'pa2', framing: '와이드' });
      expect(shots.find((s: { id: string }) => s.id === b.id)).toMatchObject({ prompt: 'pb' });
   });

   it('attaching candidates never approves; approval is explicit and recorded on the shot', async () => {
      const shot = (await req('POST', `/api/projects/${projectId}/shots`, { title: 'S', sourceType: '생성형', prompt: 'p' })).body;
      const c1 = (await req('POST', `/api/shots/${shot.id}/candidates`, { provider: 'Kling · 수동', prompt: 'p' })).body;
      await req('POST', `/api/shots/${shot.id}/candidates`, { provider: 'Runway · 수동', prompt: 'p' });
      let s = (await req('GET', `/api/projects/${projectId}/shots`)).body.shots[0];
      expect(s.candidates).toHaveLength(2);
      expect(s.approvedCandidateId).toBeNull();
      expect(s.status).toBe('imported');
      expect((await req('POST', `/api/shots/${shot.id}/approve`, { candidateId: c1.id })).status).toBe(200);
      s = (await req('GET', `/api/projects/${projectId}/shots`)).body.shots[0];
      expect(s).toMatchObject({ approvedCandidateId: c1.id, status: 'approved' });
      expect(c1.cost).toBeNull();
   });

   it('linking and unlinking an asset never touches the original file', async () => {
      copyFileSync('public/demo-media/rain-city.jpg', path.join(root, 'still.jpg'));
      const imp = await req('POST', '/api/assets/import', { paths: [path.join(root, 'still.jpg')] });
      for (let i = 0; i < 200; i++) {
         const j = (await req('GET', `/api/jobs/${imp.body.jobId}`)).body;
         if (j.status === 'succeeded') break;
         await new Promise((r) => setTimeout(r, 50));
      }
      const asset = (await req('GET', '/api/assets')).body.assets[0];
      expect((await req('POST', `/api/projects/${projectId}/assets`, { assetId: asset.id })).status).toBe(201);
      expect((await req('GET', `/api/projects/${projectId}`)).body.assets.map((a: { id: string }) => a.id)).toEqual([asset.id]);
      expect((await req('DELETE', `/api/projects/${projectId}/assets/${asset.id}`)).status).toBe(200);
      expect((await req('GET', `/api/projects/${projectId}`)).body.assets).toEqual([]);
      expect((await req('GET', '/api/assets')).body.assets).toHaveLength(1);
      expect(existsSync(path.join(root, 'still.jpg'))).toBe(true);
   });

   it('returns 404 for unknown projects', async () => {
      expect((await req('GET', '/api/projects/00000000-0000-4000-8000-000000000000')).status).toBe(404);
   });
});
