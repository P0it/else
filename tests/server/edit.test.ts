// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, renameSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { locateTool } from '../../server/tools';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let root: string;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const sha = (p: string) => createHash('sha256').update(readFileSync(p)).digest('hex');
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
   const out = execFileSync(ffprobe, ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', file]).toString();
   const d = JSON.parse(out) as { streams: { codec_type: string; width?: number; height?: number }[]; format: { duration: string } };
   const v = d.streams.find((s) => s.codec_type === 'video')!;
   return { width: v.width, height: v.height, duration: Number(d.format.duration), hasAudio: d.streams.some((s) => s.codec_type === 'audio') };
}

let ids: { silent: string; tone: string; still: string; music: string };
let projectId: string;

// Synthetic sources are generated once per file (FFmpeg encode is the slow part), then copied per test.
let fixtures: ReturnType<typeof tempWorkspace>;
beforeAll(() => {
   fixtures = tempWorkspace('else-edit-fixtures-');
   // 3s 1280x720 clip with a 440 Hz tone, and an audio-only file
   execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc2=s=1280x720:r=25:d=3', '-f', 'lavfi', '-i', 'sine=f=440:d=3', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', path.join(fixtures.dir, 'tone.mp4')]);
   execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-f', 'lavfi', '-i', 'sine=f=220:d=2', path.join(fixtures.dir, 'music.wav')]);
}, 60000);
afterAll(() => fixtures.cleanup());

beforeEach(async () => {
   ws = tempWorkspace();
   root = path.join(ws.dir, 'Videos');
   mkdirSync(root, { recursive: true });
   copyFileSync('public/demo-media/clip-rain-city.mp4', path.join(root, 'silent.mp4')); // 4s 640x360, no audio
   copyFileSync('public/demo-media/rain-city.jpg', path.join(root, 'still.jpg'));
   copyFileSync(path.join(fixtures.dir, 'tone.mp4'), path.join(root, 'tone.mp4'));
   copyFileSync(path.join(fixtures.dir, 'music.wav'), path.join(root, 'music.wav'));
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root] });

   const imp = await req('POST', '/api/assets/import', { paths: ['silent.mp4', 'tone.mp4', 'still.jpg', 'music.wav'].map((n) => path.join(root, n)) });
   expect((await waitJob(imp.body.jobId)).status).toBe('succeeded');
   const list = (await req('GET', '/api/assets')).body.assets as { id: string; name: string }[];
   const by = (n: string) => list.find((a) => a.name === n)!.id;
   ids = { silent: by('silent.mp4'), tone: by('tone.mp4'), still: by('still.jpg'), music: by('music.wav') };
   projectId = (await req('POST', '/api/projects', { title: '편집 테스트', mode: 'raw' })).body.id;
}, 60000); // import = hash + ffprobe + thumbnails for 4 files; slow when the whole suite runs in parallel
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

const clips = () => [
   { id: 'c1', assetId: ids.silent, inSec: 1, outSec: 3 }, // 2.0s
   { id: 'c2', assetId: ids.still, inSec: 0, outSec: 1.5 }, // 1.5s
   { id: 'c3', assetId: ids.tone, inSec: 0.5, outSec: 2.5 }, // 2.0s
];
async function render(editVersionId: string, preset = '16:9-720', fit = 'contain') {
   const r = await req('POST', `/api/projects/${projectId}/renders`, { editVersionId, preset, fit });
   expect(r.status, JSON.stringify(r.body)).toBe(201);
   return waitJob(r.body.jobId);
}

describe('edit versions', () => {
   it('saves append-only versions and keeps earlier ones unchanged', async () => {
      const v1 = await req('POST', `/api/projects/${projectId}/edits`, { clips: clips() });
      expect(v1.status).toBe(201);
      expect(v1.body).toMatchObject({ number: 1, label: 'v1' });
      const v2 = await req('POST', `/api/projects/${projectId}/edits`, { clips: clips().slice(0, 1), parentId: v1.body.id, note: '짧게' });
      expect(v2.body).toMatchObject({ number: 2, parentId: v1.body.id, note: '짧게' });
      const list = (await req('GET', `/api/projects/${projectId}/edits`)).body.versions;
      expect(list.map((v: { label: string }) => v.label)).toEqual(['v2', 'v1']);
      expect(list[1].clips).toHaveLength(3);
   });

   it('rejects clips past the source length, audio-only sources, unknown assets and too-short clips', async () => {
      const post = (c: object[]) => req('POST', `/api/projects/${projectId}/edits`, { clips: c });
      const past = await post([{ id: 'x', assetId: ids.silent, inSec: 0, outSec: 4.5 }]);
      expect(past.status).toBe(400);
      expect(past.body.code).toBe('INVALID_CLIPS');
      expect((await post([{ id: 'x', assetId: ids.music, inSec: 0, outSec: 1 }])).body.code).toBe('INVALID_CLIPS');
      expect((await post([{ id: 'x', assetId: '00000000-0000-4000-8000-000000000000', inSec: 0, outSec: 1 }])).body.code).toBe('INVALID_CLIPS');
      expect((await post([{ id: 'x', assetId: ids.silent, inSec: 1, outSec: 1.05 }])).status).toBe(400);
      expect((await post([])).status).toBe(400);
   });
});

