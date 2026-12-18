import { randomUUID } from 'node:crypto';
import type { Db } from '../db';

export type JobStatus = 'queued' | 'running' | 'waiting_user' | 'succeeded' | 'failed' | 'canceled' | 'interrupted';
export type JobEvent = { id: number; at: string; level: 'info' | 'warn' | 'error'; message: string };
export type Job = {
   id: string;
   type: string;
   status: JobStatus;
   input: unknown;
   output: unknown;
   error: string | null;
   progress: number | null;
   attempt: number;
   parentId: string | null;
   createdAt: string;
   startedAt: string | null;
   finishedAt: string | null;
};
export type JobWithEvents = Job & { events: JobEvent[] };

export type JobContext = {
   jobId: string;
   input: unknown;
   signal: AbortSignal;
   log: (level: JobEvent['level'], message: string) => void;
   /** 0..1 when measurable; null when not (UI then shows no fake progress). */
   progress: (value: number | null) => void;
};
export type JobHandler = (ctx: JobContext) => Promise<unknown>;

const WAIT_USER = Symbol('waitUser');
/** Return this from a handler to stop in 'waiting_user' (with output) until `resolveWaiting` finishes the job. */
export const waitForUser = (output: unknown) => ({ [WAIT_USER]: true as const, output });
const isWaitForUser = (v: unknown): v is ReturnType<typeof waitForUser> => typeof v === 'object' && v !== null && WAIT_USER in v;
export type JobHandlers = Record<string, JobHandler>;

type Row = {
   id: string;
   type: string;
   status: JobStatus;
   input: string;
   output: string | null;
   error: string | null;
   progress: number | null;
   attempt: number;
   parent_id: string | null;
   created_at: string;
   started_at: string | null;
   finished_at: string | null;
};

const now = () => new Date().toISOString();
const parse = (s: string | null) => (s == null ? null : JSON.parse(s));
const toJob = (r: Row): Job => ({
   id: r.id,
   type: r.type,
   status: r.status,
   input: parse(r.input),
   output: parse(r.output),
   error: r.error,
   progress: r.progress,
   attempt: r.attempt,
   parentId: r.parent_id,
   createdAt: r.created_at,
   startedAt: r.started_at,
   finishedAt: r.finished_at,
});

const RETRYABLE: JobStatus[] = ['failed', 'canceled', 'interrupted'];

