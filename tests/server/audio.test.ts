// @vitest-environment node
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { copyFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp, WHISPER_MODEL_FILE } from '../../server/app';
import { locateTool } from '../../server/tools';
import { ttsEngine, listVoices } from '../../server/voice/tts';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

const SPEECH = path.resolve('tests/fixtures/speech-en.wav');
const MODEL = process.env.ELSE_WHISPER_MODEL ?? path.resolve('workspace', 'models', WHISPER_MODEL_FILE);
const ffmpeg = locateTool('ffmpeg')!;
const ALL = { quality: true, identity: true, rights: true, facts: true, disclosure: true };

let fixtures: ReturnType<typeof tempWorkspace>;
let ws: ReturnType<typeof tempWorkspace>;
let root: string;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const req = async (method: 'GET' | 'POST' | 'PATCH', url: string, payload?: unknown) => {
   const r = await app.inject({ method, url, headers, payload: payload as object });
   return { status: r.statusCode, body: r.body ? r.json() : null };
};
async function waitJob(id: string, ms = 120000) {
   const t = Date.now();
   for (;;) {
      const j = (await req('GET', `/api/jobs/${id}`)).body;
      if (['succeeded', 'failed', 'canceled'].includes(j.status)) return j;
      if (Date.now() - t > ms) throw new Error('job timeout ' + JSON.stringify(j));
      await new Promise((r) => setTimeout(r, 150));
   }
}
/** Per-second level (dB) of one frequency band, from decoded samples. */
function bandLevels(file: string, hz: number) {
   const buf = execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-i', file, '-af', `bandpass=f=${hz}:width_type=q:w=30`, '-ac', '1', '-ar', '8000', '-f', 'f32le', '-'], { maxBuffer: 1 << 26 });
   const s = new Float32Array(buf.buffer, buf.byteOffset, buf.length / 4);
   const out: number[] = [];
   for (let i = 0; i + 4000 <= s.length; i += 4000) {
      let a = 0;
      for (let j = i; j < i + 4000; j++) a += s[j] * s[j];
      out.push(10 * Math.log10(a / 4000 + 1e-12));
   }
   return out; // one value per 0.5 s
}
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

let ids: Record<string, string>;
let projectId: string;

