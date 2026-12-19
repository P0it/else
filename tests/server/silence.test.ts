// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { copyFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { locateTool } from '../../server/tools';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const ffmpeg = locateTool('ffmpeg')!;

const req = async (method: 'GET' | 'POST', url: string, payload?: unknown) => {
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

let fixtures: ReturnType<typeof tempWorkspace>;
beforeAll(() => {
   fixtures = tempWorkspace('else-silence-fixtures-');
   // 4 s clip: tone, silent from 1.0 to 2.5 s, tone again
   execFileSync(ffmpeg, [
      '-hide_banner', '-loglevel', 'error',
      '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=25:d=4',
      '-f', 'lavfi', '-i', "sine=f=440:d=4,volume='if(between(t,1,2.5),0,1)':eval=frame",
      '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(fixtures.dir, 'gap.mp4'),
   ]);
   execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=320x180:r=25:d=2', '-an', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', path.join(fixtures.dir, 'mute.mp4')]);
}, 60000);
afterAll(() => fixtures.cleanup());

let ids: { gap: string; mute: string };
let projectId: string;
beforeEach(async () => {
   ws = tempWorkspace();
   const root = path.join(ws.dir, 'Videos');
   mkdirSync(root, { recursive: true });
   for (const f of ['gap.mp4', 'mute.mp4']) copyFileSync(path.join(fixtures.dir, f), path.join(root, f));
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root], ttsEngine: null });
   const imp = await req('POST', '/api/assets/import', { paths: ['gap.mp4', 'mute.mp4'].map((f) => path.join(root, f)) });
   expect((await waitJob(imp.body.jobId)).status).toBe('succeeded');
   const list = (await req('GET', '/api/assets')).body.assets as { id: string; name: string }[];
   ids = { gap: list.find((a) => a.name === 'gap.mp4')!.id, mute: list.find((a) => a.name === 'mute.mp4')!.id };
   projectId = (await req('POST', '/api/projects', { title: '정적', mode: 'raw' })).body.id;
}, 60000);
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

describe('silence detection job', { timeout: 60000 }, () => {
   it('finds the quiet stretch on the edit timeline and changes nothing', async () => {
      // second clip starts 0.5 s into the source, so the 1.0–2.5 s gap lands at 2.5–4.0 s of the edit
      const v = await req('POST', `/api/projects/${projectId}/edits`, {
         clips: [
            { id: 'a', assetId: ids.gap, inSec: 0, outSec: 1 },
            { id: 'b', assetId: ids.mute, inSec: 0, outSec: 1 },
            { id: 'c', assetId: ids.gap, inSec: 0.5, outSec: 4 },
         ],
      });
      const r = await req('POST', `/api/projects/${projectId}/silence`, { editVersionId: v.body.id, minSec: 0.5 });
      expect(r.status).toBe(201);
      const job = await waitJob(r.body.jobId);
      expect(job.status, job.error).toBe('succeeded');
      expect(job.output).toMatchObject({ editVersionId: v.body.id, noiseDb: -35, minSec: 0.5, totalSec: 5.5 });
      const found = job.output.silences as { startSec: number; endSec: number }[];
      // the muted clip (1–2 s) runs straight into the gap in the source (2.5–4 s): two silences
      expect(found).toHaveLength(2);
      expect(found[0].startSec).toBeCloseTo(1, 0);
      expect(found[0].endSec).toBeCloseTo(2, 0);
      expect(found[1].startSec).toBeCloseTo(2.5, 0);
      expect(found[1].endSec).toBeCloseTo(4, 0);

      const listed = (await req('GET', `/api/projects/${projectId}/renders`)).body;
      expect(listed.silenceJobs.map((j: { id: string }) => j.id)).toEqual([r.body.jobId]);
      expect((await req('GET', `/api/projects/${projectId}/edits`)).body.versions).toHaveLength(1);
   });

   it('fails clearly when there is no sound, and validates input', async () => {
      const v = await req('POST', `/api/projects/${projectId}/edits`, { clips: [{ id: 'b', assetId: ids.mute, inSec: 0, outSec: 2 }] });
      const job = await waitJob((await req('POST', `/api/projects/${projectId}/silence`, { editVersionId: v.body.id })).body.jobId);
      expect(job.status).toBe('failed');
      expect(job.error).toContain('정적을 찾을 수 없습니다');
      expect((await req('POST', `/api/projects/${projectId}/silence`, { editVersionId: v.body.id, minSec: 0.1 })).status).toBe(400);
      expect((await req('POST', `/api/projects/${projectId}/silence`, { editVersionId: '00000000-0000-4000-8000-000000000000' })).status).toBe(404);
   });
});
