import Fastify, { type FastifyInstance } from 'fastify';
import { registerSecurity } from './security';
import { ensureWorkspace } from './workspace';
import { migrate, openDb } from './db';
import { loadSettings } from './settings';
import { createToolsCache } from './tools';
import { registerSettingsRoutes } from './routes/settings';
import type { AppContext } from './context';

export type AppOptions = {
   workspace: string;
   allowedOrigins: string[];
   /** Default approved roots, seeded on first boot only. */
   approvedRoots: string[];
   logger?: boolean;
   toolsEnv?: NodeJS.ProcessEnv;
};

export const VERSION = '0.2.0-m2a';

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

   app.addHook('onClose', async () => db.close());

   app.get('/api/health', async () => ({ ok: true, version: VERSION }));
   // Lightweight state-changing endpoint used to verify the Origin guard end-to-end.
   app.post('/api/health/ping', async () => ({ ok: true }));

   registerSettingsRoutes(app, ctx);
   return app;
}
