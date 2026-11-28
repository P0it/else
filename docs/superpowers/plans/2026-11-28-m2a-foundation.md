# M2a Local Server Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans (owner asked for no subagents). Checkbox steps.

**Goal:** A localhost API with SQLite persistence, migrations + backup, settings/approved roots, path safety, tool health and a real job queue, surfaced in Settings, Jobs and Today.

**Architecture:** see `docs/superpowers/specs/2026-11-28-m2-design.md`. `server/` is a separate TS program (tsx). `buildApp(opts)` returns a Fastify instance so tests use `app.inject()` against a temp workspace.

**Tech Stack:** fastify 5, better-sqlite3 13, zod 4, tsx, concurrently, @tanstack/react-query, vitest (node env for server tests).

**Spec:** `docs/superpowers/specs/2026-11-28-m2-design.md`, `else-handoff-v03/PRD.md` §7, FR-07, §9.

## Global Constraints
- Bind `127.0.0.1` only. API port 5174 (dev), e2e uses isolated ports 5183/5184 and a temp workspace under `test-results/`.
- Tests never touch `D:\else-workspace`; they create temp dirs.
- No shell strings: `execFile`/`spawn(binary, args[])` only.
- Never print or store the Claude account email.
- UI keeps else/ui governance (lint rule applies to new feature code).
- Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Review Focus
1. Windows path edge cases: different drive letter case (`d:\` vs `D:\`), trailing slashes, `..` segments, junction pointing outside a root → must be rejected or normalized. Test in Task 2.
2. Corrupted/unknown settings JSON in the DB → server still boots with defaults and reports the problem. Test in Task 3.
3. Server restart while a job is running → job becomes `interrupted`, never stays `running`. Test in Task 4.
4. Request with `Origin: http://evil.example` or wrong `Host` → 403 and no state change. Test in Task 1.
5. FFmpeg missing → health reports `missing` with install hint; nothing crashes. Test in Task 3.

---

### Task 1: Server skeleton, security hooks, dev launcher
**Files:** `server/app.ts` (`buildApp({ workspace, allowedOrigins, logger? }): Promise<FastifyInstance>`), `server/main.ts`, `server/config.ts` (`loadConfig(env)` → `{ workspace, port, host, allowedOrigins }`), `server/security.ts`, `server/tsconfig.json`, `vite.config.ts` (proxy `/api`), `package.json` scripts (`dev` = concurrently web+api, `dev:api`, `dev:web`), `vitest.config.ts` (project for `tests/server/**` node env); test `tests/server/security.test.ts`.
**Tests:** `GET /api/health` 200 with `{ ok: true, version }`; foreign Origin POST → 403; wrong Host → 403; no `access-control-allow-origin` header on responses.

### Task 2: Workspace, DB, migrations + backup, path safety
**Files:** `server/workspace.ts` (`ensureWorkspace(root)` creates `cache/thumbs`, `cache/proxies`, `exports`, `backups`, `logs`), `server/db/index.ts` (`openDb(file)`, `migrate(db, dir, { backupDir, dbFile })` → `{ applied: string[], backup?: string }`), `server/db/migrations/001_init.sql` (settings, jobs, job_events), `server/paths.ts` (`resolveInsideRoots(input, roots): Promise<string>` throws `PathError` codes `NOT_FOUND|OUTSIDE_ROOT|NOT_ALLOWED`); tests `tests/server/db.test.ts`, `tests/server/paths.test.ts`.
**Tests:** migrations idempotent; backup file created only when a migration is pending; `..` escape rejected; drive-letter case normalized; junction (`fs.symlink(..., 'junction')`) to outside rejected; file inside root resolved to realpath.

### Task 3: Settings, approved roots, tool health
**Files:** `server/settings.ts` (`getSettings(db)`, `updateSettings(db, patch)`; defaults: approvedRoots from config), `server/tools.ts` (`detectTools(env)` → `{ ffmpeg: {status, version?, path?}, ffprobe, claude: {status: 'logged_in'|'logged_out'|'missing', plan?} }`, cached 60 s), routes `GET/PUT /api/settings`, `POST /api/settings/roots` `{ path }`, `DELETE /api/settings/roots` `{ path }`, `GET /api/tools`, `GET /api/fs/list?path=` (dirs + media files inside roots); test `tests/server/settings.test.ts`.
**Tests:** adding a non-existent folder → 400 `NOT_FOUND`; adding a file → 400; roots persisted across `buildApp` restarts; corrupted settings row → defaults + `warnings`; missing ffmpeg (env pointing nowhere, PATH cleared) → `status: 'missing'`; claude status never contains `@`.

### Task 4: Job queue
**Files:** `server/jobs/queue.ts` (`createJobQueue(db, handlers, { concurrency: 1 })` → `{ enqueue(type, input, { parentId? }), cancel(id), retry(id), recoverInterrupted(), list(), get(id) }`), `server/jobs/types.ts` (handler signature `(ctx: { input, signal, log(level,msg), progress(n|null) }) => Promise<output>`), `server/jobs/handlers/diagnostic.ts` (`tools.selftest`: runs `ffmpeg -hide_banner -version` via spawn with signal), routes `GET /api/jobs`, `GET /api/jobs/:id` (with events), `POST /api/jobs` `{ type: 'tools.selftest' }`, `POST /api/jobs/:id/cancel`, `POST /api/jobs/:id/retry`; test `tests/server/jobs.test.ts`.
**Tests:** failing handler → `failed` with error + event; retry creates new job with `parent_id`; cancel of a running `spawn('node', ['-e','setInterval(()=>{},1000)'])` handler kills the child (pid gone) and status `canceled`; rows left `running` become `interrupted` after `recoverInterrupted()` (simulated restart); concurrency 1 (second job stays `queued` while first runs).

### Task 5: Client wiring — Settings, Jobs, Today
**Files:** `src/lib/api.ts` (typed fetch helpers + `ApiError`), `src/app/query.tsx` (QueryClientProvider), `src/features/settings/SettingsPage.tsx`, `src/features/jobs/JobsPage.tsx`, `src/patterns/JobRow.tsx`, update `TodayPage` jobs panel (real jobs; empty state unchanged), router; tests `tests/unit/jobs-settings.test.tsx` (msw-free: inject a fake fetch via `setApiFetch`), e2e `tests/e2e/m2a.spec.ts` against the isolated server.
**UI:** Settings — workspace path (read-only), approved roots list with add (path input + validation error text) / remove (confirm; never deletes files), tools status (FFmpeg/ffprobe version or install hint; Claude CLI logged-in + plan only), privacy & spend policy text. Jobs — real list (status chip, type label, created/finished times, attempt), detail drawer with events, cancel/retry buttons, "자가 진단 실행" (enqueue `tools.selftest`), honest empty state. API down → ErrorState with retry.
**Tests:** unit: settings shows validation error from 400; jobs empty state; failed job shows retry. e2e (isolated ports + temp workspace): run self-test → succeeded with an ffmpeg version event; add an invalid root → error text; screenshots Settings/Jobs at both viewports; axe 0 serious.
