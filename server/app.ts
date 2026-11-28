import Fastify, { type FastifyInstance } from 'fastify';
import { registerSecurity } from './security';

export type AppOptions = {
   workspace: string;
   allowedOrigins: string[];
   approvedRoots: string[];
   logger?: boolean;
};

export const VERSION = '0.2.0-m2a';

export async function buildApp(opts: AppOptions): Promise<FastifyInstance> {
   const app = Fastify({ logger: opts.logger ?? false, bodyLimit: 1024 * 1024 });
   registerSecurity(app, opts.allowedOrigins);

   app.get('/api/health', async () => ({ ok: true, version: VERSION }));
   // Lightweight state-changing endpoint used to verify the Origin guard end-to-end.
   app.post('/api/health/ping', async () => ({ ok: true }));

   return app;
}