/** Persistent job queue. Heavy work runs with bounded concurrency (default 1). */
export function createJobQueue(db: Db, handlers: JobHandlers, opts: { concurrency?: number; onCancelWaiting?: (jobId: string) => void } = {}) {
   const concurrency = opts.concurrency ?? 1;
   const running = new Map<string, AbortController>();
   let idleWaiters: (() => void)[] = [];

   const addEvent = db.prepare('insert into job_events(job_id, at, level, message) values (?, ?, ?, ?)');
   const getRow = db.prepare('select * from jobs where id = ?');
   const log = (id: string, level: JobEvent['level'], message: string) => addEvent.run(id, now(), level, message.slice(0, 2000));

   const get = (id: string): JobWithEvents | undefined => {
      const row = getRow.get(id) as Row | undefined;
      if (!row) return undefined;
      const events = db.prepare('select id, at, level, message from job_events where job_id = ? order by id').all(id) as JobEvent[];
      return { ...toJob(row), events };
   };

   const list = (limit = 50): Job[] =>
      (db.prepare('select * from jobs order by created_at desc, rowid desc limit ?').all(limit) as Row[]).map(toJob);

   const notifyIdle = () => {
      if (running.size === 0 && !(db.prepare("select 1 from jobs where status = 'queued' limit 1").get())) {
         idleWaiters.forEach((w) => w());
         idleWaiters = [];
      }
   };

   const pump = () => {
      while (running.size < concurrency) {
         const next = db.prepare("select * from jobs where status = 'queued' order by created_at, rowid limit 1").get() as Row | undefined;
         if (!next) break;
         start(next);
      }
      notifyIdle();
   };

   const start = (row: Row) => {
      const ctrl = new AbortController();
      running.set(row.id, ctrl);
      db.prepare("update jobs set status = 'running', started_at = ? where id = ?").run(now(), row.id);
      log(row.id, 'info', '시작');
      const handler = handlers[row.type];
      const ctx: JobContext = {
         jobId: row.id,
         input: parse(row.input),
         signal: ctrl.signal,
         log: (level, message) => log(row.id, level, message),
         progress: (v) => db.prepare('update jobs set progress = ? where id = ?').run(v == null ? null : Math.max(0, Math.min(1, v)), row.id),
      };
      Promise.resolve()
         .then(() => handler(ctx))
         .then(
            (output) => {
               if (isWaitForUser(output)) {
                  db.prepare("update jobs set status = 'waiting_user', output = ? where id = ?").run(JSON.stringify(output.output ?? null), row.id);
                  log(row.id, 'info', '검토 필요 — 사용자 결정을 기다립니다');
                  return;
               }
               db.prepare("update jobs set status = 'succeeded', output = ?, finished_at = ? where id = ?").run(JSON.stringify(output ?? null), now(), row.id);
               log(row.id, 'info', '완료');
            },
            (err: unknown) => {
               if (ctrl.signal.aborted) {
                  db.prepare("update jobs set status = 'canceled', finished_at = ? where id = ?").run(now(), row.id);
                  log(row.id, 'warn', '취소됨 — 자식 프로세스 종료');
               } else {
                  const message = err instanceof Error ? err.message : String(err);
                  db.prepare("update jobs set status = 'failed', error = ?, finished_at = ? where id = ?").run(message, now(), row.id);
                  log(row.id, 'error', message);
               }
            }
         )
         .finally(() => {
            running.delete(row.id);
            pump();
         });
   };

   const insert = (type: string, input: unknown, extra: { parentId?: string; attempt?: number } = {}) => {
      if (!handlers[type]) throw new Error(`unknown job type: ${type}`);
      const id = randomUUID();
      db.prepare('insert into jobs(id, type, status, input, attempt, parent_id, created_at) values (?, ?, ?, ?, ?, ?, ?)').run(
         id,
         type,
         'queued',
         JSON.stringify(input ?? {}),
         extra.attempt ?? 1,
         extra.parentId ?? null,
         now()
      );
      log(id, 'info', extra.parentId ? `재시도 (원본 ${extra.parentId.slice(0, 8)})` : '대기열에 추가');
      queueMicrotask(pump);
      return get(id)!;
   };

   return {
      enqueue: (type: string, input: unknown) => insert(type, input),
      retry(id: string) {
         const job = get(id);
         if (!job) throw new Error('not found');
         if (!RETRYABLE.includes(job.status)) throw new Error(`cannot retry a ${job.status} job`);
         return insert(job.type, job.input, { parentId: job.id, attempt: job.attempt + 1 });
      },
      cancel(id: string) {
         const job = get(id);
         if (!job) throw new Error('not found');
         if (job.status === 'queued') {
            db.prepare("update jobs set status = 'canceled', finished_at = ? where id = ?").run(now(), id);
            log(id, 'warn', '실행 전 취소됨');
         } else if (job.status === 'running') {
            running.get(id)?.abort();
         } else if (job.status === 'waiting_user') {
            db.prepare("update jobs set status = 'canceled', finished_at = ? where id = ?").run(now(), id);
            log(id, 'warn', '검토 대기 중 취소됨');
            opts.onCancelWaiting?.(id);
         }
         return get(id)!;
      },
      /** Finish a job that is waiting for the user. Returns false if it was not waiting (already decided or canceled). */
      resolveWaiting(id: string, output: unknown, message = '사용자 결정 반영 — 완료') {
         const changed = db
            .prepare("update jobs set status = 'succeeded', output = ?, finished_at = ? where id = ? and status = 'waiting_user'")
            .run(JSON.stringify(output ?? null), now(), id).changes;
         if (changed) log(id, 'info', message);
         return changed > 0;
      },
      /** Call once at boot before pumping: anything still 'running' belonged to a process that died. */
      recoverInterrupted() {
         const rows = db.prepare("select id from jobs where status = 'running'").all() as { id: string }[];
         for (const r of rows) {
            db.prepare("update jobs set status = 'interrupted', finished_at = ? where id = ?").run(now(), r.id);
            log(r.id, 'warn', '서버 재시작으로 중단됨 — 다시 시도할 수 있습니다');
         }
         return rows.length;
      },
      start: () => queueMicrotask(pump),
      get,
      list,
      idle: () => new Promise<void>((resolve) => {
         idleWaiters.push(resolve);
         queueMicrotask(notifyIdle);
      }),
      abortAll: () => running.forEach((c) => c.abort()),
   };
}

export type JobQueue = ReturnType<typeof createJobQueue>;
