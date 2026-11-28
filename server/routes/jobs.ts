import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import type { JobQueue } from '../jobs/queue';

/** Job types the UI may start directly. Internal types (imports, thumbnails) are enqueued by their own routes. */
export const PUBLIC_JOB_TYPES = ['tools.selftest'] as const;

const CreateBody = z.object({ type: z.enum(PUBLIC_JOB_TYPES) });
const Params = z.object({ id: z.string().uuid().or(z.string().min(1).max(64)) });

export function registerJobRoutes(app: FastifyInstance, queue: JobQueue) {
   app.get('/api/jobs', async (req) => {
      const limit = Math.min(200, Math.max(1, Number((req.query as { limit?: string }).limit ?? 50) || 50));
      return { jobs: queue.list(limit) };
   });

   app.get('/api/jobs/:id', async (req, reply) => {
      const { id } = Params.parse(req.params);
      const job = queue.get(id);
      return job ?? reply.code(404).send({ code: 'NOT_FOUND' });
   });

   app.post('/api/jobs', async (req, reply) => {
      const body = CreateBody.safeParse(req.body);
      if (!body.success) return reply.code(400).send({ code: 'UNKNOWN_JOB_TYPE', message: '허용되지 않은 작업 유형입니다' });
      return reply.code(201).send(queue.enqueue(body.data.type, {}));
   });

   app.post('/api/jobs/:id/cancel', async (req, reply) => {
      const { id } = Params.parse(req.params);
      if (!queue.get(id)) return reply.code(404).send({ code: 'NOT_FOUND' });
      return queue.cancel(id);
   });

   app.post('/api/jobs/:id/retry', async (req, reply) => {
      const { id } = Params.parse(req.params);
      if (!queue.get(id)) return reply.code(404).send({ code: 'NOT_FOUND' });
      try {
         return reply.code(201).send(queue.retry(id));
      } catch (e) {
         return reply.code(409).send({ code: 'NOT_RETRYABLE', message: (e as Error).message });
      }
   });
}
