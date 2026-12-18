import Fastify, { type FastifyInstance } from 'fastify';
import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { registerSecurity } from './security';
import { ensureWorkspace } from './workspace';
import { migrate, openDb } from './db';
import { loadSettings } from './settings';
import { createToolsCache } from './tools';
import { registerSettingsRoutes } from './routes/settings';
import type { AppContext } from './context';
import { createJobQueue } from './jobs/queue';
import { selftestHandler } from './jobs/handlers/selftest';
import { registerJobRoutes } from './routes/jobs';
import { registerAssetRoutes } from './routes/assets';
import { createAssetRepo } from './assets/repo';
import { importAssetsHandler } from './jobs/handlers/import-assets';
import { registerCreativeRoutes } from './routes/creative';
import { createCreativeRepo } from './creative/repo';
import { registerExportBackupRoutes } from './routes/export-backup';
import { registerEditRoutes } from './routes/edit';
import { createEditRepo } from './edit/repo';
import { renderEditHandler } from './jobs/handlers/render-edit';
import { exportRenderHandler } from './jobs/handlers/export-render';
import { transcribeEditHandler } from './jobs/handlers/transcribe-edit';
import { createReviewRepo } from './review/repo';
import { registerReviewRoutes } from './routes/review';

export type AppOptions = {
   workspace: string;
   allowedOrigins: string[];
   /** Default approved roots, seeded on first boot only. */
   approvedRoots: string[];
   logger?: boolean;
   toolsEnv?: NodeJS.ProcessEnv;
   /** Fonts for burned-in captions (default: the bundled Pretendard OTFs). */
   fontsDir?: string;
};

const DEFAULT_FONTS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules', 'pretendard', 'dist', 'public', 'static');
export const WHISPER_MODEL_FILE = 'ggml-small.bin';

export const VERSION = '0.8.0-m3c';

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
   const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 1024 * 1024 });
   registerSecurity(app, opts.allowedOrigins);

   const layout = ensureWorkspace(opts.workspace);
   const db = openDb(layout.dbFile);
   const migration = migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups });
   if (migration.applied.length) app.log.info({ migration }, 'migrations applied');

   const ctx: AppContext = {
      db,
      layout,
      settings: loadSettings(db, { approvedRoots: opts.approvedRoots }),
      tools: createToolsCache({ env: opts.toolsEnv ?? process.env }),
   };

   const env = opts.toolsEnv ?? process.env;
   /** Local whisper.cpp model: ELSE_WHISPER_MODEL, else workspace/models/ggml-small.bin. Never downloaded by the app. */
   const whisperModel = () => {
      const p = env.ELSE_WHISPER_MODEL || path.join(layout.models, WHISPER_MODEL_FILE);
      return existsSync(p) ? p : undefined;
   };
   const assets = createAssetRepo(db);
   const edits = createEditRepo(db);
   const review = createReviewRepo(db);
   const creative = createCreativeRepo(db);
   const queue = createJobQueue(db, {
      'tools.selftest': selftestHandler(env),
      'assets.import': importAssetsHandler({ repo: assets, thumbsDir: layout.thumbs, roots: () => ctx.settings.approvedRoots, env }),
      'edit.render': renderEditHandler({ edits, assets, rendersDir: layout.renders, fontsDir: opts.fontsDir ?? DEFAULT_FONTS, roots: () => ctx.settings.approvedRoots, env }),
      'edit.transcribe': transcribeEditHandler({ edits, assets, tempDir: layout.temp, model: () => whisperModel(), roots: () => ctx.settings.approvedRoots, env }),
      'review.export': exportRenderHandler({
         edits,
         review,
         creative,
         assets,
         rendersDir: layout.renders,
         exportsDir: layout.exports,
         roots: () => ctx.settings.approvedRoots,
         env,
         ffmpegVersion: async () => (await ctx.tools()).ffmpeg.version,
      }),
   });
   const interrupted = queue.recoverInterrupted();
   if (interrupted) app.log.warn({ interrupted }, 'jobs marked interrupted after restart');
   queue.start();

   app.addHook('onClose', async () => {
      queue.abortAll();
      db.close();
   });

   app.get('/api/health', async () => ({ ok: true, version: VERSION }));
   // Lightweight state-changing endpoint used to verify the Origin guard end-to-end.
   app.post('/api/health/ping', async () => ({ ok: true }));

   registerSettingsRoutes(app, ctx);
   registerJobRoutes(app, queue);
   registerAssetRoutes(app, ctx, assets, queue);
   registerCreativeRoutes(app, creative, assets);
   registerExportBackupRoutes(app, ctx, creative, assets);
   registerEditRoutes(app, ctx, creative, edits, assets, queue, whisperModel);
   registerReviewRoutes(app, ctx, creative, edits, review, queue);
   return app;
}
