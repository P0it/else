import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { JobQueue } from '../jobs/queue';
import type { ScoutRepo } from '../scout/repo';
import { existsSync } from 'node:fs';
import send from '@fastify/send';
import { DAILY_JOB, localDay, radarThumbPath, type DailyRepo } from '../radar/daily';
import { normalizeVideoUrl } from '../social/normalize';
import type { CreativeRepo } from '../creative/repo';
import type { SocialClient } from '../social/monid';
import { projectFormat, projectTitle, readTranscript, referenceBrief } from '../radar/make';
import { LOCAL_ACTOR } from './agent';

const Id = z.object({ id: z.string().min(1).max(64) });
const Day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const WatchBody = z.object({
   kind: z.enum(['keyword', 'instagram']),
   value: z.string().trim().min(1).max(60),
});

const MakeBody = z.object({ mode: z.enum(['footage', 'generate']) });

export function registerRadarRoutes(app: FastifyInstance, deps: { daily: DailyRepo; scout: ScoutRepo; creative: CreativeRepo; queue: JobQueue; thumbsDir: string; client: SocialClient }) {
   const { daily, scout, queue, creative } = deps;

   app.get('/api/radar/watch', async () => ({ watch: daily.watch() }));
   app.post('/api/radar/watch', async (req, reply) => {
      const body = WatchBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'BAD_REQUEST', message: '키워드나 계정 이름을 확인하세요' });
      const value = body.data.kind === 'instagram' ? body.data.value.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, '') : body.data.value;
      if (body.data.kind === 'instagram' && !/^[\w.]{1,30}$/.test(value)) return reply.code(400).send({ code: 'BAD_REQUEST', message: 'Instagram 계정 이름이 올바르지 않습니다' });
      const r = daily.addWatch(body.data.kind, value);
      if ('error' in r) return reply.code(409).send({ code: 'LIMIT', message: r.error });
      return reply.code(201).send({ watch: daily.watch() });
   });
   app.delete('/api/radar/watch/:id', async (req, reply) => {
      const { id } = Id.parse(req.params);
      if (!daily.removeWatch(id)) return reply.code(404).send({ code: 'NOT_FOUND' });
      return { watch: daily.watch() };
   });

   app.get('/api/radar/daily', async (req, reply) => {
      const q = z.object({ day: Day.optional() }).safeParse(req.query ?? {});
      if (!q.success) return reply.code(400).send({ code: 'BAD_REQUEST' });
      const day = q.data.day ?? localDay();
      return { day, today: localDay(), trends: daily.trends(day), items: daily.items(day), days: daily.days() };
   });

   app.post('/api/radar/daily/run', async (_req, reply) => {
      const active = daily.activeRun();
      if (active) return reply.code(409).send({ code: 'ALREADY_RUNNING', message: '오늘 항목을 가져오는 중입니다', jobId: active.id });
      return reply.code(201).send(queue.enqueue(DAILY_JOB, { day: localDay() }));
   });

   app.get('/api/radar/daily/items/:id/thumb', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const file = p.success ? daily.thumbFile(p.data.id) : null;
      const full = file ? radarThumbPath(deps.thumbsDir, file) : null;
      if (!full || !existsSync(full)) return reply.code(404).send({ code: 'NO_THUMB' });
      const r = await send(req.raw, full, { maxAge: 86_400_000, dotfiles: 'deny' });
      return reply.code(r.statusCode).headers({ ...r.headers, 'x-content-type-options': 'nosniff' }).send(r.stream);
   });

   /** Puts a daily video into the scout inbox (as observed, without analysis). X posts are not videos and stay in the daily list. */
   app.post('/api/radar/daily/items/:id/keep', async (req, reply) => {
      const { id } = Id.parse(req.params);
      const item = daily.item(id);
      if (!item) return reply.code(404).send({ code: 'NOT_FOUND' });
      const norm = item.platform === 'x' ? null : normalizeVideoUrl(item.url);
      if (!norm) return reply.code(400).send({ code: 'NOT_A_VIDEO', message: 'X 글은 받은편지함에 담을 수 없습니다. 링크로 열어 보세요' });
      const existing = scout.byUrl(norm.url);
      const ref =
         existing ??
         scout.addFromDaily({
            jobId: null,
            topic: `데일리 ${item.day} · ${item.source}`,
            video: { url: norm.url, platform: norm.platform, title: item.title, creator: item.creator, creatorId: '', publishedAt: item.publishedAt, durationSec: item.durationSec, thumbnailUrl: null, metrics: item.metrics },
            observedAt: item.observedAt,
            provenance: `daily:${item.provenance}`,
         });
      if (!ref) return reply.code(409).send({ code: 'CONFLICT' });
      daily.setReference(id, ref.id);
      return { item: daily.item(id), reference: ref, alreadyInInbox: !!existing };
   });

   /**
    * "이걸로 만들기": a project whose brief carries this video as the reference, plus a director draft in the same
    * structure (subscription, no extra cost). The transcript is read with one free call; without it the draft says so.
    */
   app.post('/api/radar/daily/items/:id/make', async (req, reply) => {
      const { id } = Id.parse(req.params);
      const body = MakeBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'BAD_REQUEST', message: '만드는 방식을 고르세요' });
      const item = daily.item(id);
      if (!item) return reply.code(404).send({ code: 'NOT_FOUND' });
      if (item.platform === 'x') return reply.code(400).send({ code: 'NOT_A_VIDEO', message: 'X 글은 영상이 아니라 템플릿으로 쓸 수 없습니다' });
      const ac = new AbortController();
      req.raw.once('close', () => ac.abort());
      const transcript = await readTranscript(deps.client, item.url, ac.signal);
      const mode = body.data.mode;
      const created = creative.createProject({ title: projectTitle(item), format: projectFormat(item), mode: mode === 'footage' ? 'raw' : 'idea', brief: referenceBrief(item, mode, transcript) });
      const project = creative.updateProject(created.id, mode === 'footage' ? { nextStep: 'AI 초안 검토 → 클립 추가' } : { stage: 'script', nextStep: 'AI 초안 검토' }) ?? created;
      const job = queue.enqueue('agent.director', { projectId: project.id, actor: LOCAL_ACTOR });
      return reply.code(201).send({ project, jobId: job.id, transcript: !!transcript });
   });
}
