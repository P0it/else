// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let app: FastifyInstance;
let ws: ReturnType<typeof tempWorkspace>;

beforeEach(async () => {
   ws = tempWorkspace();
   app = await buildApp({ workspace: ws.dir, allowedOrigins: [ORIGIN], approvedRoots: [] });
});
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

describe('security hooks', () => {
   it('health responds on localhost', async () => {
      const r = await app.inject({ method: 'GET', url: '/api/health', headers: { host: HOST } });
      expect(r.statusCode).toBe(200);
      expect(r.json()).toMatchObject({ ok: true });
   });

   it('rejects a foreign Host header (DNS rebinding)', async () => {
      const r = await app.inject({ method: 'GET', url: '/api/health', headers: { host: 'evil.example:5174' } });
      expect(r.statusCode).toBe(403);
   });

   it('rejects state-changing requests from a foreign Origin', async () => {
      const r = await app.inject({ method: 'POST', url: '/api/health/ping', headers: { host: HOST, origin: 'http://evil.example' }, payload: {} });
      expect(r.statusCode).toBe(403);
   });

   it('rejects state-changing requests with no Origin', async () => {
      const r = await app.inject({ method: 'POST', url: '/api/health/ping', headers: { host: HOST }, payload: {} });
      expect(r.statusCode).toBe(403);
   });

   it('accepts state-changing requests from the app origin and never emits CORS headers', async () => {
      const r = await app.inject({ method: 'POST', url: '/api/health/ping', headers: { host: HOST, origin: ORIGIN }, payload: {} });
      expect(r.statusCode).toBe(200);
      expect(r.headers['access-control-allow-origin']).toBeUndefined();
   });
});