beforeAll(() => {
   fixtures = tempWorkspace('else-audio-fixtures-');
   const f = (n: string) => path.join(fixtures.dir, n);
   const run = (args: string[]) => execFileSync(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
   // 4 s picture whose own sound is a 1 kHz tone
   run(['-f', 'lavfi', '-i', 'color=c=0x223344:s=640x360:r=25:d=4', '-f', 'lavfi', '-i', 'sine=f=1000:d=4:sample_rate=48000', '-af', 'volume=-18dB', '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest', f('scene.mp4')]);
   // 10 s of "music": a steady 60 Hz tone (below the voice band, so ducking can be measured)
   run(['-f', 'lavfi', '-i', 'sine=f=60:d=10:sample_rate=44100', '-af', 'volume=-12dB', f('music.wav')]);
   copyFileSync(SPEECH, f('narration.wav'));
   run(['-f', 'lavfi', '-i', 'color=c=red:s=64x64:d=1', '-frames:v', '1', f('still.png')]);
}, 60000);
afterAll(() => fixtures.cleanup());

beforeEach(async () => {
   ws = tempWorkspace();
   root = path.join(ws.dir, 'Media');
   mkdirSync(root, { recursive: true });
   for (const n of ['scene.mp4', 'music.wav', 'narration.wav', 'still.png']) copyFileSync(path.join(fixtures.dir, n), path.join(root, n));
   app = await buildApp({
      workspace: path.join(ws.dir, 'ws'),
      allowedOrigins: [ORIGIN],
      approvedRoots: [root],
      toolsEnv: { ...process.env, ELSE_WHISPER_MODEL: existsSync(MODEL) ? MODEL : path.join(ws.dir, 'no-model.bin') },
   });
   const imp = await req('POST', '/api/assets/import', { paths: ['scene.mp4', 'music.wav', 'narration.wav', 'still.png'].map((n) => path.join(root, n)) });
   expect((await waitJob(imp.body.jobId)).status).toBe('succeeded');
   ids = Object.fromEntries((await req('GET', '/api/assets')).body.assets.map((a: { id: string; name: string }) => [a.name, a.id]));
   projectId = (await req('POST', '/api/projects', { title: '오디오 테스트', mode: 'raw' })).body.id;
}, 60000);
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

const clips = () => [{ id: 'c1', assetId: ids['scene.mp4'], inSec: 0, outSec: 4 }];
const voice = (over: object = {}) => ({ id: 'v1', assetId: ids['narration.wav'], role: 'voice', startSec: 1.5, inSec: 0, outSec: 2.5, gainDb: 0, ...over });
const music = (over: object = {}) => ({ id: 'm1', assetId: ids['music.wav'], role: 'music', startSec: 0, inSec: 0, outSec: 10, gainDb: 0, ...over });

describe('audio tracks in edit versions', () => {
   it('saves narration, music and mix; rejects images, silent sources and tracks starting after the end', async () => {
      const v = await req('POST', `/api/projects/${projectId}/edits`, { clips: clips(), audio: [voice(), music()], mix: { originalGainDb: -60, ducking: true } });
      expect(v.status).toBe(201);
      expect(v.body.audio).toHaveLength(2);
      expect(v.body.mix).toEqual({ originalGainDb: -60, ducking: true });
      const plain = (await req('POST', `/api/projects/${projectId}/edits`, { clips: clips() })).body;
      expect(plain).toMatchObject({ audio: [], mix: { originalGainDb: 0, ducking: true } });

      const bad = async (audio: object[]) => (await req('POST', `/api/projects/${projectId}/edits`, { clips: clips(), audio })).body;
      expect((await bad([voice({ assetId: ids['still.png'] })])).message).toMatch(/내레이션 1번: 이미지는/);
      expect((await bad([music({ startSec: 4 })])).message).toMatch(/배경음악 1번: 시작\(4.00초\)이 편집 길이/);
      expect((await bad([voice({ outSec: 30 })])).message).toMatch(/원본 길이/);
   });
});

describe('mixing', { timeout: 180000 }, () => {
   it('places narration on the timeline, ducks music under it, can mute the original, and records sources in the export', async () => {
      const render = async (body: object) => {
         const v = (await req('POST', `/api/projects/${projectId}/edits`, { clips: clips(), ...body })).body;
         const r = await req('POST', `/api/projects/${projectId}/renders`, { editVersionId: v.id, preset: '16:9-720', fit: 'contain' });
         const job = await waitJob(r.body.jobId);
         expect(job.status, job.error).toBe('succeeded');
         return job.output as { renderId: string; file: string };
      };
      const ducked = await render({ audio: [voice(), music()], mix: { originalGainDb: -60, ducking: true } });
      const flat = await render({ audio: [voice(), music()], mix: { originalGainDb: 0, ducking: false } });

      // length stays the edit length even though the music source is 10 s
      const dur = Number(execFileSync(locateTool('ffprobe')!, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', ducked.file]).toString());
      expect(Math.abs(dur - 4)).toBeLessThan(0.1);

      const m = bandLevels(ducked.file, 60);
      const before = avg(m.slice(0, 2)); // 0–1 s: music alone
      const under = avg(m.slice(4, 7)); // 2–3.5 s: narration speaking (starts at 1.5 s)
      expect(before - under).toBeGreaterThan(3);
      const mFlat = bandLevels(flat.file, 60);
      expect(Math.abs(avg(mFlat.slice(0, 2)) - avg(mFlat.slice(4, 7)))).toBeLessThan(2); // no ducking → steady

      // original 1 kHz tone: present in the flat mix, gone when muted
      expect(avg(bandLevels(flat.file, 1000).slice(0, 2))).toBeGreaterThan(avg(bandLevels(ducked.file, 1000).slice(0, 2)) + 20);

      // narration audible from 1.5 s, silent before
      const speech = bandLevels(ducked.file, 700);
      expect(avg(speech.slice(4, 7))).toBeGreaterThan(avg(speech.slice(0, 2)) + 15);

      await req('POST', `/api/renders/${ducked.renderId}/approve`, { checklist: ALL });
      const ex = await waitJob((await req('POST', `/api/projects/${projectId}/exports`, { renderId: ducked.renderId, target: 'workspace' })).body.jobId);
      expect(ex.status, ex.error).toBe('succeeded');
      const manifest = JSON.parse(readFileSync(path.join(ex.output.folder, 'manifest.json'), 'utf8'));
      expect(manifest.editVersion.audio.map((a: { role: string; source: { name: string } }) => [a.role, a.source.name])).toEqual([
         ['voice', 'narration.wav'],
         ['music', 'music.wav'],
      ]);
      expect(manifest.editVersion.mix).toEqual({ originalGainDb: -60, ducking: true });
   });
});

const engine = ttsEngine();
const koVoice = async () => (engine ? (await listVoices(engine, AbortSignal.timeout(30000))).find((v) => v.language.startsWith('ko')) : undefined);

describe('local speech synthesis', { timeout: 240000 }, () => {
   it('reports no engine and refuses when synthesis is unavailable', async () => {
      await app.close();
      app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [root], ttsEngine: null });
      expect((await req('GET', '/api/voice')).body).toEqual({ engine: null, voices: [] });
      expect((await req('POST', `/api/projects/${projectId}/voice`, { text: '안녕', voiceId: 'x' })).body.code).toBe('NO_TTS');
   });

   it.skipIf(!engine)('makes Korean narration with an OS voice, imports it with a rights note, links it, and it can be heard and transcribed', async () => {
      const ko = await koVoice();
      if (!ko) return console.warn('no Korean OS voice installed; synthesis test skipped');
      const list = (await req('GET', '/api/voice')).body;
      expect(list.voices.map((v: { id: string }) => v.id)).toContain(ko.id);
      expect((await req('POST', `/api/projects/${projectId}/voice`, { text: '안녕', voiceId: 'Not A Voice' })).status).toBe(201); // validated in the job
      const text = '새벽 네 시, 도시에 비가 내린다. 막차는 거의 비어 있다.';
      const r = await req('POST', `/api/projects/${projectId}/voice`, { text, voiceId: ko.id, rate: 0 });
      const job = await waitJob(r.body.jobId);
      expect(job.status, job.error).toBe('succeeded');
      const asset = (await req('GET', '/api/assets')).body.assets.find((a: { id: string }) => a.id === job.output.assetId);
      expect(asset).toMatchObject({ kind: 'audio', tags: ['내레이션', '음성 합성'] });
      expect(asset.rights).toMatch(/로컬 음성 합성.*외부 전송·비용 없음/);
      expect(job.output.file.startsWith(path.join(ws.dir, 'ws', 'generated', 'voice'))).toBe(true);
      const project = (await req('GET', `/api/projects/${projectId}`)).body;
      expect(project.assets).toContainEqual(expect.objectContaining({ id: asset.id, role: 'narration' }));
      // generated files are readable like approved folders (preview/stream)
      const media = await app.inject({ method: 'GET', url: `/api/assets/${asset.id}/media`, headers });
      expect(media.statusCode).toBe(200);

      if (!existsSync(MODEL)) return;
      // narration over a muted scene → recognition hears the narration (Korean)
      const len = Math.min(4, asset.durationSec);
      const v = (await req('POST', `/api/projects/${projectId}/edits`, { clips: clips(), audio: [{ id: 'n', assetId: asset.id, role: 'voice', startSec: 0, inSec: 0, outSec: len, gainDb: 0 }], mix: { originalGainDb: -60, ducking: true } })).body;
      const t = await waitJob((await req('POST', `/api/projects/${projectId}/transcribe`, { editVersionId: v.id, language: 'ko' })).body.jobId, 200000);
      expect(t.status, t.error).toBe('succeeded');
      expect(t.output.captions.map((c: { text: string }) => c.text).join(' ')).toMatch(/새벽|도시|비가/);
   });
});
