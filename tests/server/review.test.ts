// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { locateTool } from '../../server/tools';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let fixtures: ReturnType<typeof tempWorkspace>;
let root: string;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
const ffmpeg = locateTool('ffmpeg')!;
const ALL = { quality: true, identity: true, rights: true, facts: true, disclosure: true };

const req = async (method: 'GET' | 'POST' | 'DELETE' | 'PATCH', url: string, payload?: unknown) => {
   const r = await app.inject({ method, url, headers, payload: payload as object });
   return { status: r.statusCode, body: r.body ? r.json() : null };
};
async function waitJob(id: string, ms = 60000) {
   const t = Date.now();
   for (;;) {
      const j = (await req('GET', `/api/jobs/${id}`)).body;
      if (['succeeded', 'failed', 'canceled'].includes(j.status)) return j;
      if (Date.now() - t > ms) throw new Error('job timeout ' + JSON.stringify(j));
      await new Promise((r) => setTimeout(r, 100));
   }
}

let projectId: string;
let assetId: string;
let render: { id: string; file: string; editVersionId: string; durationSec: number };

beforeAll(() => {
   fixtures = tempWorkspace('else-review-fixtures-');
   execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=640x360:r=25:d=2', '-f', 'lavfi', '-i', 'sine=f=440:d=2', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(fixtures.dir, 'tone.mp4')]);
}, 60000);
afterAll(() => fixtures.cleanup());

beforeEach(async () => {
   ws = tempWorkspace();
   root = path.join(ws.dir, 'Videos');
   mkdirSync(path.join(root, 'out'), { recursive: true });
   copyFileSync(path.join(fixtures.dir, 'tone.mp4'), path.join(root, 'tone.mp4'));
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root] });
   const imp = await req('POST', '/api/assets/import', { paths: [path.join(root, 'tone.mp4')] });
   expect((await waitJob(imp.body.jobId)).status).toBe('succeeded');
   assetId = (await req('GET', '/api/assets')).body.assets[0].id;
   projectId = (await req('POST', '/api/projects', { title: '리뷰: 테스트?', mode: 'idea' })).body.id;
   // a generated shot whose approved candidate is the clip, with a recorded cost
   const shot = (await req('POST', `/api/projects/${projectId}/shots`, { title: '오프닝', prompt: 'neon street at night', sourceType: '생성형' })).body;
   const cand = (await req('POST', `/api/shots/${shot.id}/candidates`, { provider: 'Kling · 수동', assetId, prompt: 'neon street at night', cost: { amount: 0.5, currency: 'USD' } })).body;
   await req('POST', `/api/shots/${shot.id}/candidates`, { provider: 'Runway · 수동', prompt: 'take 2' }); // attempt without a recorded cost
   await req('POST', `/api/shots/${shot.id}/approve`, { candidateId: cand.id });
   const v = (await req('POST', `/api/projects/${projectId}/edits`, { clips: [{ id: 'c1', assetId, inSec: 0, outSec: 1.5 }] })).body;
   const job = (await req('POST', `/api/projects/${projectId}/renders`, { editVersionId: v.id, preset: '16:9-720', fit: 'contain' })).body;
   expect((await waitJob(job.jobId)).status).toBe('succeeded');
   render = (await req('GET', `/api/projects/${projectId}/renders`)).body.renders[0];
}, 60000);
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

const exportTo = async (target: string) => {
   const r = await req('POST', `/api/projects/${projectId}/exports`, { renderId: render.id, target });
   return r.status === 201 ? { status: r.status, job: await waitJob(r.body.jobId) } : { status: r.status, body: r.body };
};

describe('review notes', () => {
   it('adds timecoded notes in time order, rejects positions past the end, deletes', async () => {
      await req('POST', `/api/renders/${render.id}/notes`, { atSec: 1.2, text: '컷이 빠르다' });
      const first = (await req('POST', `/api/renders/${render.id}/notes`, { atSec: 0.3, text: '첫 프레임 어둡다' })).body;
      expect((await req('POST', `/api/renders/${render.id}/notes`, { atSec: 9, text: '끝 넘음' })).status).toBe(400);
      expect((await req('POST', `/api/renders/${render.id}/notes`, { atSec: 1, text: '  ' })).status).toBe(400);
      const notes = (await req('GET', `/api/renders/${render.id}/notes`)).body.notes;
      expect(notes.map((n: { text: string }) => n.text)).toEqual(['첫 프레임 어둡다', '컷이 빠르다']);
      expect((await req('DELETE', `/api/notes/${first.id}`)).status).toBe(200);
      expect((await req('GET', `/api/renders/${render.id}/notes`)).body.notes).toHaveLength(1);
   });
});

