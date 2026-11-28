import { existsSync } from 'node:fs';
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { PathError, resolveInsideRoots } from '../paths';
import { mediaKindOf } from '../media';
import { addRoot, removeRoot, SettingsError } from '../settings';
import type { AppContext } from '../context';

const RootBody = z.object({ path: z.string().min(1).max(1024) });
const MAX_ENTRIES = 500;

export function registerSettingsRoutes(app: FastifyInstance, ctx: AppContext) {
   app.get('/api/settings', async () => ({
      workspace: ctx.layout.root,
      approvedRoots: ctx.settings.approvedRoots.map((p) => ({ path: p, exists: existsSync(p) })),
      warnings: ctx.settings.warnings,
   }));

   app.post('/api/settings/roots', async (req, reply) => {
      const body = RootBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'NOT_ALLOWED', message: '경로가 필요합니다' });
      try {
         ctx.settings = await addRoot(ctx.db, ctx.settings, body.data.path);
         return { approvedRoots: ctx.settings.approvedRoots };
      } catch (e) {
         if (e instanceof SettingsError) return reply.code(400).send({ code: e.code, message: e.message });
         throw e;
      }
   });

   app.delete('/api/settings/roots', async (req, reply) => {
      const body = RootBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'NOT_ALLOWED', message: '경로가 필요합니다' });
      ctx.settings = removeRoot(ctx.db, ctx.settings, body.data.path);
      return { approvedRoots: ctx.settings.approvedRoots };
   });

   app.get('/api/tools', async (req) => ctx.tools((req.query as { refresh?: string }).refresh === '1'));

   app.get('/api/fs/list', async (req, reply) => {
      const q = (req.query as { path?: string }).path;
      if (!q) {
         return {
            path: null,
            parent: null,
            entries: ctx.settings.approvedRoots.filter((p) => existsSync(p)).map((p) => ({ name: p, path: p, kind: 'dir' as const })),
         };
      }
      let dir: string;
      try {
         dir = await resolveInsideRoots(q, ctx.settings.approvedRoots);
      } catch (e) {
         if (e instanceof PathError) return reply.code(e.code === 'NOT_FOUND' ? 404 : 403).send({ code: e.code, message: e.message });
         throw e;
      }
      if (!(await stat(dir)).isDirectory()) return reply.code(400).send({ code: 'NOT_A_DIRECTORY', message: '폴더가 아닙니다' });
      const items = await readdir(dir, { withFileTypes: true });
      const entries = [];
      for (const it of items) {
         if (it.name.startsWith('.') || it.name.startsWith('$') || it.name.toLowerCase() === 'desktop.ini') continue;
         const full = path.join(dir, it.name);
         if (it.isDirectory()) entries.push({ name: it.name, path: full, kind: 'dir' as const });
         else if (it.isFile()) {
            const mediaKind = mediaKindOf(it.name);
            if (mediaKind) entries.push({ name: it.name, path: full, kind: 'file' as const, mediaKind, size: (await stat(full)).size });
         }
         if (entries.length >= MAX_ENTRIES) break;
      }
      entries.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === 'dir' ? -1 : 1));
      const atRoot = ctx.settings.approvedRoots.some((r) => path.resolve(r).toLowerCase() === dir.toLowerCase());
      return { path: dir, parent: atRoot ? null : path.dirname(dir), entries, truncated: items.length > MAX_ENTRIES };
   });
}
