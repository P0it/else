import { createHash } from 'node:crypto';
import { existsSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import send from '@fastify/send';
import { z } from 'zod';
import type { AppContext } from '../context';
import type { AssetRepo } from '../assets/repo';
import type { CreativeRepo } from '../creative/repo';
import type { EditRepo } from '../edit/repo';
import type { JobQueue } from '../jobs/queue';
import { EdlSchema, edlDuration, PRESET_IDS, PRESETS, validateAudio, validateClips, type SourceInfo } from '../edit/edl';
import { validateCaptions } from '../edit/captions';
import type { TranscribeInput } from '../jobs/handlers/transcribe-edit';
import type { SilenceInput } from '../jobs/handlers/silence-edit';
import type { VoiceInput } from '../jobs/handlers/voice-tts';
import type { TtsEngine, TtsVoice } from '../voice/tts';
import type { RenderInput } from '../jobs/handlers/render-edit';
import { previewFile, type PreviewInput } from '../jobs/handlers/preview-edit';

const Id = z.object({ id: z.string().uuid() });
const VersionBody = EdlSchema.extend({ note: z.string().max(500).optional(), parentId: z.string().uuid().nullable().optional() });
const RenderBody = z.object({
   editVersionId: z.string().uuid(),
   preset: z.enum(PRESET_IDS),
   fit: z.enum(['contain', 'cover']),
   burnCaptions: z.boolean().default(false),
   loudness: z.enum(['off', 'platform']).default('off'),
});
const PreviewBody = EdlSchema.extend({
   aspect: z.enum(['16:9', '9:16']),
   fit: z.enum(['contain', 'cover']),
   burnCaptions: z.boolean().default(false),
   loudness: z.enum(['off', 'platform']).default('off'),
});
const PreviewKey = z.object({ id: z.string().uuid(), key: z.string().regex(/^[a-f0-9]{24}$/) });
const ACTIVE = ['queued', 'running'];
const VoiceBody = z.object({ text: z.string().trim().min(1).max(5000), voiceId: z.string().min(1).max(200), rate: z.number().int().min(-5).max(5).default(0) });
const SilenceBody = z.object({ editVersionId: z.string().uuid(), noiseDb: z.number().int().min(-60).max(-20).default(-35), minSec: z.number().min(0.3).max(5).default(0.8) });
const TranscribeBody = z.object({ editVersionId: z.string().uuid(), language: z.enum(['ko', 'en', 'auto']) });

export function registerEditRoutes(
   app: FastifyInstance,
   ctx: AppContext,
   creative: CreativeRepo,
   edits: EditRepo,
   assets: AssetRepo,
   queue: JobQueue,
   whisperModel: () => string | undefined,
   tts: { engine: TtsEngine | null; voices: (signal: AbortSignal) => Promise<TtsVoice[]> }
) {
   const projectOf = (params: unknown) => {
      const p = Id.safeParse(params);
      return p.success ? creative.getProject(p.data.id) : undefined;
   };
   const sourceOf = (id: string): SourceInfo | undefined => {
      const a = assets.get(id);
      return a && { kind: a.kind, durationSec: a.duration_sec, hasAudio: a.kind === 'audio' || !!a.audio_codec };
   };
   /** Same checks as saving a version; returns the first problem as an HTTP error body, or undefined. */
   const edlProblem = (edl: z.infer<typeof EdlSchema>) => {
      const problems = validateClips(edl.clips, sourceOf);
      if (problems.length) return { code: 'INVALID_CLIPS', message: problems[0], problems };
      const audioProblems = validateAudio(edl.audio, edlDuration(edl.clips), sourceOf);
      if (audioProblems.length) return { code: 'INVALID_AUDIO', message: audioProblems[0], problems: audioProblems };
      const captionProblems = validateCaptions(edl.captions, edlDuration(edl.clips));
      if (captionProblems.length) return { code: 'INVALID_CAPTIONS', message: captionProblems[0], problems: captionProblems };
      return undefined;
   };

   app.get('/api/edit/presets', async () => ({ presets: PRESET_IDS.map((id) => ({ id, ...PRESETS[id] })) }));

   app.get('/api/projects/:id/edits', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      return { versions: edits.listVersions(project.id) };
   });

   /** Saves a new immutable edit version. Every clip must reference a library video/image and stay within the source length. */
   app.post('/api/projects/:id/edits', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = VersionBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: body.error.issues[0]?.message ?? '편집 내용이 올바르지 않습니다' });
      const problem = edlProblem(body.data);
      if (problem) return reply.code(400).send(problem);
      if (body.data.parentId && edits.getVersion(body.data.parentId)?.projectId !== project.id) return reply.code(400).send({ code: 'INVALID_PARENT' });
      creative.touchProject(project.id);
      return reply.code(201).send(edits.createVersion(project.id, body.data));
   });

   /** Renders and the edit.render jobs of this project (queued/running/failed runs are shown from jobs, never faked as renders). */
   app.get('/api/projects/:id/renders', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const mine = queue.list(200).filter((j) => (j.input as Partial<RenderInput> | null)?.projectId === project.id);
      const jobs = mine.filter((j) => j.type === 'edit.render').slice(0, 20);
      const transcriptions = mine.filter((j) => j.type === 'edit.transcribe').slice(0, 5);
      const voiceJobs = mine.filter((j) => j.type === 'voice.tts').slice(0, 5);
      const silenceJobs = mine.filter((j) => j.type === 'edit.silence').slice(0, 5);
      return { renders: edits.listRenders(project.id), jobs, transcriptions, voiceJobs, silenceJobs };
   });

   app.post('/api/projects/:id/renders', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = RenderBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: '렌더 설정이 올바르지 않습니다' });
      const version = edits.getVersion(body.data.editVersionId);
      if (!version || version.projectId !== project.id) return reply.code(404).send({ code: 'NOT_FOUND', message: '편집 버전을 찾을 수 없습니다' });
      if (body.data.burnCaptions && version.captions.length === 0) return reply.code(400).send({ code: 'NO_CAPTIONS', message: '이 편집 버전에는 자막이 없습니다' });
      const input: RenderInput = { projectId: project.id, ...body.data };
      return reply.code(201).send({ jobId: queue.enqueue('edit.render', input).id });
   });

   /**
    * Low-resolution preview of the current (possibly unsaved) edit through the same render graph. The key covers the
    * edit, the options and the source file hashes, so an unchanged edit reuses the file and a changed source does not.
    */
   app.post('/api/projects/:id/preview', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = PreviewBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: body.error.issues[0]?.message ?? '미리보기 설정이 올바르지 않습니다' });
      const problem = edlProblem(body.data);
      if (problem) return reply.code(400).send(problem);
      const { aspect, fit, burnCaptions, loudness, clips, captions, audio, mix } = body.data;
      const burn = burnCaptions && captions.length > 0;
      const strip = <T extends { id: string }>(list: T[]) => list.map(({ id: _id, ...rest }) => rest);
      const key = createHash('sha256')
         .update(
            JSON.stringify({
               v: 'preview/1',
               aspect,
               fit,
               burn,
               loudness,
               mix,
               clips: strip(clips),
               captions: burn ? strip(captions) : [],
               audio: strip(audio),
               hashes: [...clips, ...audio].map((c) => assets.get(c.assetId)?.hash),
            })
         )
         .digest('hex')
         .slice(0, 24);
      if (existsSync(previewFile(ctx.layout.previews, project.id, key))) return { key, ready: true };
      const running = queue.list(200).find((j) => j.type === 'edit.preview' && ACTIVE.includes(j.status) && (j.input as PreviewInput | null)?.key === key);
      if (running) return { key, ready: false, jobId: running.id };
      const input: PreviewInput = { projectId: project.id, key, edl: { clips, captions, audio, mix }, aspect, fit, burnCaptions: burn, loudness };
      return reply.code(201).send({ key, ready: false, jobId: queue.enqueue('edit.preview', input).id });
   });

   app.get('/api/projects/:id/preview/:key/media', async (req, reply) => {
      const p = PreviewKey.safeParse(req.params);
      if (!p.success || !creative.getProject(p.data.id)) return reply.code(404).send({ code: 'NOT_FOUND' });
      const file = previewFile(ctx.layout.previews, p.data.id, p.data.key);
      if (!existsSync(file)) return reply.code(404).send({ code: 'FILE_MISSING' });
      const r = await send(req.raw, file, { maxAge: 0, dotfiles: 'deny', acceptRanges: true });
      return reply.code(r.statusCode).headers(r.headers).send(r.stream);
   });

   /** Local speech synthesis: the OS voices (free, nothing leaves the machine). */
   app.get('/api/voice', async (_req, reply) => {
      if (!tts.engine) return { engine: null, voices: [] };
      try {
         return { engine: tts.engine, voices: await tts.voices(AbortSignal.timeout(30_000)) };
      } catch (e) {
         return reply.code(503).send({ code: 'VOICES_UNAVAILABLE', message: `설치된 음성을 읽지 못했습니다: ${(e as Error).message}` });
      }
   });

   /** Synthesizes narration from text into a new library asset linked to the project (job). */
   app.post('/api/projects/:id/voice', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      if (!tts.engine) return reply.code(409).send({ code: 'NO_TTS', message: '이 운영체제에는 로컬 음성 합성이 없습니다' });
      const body = VoiceBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: body.error.issues[0]?.message ?? '입력이 올바르지 않습니다' });
      const input: VoiceInput = { projectId: project.id, ...body.data };
      return reply.code(201).send({ jobId: queue.enqueue('voice.tts', input).id });
   });

   /** Local speech recognition status. The app never downloads a model by itself. */
   app.get('/api/asr', async () => {
      const model = whisperModel();
      return { available: !!model, model: model ? path.basename(model) : null, folder: ctx.layout.models };
   });

   /** Transcribe a saved edit version into a caption proposal (job output). Nothing is saved until the owner applies it. */
   app.post('/api/projects/:id/transcribe', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = TranscribeBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID' });
      const version = edits.getVersion(body.data.editVersionId);
      if (!version || version.projectId !== project.id) return reply.code(404).send({ code: 'NOT_FOUND', message: '편집 버전을 찾을 수 없습니다' });
      if (!whisperModel()) return reply.code(409).send({ code: 'NO_MODEL', message: '음성 인식 모델이 없습니다' });
      const input: TranscribeInput = { projectId: project.id, ...body.data };
      return reply.code(201).send({ jobId: queue.enqueue('edit.transcribe', input).id });
   });

   /** Find quiet stretches of a saved edit version (job output = cut proposal). Nothing changes until the owner applies cuts. */
   app.post('/api/projects/:id/silence', async (req, reply) => {
      const project = projectOf(req.params);
      if (!project) return reply.code(404).send({ code: 'NOT_FOUND' });
      const body = SilenceBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: body.error.issues[0]?.message ?? '설정이 올바르지 않습니다' });
      const version = edits.getVersion(body.data.editVersionId);
      if (!version || version.projectId !== project.id) return reply.code(404).send({ code: 'NOT_FOUND', message: '편집 버전을 찾을 수 없습니다' });
      const input: SilenceInput = { projectId: project.id, ...body.data };
      return reply.code(201).send({ jobId: queue.enqueue('edit.silence', input).id });
   });

   /** Rendered MP4 with HTTP Range. Path comes from the DB (basename only) inside workspace/renders. */
   app.get('/api/renders/:id/media', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const row = p.success ? edits.getRender(p.data.id) : undefined;
      if (!row) return reply.code(404).send({ code: 'NOT_FOUND' });
      const file = path.join(ctx.layout.renders, path.basename(row.file));
      if (!existsSync(file)) return reply.code(404).send({ code: 'FILE_MISSING' });
      const r = await send(req.raw, file, { maxAge: 0, dotfiles: 'deny', acceptRanges: true });
      return reply.code(r.statusCode).headers(r.headers).send(r.stream);
   });
}
