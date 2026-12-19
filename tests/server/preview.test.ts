// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { locateTool } from '../../server/tools';
import { PREVIEWS_KEPT } from '../../server/jobs/handlers/preview-edit';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let root: string;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const ffmpeg = locateTool('ffmpeg')!;
const ffprobe = locateTool('ffprobe')!;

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
function probe(file: string) {
   const d = JSON.parse(execFileSync(ffprobe, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]).toString()) as {
      streams: { codec_type: string; width?: number; height?: number }[];
      format: { duration: string };
   };
   const v = d.streams.find((s) => s.codec_type === 'video')!;
   return { width: v.width, height: v.height, duration: Number(d.format.duration), hasAudio: d.streams.some((s) => s.codec_type === 'audio') };
}

let fixtures: ReturnType<typeof tempWorkspace>;
beforeAll(() => {
   fixtures = tempWorkspace('else-preview-fixtures-');
   execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=25:d=3', '-f', 'lavfi', '-i', 'sine=f=440:d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(fixtures.dir, 'tone.mp4')]);
   execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=f=220:d=2', path.join(fixtures.dir, 'music.wav')]);
}, 60000);
afterAll(() => fixtures.cleanup());

let ids: { tone: string; music: string };
let projectId: string;
beforeEach(async () => {
   ws = tempWorkspace();
   root = path.join(ws.dir, 'Videos');
   mkdirSync(root, { recursive: true });
   copyFileSync(path.join(fixtures.dir, 'tone.mp4'), path.join(root, 'tone.mp4'));
   copyFileSync(path.join(fixtures.dir, 'music.wav'), path.join(root, 'music.wav'));
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root], ttsEngine: null });
   const imp = await req('POST', '/api/assets/import', { paths: [path.join(root, 'tone.mp4'), path.join(root, 'music.wav')] });
   expect((await waitJob(imp.body.jobId)).status).toBe('succeeded');
   const list = (await req('GET', '/api/assets')).body.assets as { id: string; name: string }[];
   ids = { tone: list.find((a) => a.name === 'tone.mp4')!.id, music: list.find((a) => a.name === 'music.wav')!.id };
   projectId = (await req('POST', '/api/projects', { title: '미리보기', mode: 'raw' })).body.id;
}, 60000);
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

const previewsDir = () => path.join(ws.dir, 'ws', 'cache', 'previews', projectId);
const body = (over: Record<string, unknown> = {}) => ({
   clips: [
      { id: 'a', assetId: ids.tone, inSec: 0, outSec: 1.5 },
      { id: 'b', assetId: ids.tone, inSec: 2, outSec: 3 },
   ],
   captions: [{ id: 's1', startSec: 0, endSec: 1, text: '미리보기 자막' }],
   audio: [{ id: 'm', assetId: ids.music, role: 'music', startSec: 0, inSec: 0, outSec: 2, gainDb: -6 }],
   aspect: '16:9',
   fit: 'contain',
   burnCaptions: true,
   loudness: 'platform',
   ...over,
});

describe('edit preview', { timeout: 60000 }, () => {
   it('renders the unsaved edit at low resolution without saving a version or a render, and reuses it when unchanged', async () => {
      const first = await req('POST', `/api/projects/${projectId}/preview`, body());
      expect(first.status, JSON.stringify(first.body)).toBe(201);
      expect(first.body.key).toMatch(/^[a-f0-9]{24}$/);
      expect((await waitJob(first.body.jobId)).status).toBe('succeeded');

      const info = probe(path.join(previewsDir(), `${first.body.key}.mp4`));
      expect([info.width, info.height, info.hasAudio]).toEqual([640, 360, true]);
      expect(Math.abs(info.duration - 2.5)).toBeLessThan(0.2);
      const media = await app.inject({ method: 'GET', url: `/api/projects/${projectId}/preview/${first.body.key}/media`, headers: { ...headers, range: 'bytes=0-99' } });
      expect(media.statusCode).toBe(206);

      expect((await req('GET', `/api/projects/${projectId}/edits`)).body.versions).toEqual([]);
      expect((await req('GET', `/api/projects/${projectId}/renders`)).body.renders).toEqual([]);

      // same edit with different client ids → same file, no new job
      const again = await req('POST', `/api/projects/${projectId}/preview`, body({ clips: body().clips.map((c, i) => ({ ...c, id: `z${i}` })) }));
      expect(again.body).toEqual({ key: first.body.key, ready: true });
      // a changed trim is a different preview
      const changed = await req('POST', `/api/projects/${projectId}/preview`, body({ clips: [{ id: 'a', assetId: ids.tone, inSec: 0, outSec: 1 }] }));
      expect(changed.body.key).not.toBe(first.body.key);
      expect((await waitJob(changed.body.jobId)).status).toBe('succeeded');
   });

   it('9:16 previews are 360x640', async () => {
      const r = await req('POST', `/api/projects/${projectId}/preview`, body({ aspect: '9:16', fit: 'cover' }));
      expect((await waitJob(r.body.jobId)).status).toBe('succeeded');
      const info = probe(path.join(previewsDir(), `${r.body.key}.mp4`));
      expect([info.width, info.height]).toEqual([360, 640]);
   });

   it('validates like saving a version and only serves well-formed keys', async () => {
      const past = await req('POST', `/api/projects/${projectId}/preview`, body({ clips: [{ id: 'a', assetId: ids.tone, inSec: 0, outSec: 9 }] }));
      expect(past.status).toBe(400);
      expect(past.body.code).toBe('INVALID_CLIPS');
      const late = await req('POST', `/api/projects/${projectId}/preview`, body({ captions: [{ id: 's', startSec: 5, endSec: 6, text: '늦음' }] }));
      expect(late.body.code).toBe('INVALID_CAPTIONS');
      expect((await req('POST', `/api/projects/${projectId}/preview`, body({ aspect: '4:3' }))).status).toBe(400);
      mkdirSync(previewsDir(), { recursive: true });
      writeFileSync(path.join(previewsDir(), 'notes.txt'), 'x');
      expect((await app.inject({ method: 'GET', url: `/api/projects/${projectId}/preview/..%2Fnotes.txt/media`, headers })).statusCode).toBe(404);
      expect((await app.inject({ method: 'GET', url: `/api/projects/${projectId}/preview/${'a'.repeat(24)}/media`, headers })).statusCode).toBe(404);
   });

   it(`keeps only the newest ${PREVIEWS_KEPT} previews of a project`, async () => {
      for (let i = 0; i < PREVIEWS_KEPT + 1; i++) {
         const r = await req('POST', `/api/projects/${projectId}/preview`, body({ clips: [{ id: 'a', assetId: ids.tone, inSec: 0, outSec: 0.5 + i * 0.2 }], captions: [], audio: [] }));
         expect((await waitJob(r.body.jobId)).status).toBe('succeeded');
      }
      expect(readdirSync(previewsDir()).filter((f) => f.endsWith('.mp4'))).toHaveLength(PREVIEWS_KEPT);
   });
});
