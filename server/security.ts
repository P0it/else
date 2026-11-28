import type { FastifyInstance, FastifyRequest } from 'fastify';

const LOCAL_HOSTS = new Set(['127.0.0.1', 'localhost', '[::1]']);
const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function hostname(hostHeader: string | undefined) {
   if (!hostHeader) return '';
   if (hostHeader.startsWith('[')) return hostHeader.slice(0, hostHeader.indexOf(']') + 1);
   return hostHeader.split(':')[0].toLowerCase();
}

/**
 * Localhost-only guard:
 *  - Host must be a loopback name (blocks DNS-rebinding).
 *  - State-changing methods need an Origin from the allowlist (blocks cross-site requests).
 *  - No CORS headers are ever emitted.
 */
export function registerSecurity(app: FastifyInstance, allowedOrigins: string[]) {
   const origins = new Set(allowedOrigins);
   app.addHook('onRequest', async (req: FastifyRequest, reply) => {
      if (!LOCAL_HOSTS.has(hostname(req.headers.host))) {
         return reply.code(403).send({ error: 'FORBIDDEN_HOST' });
      }
      if (!SAFE_METHODS.has(req.method)) {
         const origin = req.headers.origin;
         if (!origin || !origins.has(origin)) {
            return reply.code(403).send({ error: 'FORBIDDEN_ORIGIN' });
         }
      }
   });
}
