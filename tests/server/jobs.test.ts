// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import path from 'node:path';
import { openDb, migrate, type Db } from '../../server/db';
import { ensureWorkspace } from '../../server/workspace';
import { createJobQueue, type JobHandlers } from '../../server/jobs/queue';
import { runProcess } from '../../server/jobs/process';
import { buildApp } from '../../server/app';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let db: Db;
beforeEach(() => {
   ws = tempWorkspace();
   const layout = ensureWorkspace(ws.dir);
   db = openDb(layout.dbFile);
   migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups });
});
afterEach(() => {
   db.close();
   ws.cleanup();
});

const alive = (pid: number) => {
   try {
      process.kill(pid, 0);
      return true;
   } catch {
      return false;
   }
};
const until = async (fn: () => boolean, ms = 5000) => {
   const t = Date.now();
   while (!fn()) {
      if (Date.now() - t > ms) throw new Error('timeout');
      await new Promise((r) => setTimeout(r, 25));
   }
};

const handlers: JobHandlers = {
   'test.fail': async ({ log }) => {
      log('info', 'about to fail');
      throw new Error('boom');
   },
   'test.ok': async ({ input, progress }) => {
      progress(1);
      return { echo: input };
   },
   'test.sleep': async ({ signal, log }) => {
      await runProcess(process.execPath, ['-e', 'setInterval(()=>{},1000)'], {
         signal,
         onSpawn: (pid) => log('info', `pid ${pid}`),
      });
      return {};
   },
};

describe('job queue', () => {
   it('a failing job is visible as failed with its error and events', async () => {
      const q = createJobQueue(db, handlers);
      const job = q.enqueue('test.fail', {});
      await q.idle();
      const got = q.get(job.id)!;
      expect(got.status).toBe('failed');
      expect(got.error).toBe('boom');
      expect(got.events.map((e) => e.message)).toEqual(expect.arrayContaining(['about to fail']));
   });

   it('retry creates a new run linked to the original', async () => {
      const q = createJobQueue(db, handlers);
      const first = q.enqueue('test.fail', { a: 1 });
      await q.idle();
      const second = q.retry(first.id);
      expect(second.id).not.toBe(first.id);
      expect(second.parentId).toBe(first.id);
      expect(second.attempt).toBe(2);
      expect(second.input).toEqual({ a: 1 });
      await q.idle();
      expect(q.get(first.id)!.status).toBe('failed'); // original run untouched
   });

   it('cancel terminates the job’s own child process', async () => {
      const q = createJobQueue(db, handlers);
      const job = q.enqueue('test.sleep', {});
      let pid = 0;
      await until(() => {
         const m = q.get(job.id)!.events.find((e) => e.message.startsWith('pid '));
         if (m) pid = Number(m.message.slice(4));
         return pid > 0;
      });
      expect(alive(pid)).toBe(true);
      q.cancel(job.id);
      await q.idle();
      expect(q.get(job.id)!.status).toBe('canceled');
      await until(() => !alive(pid));
   });

   it('runs one heavy job at a time', async () => {
      const q = createJobQueue(db, handlers, { concurrency: 1 });
      const a = q.enqueue('test.sleep', {});
      const b = q.enqueue('test.ok', {});
      await until(() => q.get(a.id)!.status === 'running');
      expect(q.get(b.id)!.status).toBe('queued');
      q.cancel(a.id);
      await q.idle();
      expect(q.get(b.id)!.status).toBe('succeeded');
   });

   it('jobs left running by a dead process become interrupted on recovery', async () => {
      db.prepare("insert into jobs(id, type, status, input, created_at, started_at) values ('j1','test.ok','running','{}',?,?)").run(
         new Date().toISOString(),
         new Date().toISOString()
      );
      const q = createJobQueue(db, handlers);
      expect(q.recoverInterrupted()).toBe(1);
      const j = q.get('j1')!;
      expect(j.status).toBe('interrupted');
      expect(j.events.at(-1)!.message).toMatch(/재시작/);
   });

   it('unknown job types are rejected', () => {
      const q = createJobQueue(db, handlers);
      expect(() => q.enqueue('rm -rf', {})).toThrow(/unknown job type/);
   });
});

describe('jobs API', () => {
   it('only allowlisted job types can be enqueued over HTTP; self-test runs real ffmpeg', async () => {
      const app = await buildApp({ workspace: path.join(ws.dir, 'api'), allowedOrigins: [ORIGIN], approvedRoots: [] });
      const headers = { host: HOST, origin: ORIGIN };
      const bad = await app.inject({ method: 'POST', url: '/api/jobs', headers, payload: { type: 'test.sleep' } });
      expect(bad.statusCode).toBe(400);
      const ok = await app.inject({ method: 'POST', url: '/api/jobs', headers, payload: { type: 'tools.selftest' } });
      expect(ok.statusCode).toBe(201);
      const id = ok.json().id;
      let job;
      const t = Date.now();
      do {
         job = (await app.inject({ method: 'GET', url: `/api/jobs/${id}`, headers })).json();
         if (job.status === 'succeeded' || job.status === 'failed') break;
         await new Promise((r) => setTimeout(r, 50));
      } while (Date.now() - t < 10000);
      expect(job.status).toBe('succeeded');
      expect(job.output.ffmpeg).toMatch(/\d/);
      const list = (await app.inject({ method: 'GET', url: '/api/jobs', headers })).json();
      expect(list.jobs[0].id).toBe(id);
      await app.close();
   });
});