describe('render', { timeout: 60000 }, () => {
   it('trims and joins video + image + video into a playable 16:9 MP4; originals unchanged', async () => {
      const before = { silent: sha(path.join(root, 'silent.mp4')), tone: sha(path.join(root, 'tone.mp4')), still: sha(path.join(root, 'still.jpg')) };
      const v = (await req('POST', `/api/projects/${projectId}/edits`, { clips: clips() })).body;
      const job = await render(v.id);
      expect(job.status, job.error).toBe('succeeded');
      expect(job.progress).toBe(1);

      const { renders } = (await req('GET', `/api/projects/${projectId}/renders`)).body;
      expect(renders).toHaveLength(1);
      expect(renders[0]).toMatchObject({ editVersionId: v.id, editVersionLabel: 'v1', preset: '16:9-720', width: 1280, height: 720, jobId: job.id });
      const file = path.join(ws.dir, 'ws', 'renders', renders[0].file);
      const out = probe(file);
      expect(out).toMatchObject({ width: 1280, height: 720, hasAudio: true });
      expect(Math.abs(out.duration - 5.5)).toBeLessThan(0.2);

      expect(sha(path.join(root, 'silent.mp4'))).toBe(before.silent);
      expect(sha(path.join(root, 'tone.mp4'))).toBe(before.tone);
      expect(sha(path.join(root, 'still.jpg'))).toBe(before.still);

      const media = await app.inject({ method: 'GET', url: `/api/renders/${renders[0].id}/media`, headers: { ...headers, range: 'bytes=0-99' } });
      expect(media.statusCode).toBe(206);
      expect(media.headers['content-type']).toMatch(/video\/mp4/);
   });

   it('renders 9:16 with center-crop fill', async () => {
      const v = (await req('POST', `/api/projects/${projectId}/edits`, { clips: [{ id: 'c', assetId: ids.tone, inSec: 0, outSec: 1 }] })).body;
      const job = await render(v.id, '9:16-720', 'cover');
      expect(job.status, job.error).toBe('succeeded');
      const r = (await req('GET', `/api/projects/${projectId}/renders`)).body.renders[0];
      expect(r).toMatchObject({ width: 720, height: 1280, fit: 'cover' });
      expect(probe(path.join(ws.dir, 'ws', 'renders', r.file))).toMatchObject({ width: 720, height: 1280, hasAudio: true });
   });

   it('a failed render leaves no partial file and does not touch an earlier render; retry creates a new render', async () => {
      const v = (await req('POST', `/api/projects/${projectId}/edits`, { clips: clips() })).body;
      expect((await render(v.id)).status).toBe('succeeded');
      const rendersDir = path.join(ws.dir, 'ws', 'renders');
      const [first] = readdirSync(rendersDir);
      const firstHash = sha(path.join(rendersDir, first));

      renameSync(path.join(root, 'tone.mp4'), path.join(root, 'tone-moved.mp4')); // source goes missing
      const failed = await render(v.id);
      expect(failed.status).toBe('failed');
      expect(failed.error).toMatch(/3번 클립 원본을 읽을 수 없습니다/);
      expect(readdirSync(rendersDir)).toEqual([first]);

      renameSync(path.join(root, 'tone-moved.mp4'), path.join(root, 'tone.mp4'));
      const retry = await req('POST', `/api/jobs/${failed.id}/retry`);
      const done = await waitJob(retry.body.id);
      expect(done).toMatchObject({ status: 'succeeded', attempt: 2, parentId: failed.id });
      const files = readdirSync(rendersDir);
      expect(files).toHaveLength(2);
      expect(files.some((f) => f.includes('.partial'))).toBe(false);
      expect(sha(path.join(rendersDir, first))).toBe(firstHash);

      const { renders, jobs } = (await req('GET', `/api/projects/${projectId}/renders`)).body;
      expect(renders).toHaveLength(2);
      expect(jobs.map((j: { status: string }) => j.status)).toEqual(['succeeded', 'failed', 'succeeded']);
   });

   it('refuses a render for an edit version of another project and unknown presets', async () => {
      const v = (await req('POST', `/api/projects/${projectId}/edits`, { clips: clips() })).body;
      const other = (await req('POST', '/api/projects', { title: '다른 프로젝트', mode: 'raw' })).body.id;
      expect((await req('POST', `/api/projects/${other}/renders`, { editVersionId: v.id, preset: '16:9-720', fit: 'contain' })).status).toBe(404);
      expect((await req('POST', `/api/projects/${projectId}/renders`, { editVersionId: v.id, preset: '4:3', fit: 'contain' })).status).toBe(400);
      expect(existsSync(path.join(ws.dir, 'ws', 'renders'))).toBe(true);
   });
});
