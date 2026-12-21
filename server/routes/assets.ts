import { existsSync, rmSync } from 'node:fs';
import { stat } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import send from '@fastify/send';
import { z } from 'zod';
import { PathError, resolveInsideRoots } from '../paths';
import { mediaKindOf } from '../media';
import { hashFile } from '../assets/media-info';
import { receiveUpload, safeUploadName, UploadError } from '../assets/upload';
import type { AssetRepo } from '../assets/repo';
import type { JobQueue } from '../jobs/queue';
import type { AppContext } from '../context';

const ImportBody = z.object({ paths: z.array(z.string().min(1).max(1024)).min(1).max(500) });
const PathBody = z.object({ path: z.string().min(1).max(1024) });
const PatchBody = z.object({ tags: z.array(z.string().max(40)).max(30).optional(), rights: z.string().max(500).optional() });
const Id = z.object({ id: z.string().uuid() });

export function registerAssetRoutes(app: FastifyInstance, ctx: AppContext, repo: AssetRepo, queue: JobQueue) {
   app.get('/api/assets', async () => ({ assets: repo.list() }));

   app.get('/api/assets/:id', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const dto = p.success ? repo.dto(p.data.id) : undefined;
      return dto ?? reply.code(404).send({ code: 'NOT_FOUND' });
   });

   /** Validate every path up front (inside roots, allowlisted media); the job re-validates before reading. */
   app.post('/api/assets/import', async (req, reply) => {
      const body = ImportBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'INVALID', message: '가져올 파일 경로가 필요합니다' });
      const accepted: string[] = [];
      const rejected: { path: string; code: string }[] = [];
      for (const p of body.data.paths) {
         try {
            const real = await resolveInsideRoots(p, ctx.settings.approvedRoots);
            if (!mediaKindOf(real) || !(await stat(real)).isFile()) rejected.push({ path: p, code: 'NOT_MEDIA' });
            else accepted.push(real);
         } catch (e) {
            rejected.push({ path: p, code: e instanceof PathError ? e.code : 'ERROR' });
         }
      }
      if (accepted.length === 0) return reply.code(400).send({ code: 'NOTHING_TO_IMPORT', message: '가져올 수 있는 파일이 없습니다', rejected });
      const job = queue.enqueue('assets.import', { paths: accepted });
      return reply.code(201).send({ jobId: job.id, accepted: accepted.length, rejected });
   });

   /**
    * A file dropped into the browser. Browsers never reveal its local path, so the bytes are copied into
    * workspace/uploads and imported from there; the owner's own copy is not touched. Body: raw bytes
    * (application/octet-stream), name in the x-file-name header (URI-encoded).
    */
   app.addContentTypeParser('application/octet-stream', (_req, payload, done) => done(null, payload));
   app.post('/api/assets/upload', async (req, reply) => {
      if (req.headers['content-type'] !== 'application/octet-stream' || !req.body) {
         return reply.code(400).send({ code: 'INVALID', message: '올릴 파일이 필요합니다' });
      }
      let received: Awaited<ReturnType<typeof receiveUpload>>;
      try {
         const name = safeUploadName(String(req.headers['x-file-name'] ?? ''));
         received = await receiveUpload(req.body as NodeJS.ReadableStream, ctx.layout.uploads, name);
      } catch (e) {
         if (e instanceof UploadError) return reply.code(e.code === 'TOO_LARGE' ? 413 : 400).send({ code: e.code, message: e.message });
         throw e;
      }
      const existing = repo.byHash(received.sha256);
      if (existing) {
         rmSync(received.dir, { recursive: true, force: true });
         return reply.send({ duplicate: true, assetId: existing.id });
      }
      const job = queue.enqueue('assets.import', { paths: [received.file] });
      return reply.code(201).send({ jobId: job.id, accepted: 1, rejected: [] });
   });

   app.get('/api/assets/:id/thumb', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const row = p.success ? repo.get(p.data.id) : undefined;
      if (!row?.thumb_file) return reply.code(404).send({ code: 'NO_THUMB' });
      const file = path.join(ctx.layout.thumbs, path.basename(row.thumb_file)); // DB value, basename only
      if (!existsSync(file)) return reply.code(404).send({ code: 'NO_THUMB' });
      const r = await send(req.raw, file, { maxAge: 0, dotfiles: 'deny' });
      return reply.code(r.statusCode).headers(r.headers).send(r.stream);
   });

   /** Original media with HTTP Range (video seeking). Re-checked against approved roots on every request. */
   app.get('/api/assets/:id/media', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const row = p.success ? repo.get(p.data.id) : undefined;
      if (!row) return reply.code(404).send({ code: 'NOT_FOUND' });
      let real: string;
      try {
         real = await resolveInsideRoots(row.path, ctx.mediaRoots());
      } catch (e) {
         if (e instanceof PathError) return reply.code(e.code === 'NOT_FOUND' ? 404 : 403).send({ code: e.code });
         throw e;
      }
      const r = await send(req.raw, real, { maxAge: 0, dotfiles: 'allow', acceptRanges: true });
      return reply.code(r.statusCode).headers(r.headers).send(r.stream);
   });

   app.post('/api/assets/:id/relink', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const body = PathBody.safeParse(req.body);
      const row = p.success ? repo.get(p.data.id) : undefined;
      if (!row || !body.success) return reply.code(404).send({ code: 'NOT_FOUND' });
      let real: string;
      try {
         real = await resolveInsideRoots(body.data.path, ctx.settings.approvedRoots);
      } catch (e) {
         if (e instanceof PathError) return reply.code(400).send({ code: e.code, message: e.message });
         throw e;
      }
      const hash = await hashFile(real, AbortSignal.timeout(120_000));
      if (hash !== row.hash) return reply.code(409).send({ code: 'HASH_MISMATCH', message: '원래 파일과 내용이 다릅니다' });
      repo.relink(row.id, real, Math.round((await stat(real)).mtimeMs));
      return repo.dto(row.id);
   });

   app.patch('/api/assets/:id', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const body = PatchBody.safeParse(req.body);
      if (!p.success || !body.success || !repo.get(p.data.id)) return reply.code(400).send({ code: 'INVALID' });
      repo.update(p.data.id, body.data);
      return repo.dto(p.data.id);
   });

   /** Removes the library record and its derived thumbnail. The original file is never touched. */
   app.delete('/api/assets/:id', async (req, reply) => {
      const p = Id.safeParse(req.params);
      const row = p.success ? repo.get(p.data.id) : undefined;
      if (!row) return reply.code(404).send({ code: 'NOT_FOUND' });
      if (row.thumb_file) rmSync(path.join(ctx.layout.thumbs, path.basename(row.thumb_file)), { force: true });
      repo.remove(row.id);
      return { ok: true, originalKept: row.path };
   });
}
