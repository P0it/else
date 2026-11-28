// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let root: string;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');

async function waitJob(id: string, ms = 30000) {
   const t = Date.now();
   for (;;) {
      const j = (await app.inject({ method: 'GET', url: `/api/jobs/${id}`, headers })).json();
      if (['succeeded', 'failed', 'canceled'].includes(j.status)) return j;
      if (Date.now() - t > ms) throw new Error('job timeout ' + JSON.stringify(j));
      await new Promise((r) => setTimeout(r, 100));
   }
}
async function importPaths(paths: string[]) {
   const r = await app.inject({ method: 'POST', url: '/api/assets/import', headers, payload: { paths } });
   expect(r.statusCode, r.body).toBe(201);
   return waitJob(r.json().jobId);
}
const assets = async () => (await app.inject({ method: 'GET', url: '/api/assets', headers })).json().assets;

beforeEach(async () => {
   ws = tempWorkspace();
   root = path.join(ws.dir, 'Videos');
   mkdirSync(path.join(root, 'trip'), { recursive: true });
   copyFileSync('public/demo-media/clip-rain-city.mp4', path.join(root, 'trip', 'clip.mp4'));
   copyFileSync('public/demo-media/clip-rain-city.mp4', path.join(root, 'trip', 'clip-copy.mp4')); // same bytes
   copyFileSync('public/demo-media/rain-city.jpg', path.join(root, 'trip', 'still.jpg'));
   writeFileSync(path.join(root, 'trip', 'notes.txt'), 'not media');
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root] });
});
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

describe('asset import', () => {
   it('imports media with ffprobe metadata and a workspace thumbnail, originals untouched', async () => {
      const before = sha(path.join(root, 'trip', 'clip.mp4'));
      const job = await importPaths([path.join(root, 'trip', 'clip.mp4'), path.join(root, 'trip', 'still.jpg')]);
      expect(job.status).toBe('succeeded');
      const list = await assets();
      expect(list).toHaveLength(2);
      const clip = list.find((a: { kind: string }) => a.kind === 'video');
      expect(clip).toMatchObject({ width: 640, height: 360, codec: 'h264', status: 'ok' });
      expect(Math.round(clip.durationSec)).toBe(4);
      const thumb = await app.inject({ method: 'GET', url: `/api/assets/${clip.id}/thumb`, headers });
      expect(thumb.statusCode).toBe(200);
      expect(thumb.headers['content-type']).toMatch(/image\/jpeg/);
      expect(sha(path.join(root, 'trip', 'clip.mp4'))).toBe(before);
      expect(existsSync(path.join(ws.dir, 'ws', 'cache', 'thumbs', `${clip.id}.jpg`))).toBe(true);
   });

   it('a duplicate file (same bytes) is stored once and counted as a duplicate location', async () => {
      await importPaths([path.join(root, 'trip', 'clip.mp4')]);
      const job = await importPaths([path.join(root, 'trip', 'clip-copy.mp4'), path.join(root, 'trip', 'clip.mp4')]);
      expect(job.events.some((e: { message: string }) => /중복/.test(e.message))).toBe(true);
      const list = await assets();
      expect(list).toHaveLength(1);
      expect(list[0].duplicatePaths).toHaveLength(1);
   });

   it('rejects paths outside approved roots and non-media files before starting a job', async () => {
      const outside = path.join(ws.dir, 'secret.mp4');
      copyFileSync('public/demo-media/clip-rain-city.mp4', outside);
      const r1 = await app.inject({ method: 'POST', url: '/api/assets/import', headers, payload: { paths: [outside] } });
      expect(r1.statusCode).toBe(400);
      expect(r1.json().rejected[0].code).toBe('OUTSIDE_ROOT');
      const r2 = await app.inject({ method: 'POST', url: '/api/assets/import', headers, payload: { paths: [path.join(root, 'trip', 'notes.txt')] } });
      expect(r2.json().rejected[0].code).toBe('NOT_MEDIA');
   });

   it('shows a missing original as missing; relink accepts only the same content', async () => {
      await importPaths([path.join(root, 'trip', 'clip.mp4')]);
      const [a] = await assets();
      const moved = path.join(root, 'moved.mp4');
      copyFileSync(path.join(root, 'trip', 'clip.mp4'), moved);
      rmSync(path.join(root, 'trip', 'clip.mp4')); // test-owned temp file simulating a moved original
      expect((await assets())[0].status).toBe('missing');
      const wrong = await app.inject({ method: 'POST', url: `/api/assets/${a.id}/relink`, headers, payload: { path: path.join(root, 'trip', 'still.jpg') } });
      expect(wrong.statusCode).toBe(409);
      expect(wrong.json().code).toBe('HASH_MISMATCH');
      const ok = await app.inject({ method: 'POST', url: `/api/assets/${a.id}/relink`, headers, payload: { path: moved } });
      expect(ok.statusCode).toBe(200);
      expect((await assets())[0]).toMatchObject({ status: 'ok' });
      expect((await assets())[0].path.toLowerCase()).toBe(moved.toLowerCase());
   });

   it('removing from the library deletes only derived files, never the original', async () => {
      await importPaths([path.join(root, 'trip', 'clip.mp4')]);
      const [a] = await assets();
      const before = sha(path.join(root, 'trip', 'clip.mp4'));
      const r = await app.inject({ method: 'DELETE', url: `/api/assets/${a.id}`, headers });
      expect(r.statusCode).toBe(200);
      expect(await assets()).toHaveLength(0);
      expect(existsSync(path.join(root, 'trip', 'clip.mp4'))).toBe(true);
      expect(sha(path.join(root, 'trip', 'clip.mp4'))).toBe(before);
      expect(existsSync(path.join(ws.dir, 'ws', 'cache', 'thumbs', `${a.id}.jpg`))).toBe(false);
   });

   it('streams media with range support only while the original is inside an approved root', async () => {
      await importPaths([path.join(root, 'trip', 'clip.mp4')]);
      const [a] = await assets();
      const part = await app.inject({ method: 'GET', url: `/api/assets/${a.id}/media`, headers: { ...headers, range: 'bytes=0-99' } });
      expect(part.statusCode).toBe(206);
      expect(part.rawPayload.length).toBe(100);
      await app.inject({ method: 'DELETE', url: '/api/settings/roots', headers, payload: { path: root } });
      const denied = await app.inject({ method: 'GET', url: `/api/assets/${a.id}/media`, headers });
      expect(denied.statusCode).toBe(403);
   });

   it('persists across restart', async () => {
      await importPaths([path.join(root, 'trip', 'still.jpg')]);
      await app.close();
      app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root] });
      expect(await assets()).toHaveLength(1);
   });
});