describe('approval', () => {
   it('needs every review item; a newer edit version flags reapproval; approval can be revoked', async () => {
      const partial = await req('POST', `/api/renders/${render.id}/approve`, { checklist: { ...ALL, rights: false } });
      expect(partial.status).toBe(400);
      expect(partial.body.code).toBe('CHECKLIST_INCOMPLETE');

      const ok = await req('POST', `/api/renders/${render.id}/approve`, { checklist: ALL, note: '좋음' });
      expect(ok.body).toMatchObject({ approval: { checklist: ALL, note: '좋음' }, needsReapproval: false });
      expect(ok.body.approvedAt).toBeTruthy();

      await req('POST', `/api/projects/${projectId}/edits`, { clips: [{ id: 'c1', assetId, inSec: 0, outSec: 1 }] });
      const after = (await req('GET', `/api/projects/${projectId}/renders`)).body.renders[0];
      expect(after.needsReapproval).toBe(true);

      const revoked = await req('DELETE', `/api/renders/${render.id}/approval`);
      expect(revoked.body).toMatchObject({ approvedAt: null, approval: null, needsReapproval: false });
   });
});

describe('export', { timeout: 60000 }, () => {
   it('refuses an unapproved render', async () => {
      const r = await exportTo('workspace');
      expect(r.status).toBe(409);
      expect(r.body.code).toBe('NOT_APPROVED');
   });

   it('copies the approved render into a new folder with a verified file and a manifest; never overwrites', async () => {
      await req('POST', `/api/renders/${render.id}/approve`, { checklist: ALL });
      const renderFile = path.join(ws.dir, 'ws', 'renders', render.file);
      const renderHash = sha(renderFile);

      const { job } = (await exportTo('workspace')) as { job: { status: string; error: string; output: { folder: string; files: string[] } } };
      expect(job.status, job.error).toBe('succeeded');
      const folder = job.output.folder;
      expect(path.dirname(folder)).toBe(path.join(ws.dir, 'ws', 'exports'));
      expect(path.basename(folder)).not.toMatch(/[:?]/);
      const video = path.join(folder, job.output.files[0]);
      expect(sha(video)).toBe(renderHash);
      expect(sha(renderFile)).toBe(renderHash); // render untouched

      const m = JSON.parse(readFileSync(path.join(folder, 'manifest.json'), 'utf8'));
      expect(m.format).toBe('else.export/v1');
      expect(m.approval).toMatchObject({ checklist: ALL, coversLatestEdit: true });
      expect(m.render).toMatchObject({ id: render.id, preset: '16:9-720', width: 1280, height: 720 });
      expect(m.editVersion.clips[0]).toMatchObject({ order: 1, inSec: 0, outSec: 1.5, source: { assetId, name: 'tone.mp4', sha256: sha(path.join(root, 'tone.mp4')) } });
      expect(m.editVersion.clips[0].shots[0]).toMatchObject({ shot: '오프닝', provider: 'Kling · 수동', prompt: 'neon street at night', cost: { amount: 0.5, currency: 'USD' } });
      expect(m.costs).toMatchObject({ recordedTotals: { USD: 0.5 }, recordedCandidates: 1, unrecordedCandidates: 1 });
      expect(m.tools.ffmpeg).toMatch(/^\d+\./);
      expect(m.files[0]).toMatchObject({ sha256: renderHash, width: 1280, height: 720, audioCodec: 'aac' });

      await new Promise((r) => setTimeout(r, 1100)); // folder names carry a seconds timestamp
      const second = (await exportTo('workspace')) as { job: { status: string; output: { folder: string } } };
      expect(second.job.status).toBe('succeeded');
      expect(second.job.output.folder).not.toBe(folder);
      expect(sha(video)).toBe(renderHash);
      const { exports } = (await req('GET', `/api/projects/${projectId}/exports`)).body;
      expect(exports).toHaveLength(2);
      expect(exports[0]).toMatchObject({ renderId: render.id, editVersionId: render.editVersionId, sha256: renderHash });
   });

   it('exports into a folder inside an approved root; rejects folders outside roots and files', async () => {
      await req('POST', `/api/renders/${render.id}/approve`, { checklist: ALL });
      const inside = (await exportTo(path.join(root, 'out'))) as { job: { status: string; output: { folder: string } } };
      expect(inside.job.status).toBe('succeeded');
      expect(path.dirname(inside.job.output.folder)).toBe(path.join(root, 'out'));

      const outside = await exportTo(ws.dir);
      expect(outside.status).toBe(400);
      expect(outside.body.code).toBe('OUTSIDE_ROOT');
      writeFileSync(path.join(root, 'out', 'a.txt'), 'x');
      expect((await exportTo(path.join(root, 'out', 'a.txt'))).status).toBe(400);
   });

   it('a failed export leaves the target folder exactly as it was', async () => {
      await req('POST', `/api/renders/${render.id}/approve`, { checklist: ALL });
      writeFileSync(path.join(root, 'out', 'keep.txt'), 'owner file');
      rmSync(path.join(ws.dir, 'ws', 'renders', render.file)); // render file lost
      const r = (await exportTo(path.join(root, 'out'))) as { job: { status: string; error: string } };
      expect(r.job.status).toBe('failed');
      expect(r.job.error).toMatch(/렌더 파일이 작업 폴더에 없습니다/);
      expect(readdirSync(path.join(root, 'out'))).toEqual(['keep.txt']);
      expect(existsSync(path.join(root, 'out', 'keep.txt'))).toBe(true);
   });
});
