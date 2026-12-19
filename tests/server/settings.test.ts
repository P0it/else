// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import type { FastifyInstance } from 'fastify';
import { buildApp, type AppOptions } from '../../server/app';
import { openDb } from '../../server/db';
import { detectTools, FFMPEG_INSTALL_HINT } from '../../server/tools';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let videos: string;
let app: FastifyInstance | undefined;
const headers = { host: HOST, origin: ORIGIN };
const boot = async (extra: Partial<AppOptions> = {}) =>
   (app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [videos], ...extra }));

beforeEach(() => {
   ws = tempWorkspace();
   videos = path.join(ws.dir, 'Videos');
   mkdirSync(path.join(videos, 'trip'), { recursive: true });
   writeFileSync(path.join(videos, 'trip', 'a.mp4'), 'x');
   writeFileSync(path.join(videos, 'trip', 'notes.txt'), 'x');
   writeFileSync(path.join(videos, 'desktop.ini'), 'x');
});
afterEach(async () => {
   await app?.close();
   app = undefined;
   ws.cleanup();
});

describe('settings & approved roots', () => {
   it('seeds default roots and reports the workspace path', async () => {
      await boot();
      const r = (await app!.inject({ method: 'GET', url: '/api/settings', headers })).json();
      expect(r.workspace).toBe(path.join(ws.dir, 'ws'));
      expect(r.approvedRoots.map((x: { path: string }) => x.path)).toEqual([videos]);
      expect(r.approvedRoots[0].exists).toBe(true);
   });

   it('rejects a non-existent folder and a file with explicit codes', async () => {
      await boot();
      const missing = await app!.inject({ method: 'POST', url: '/api/settings/roots', headers, payload: { path: path.join(ws.dir, 'nope') } });
      expect(missing.statusCode).toBe(400);
      expect(missing.json().code).toBe('NOT_FOUND');
      const file = await app!.inject({ method: 'POST', url: '/api/settings/roots', headers, payload: { path: path.join(videos, 'trip', 'a.mp4') } });
      expect(file.json().code).toBe('NOT_A_DIRECTORY');
   });

   it('persists added roots across restarts and removes without touching files', async () => {
      await boot();
      const pics = path.join(ws.dir, 'Pictures');
      mkdirSync(pics);
      expect((await app!.inject({ method: 'POST', url: '/api/settings/roots', headers, payload: { path: pics } })).statusCode).toBe(200);
      await app!.close();
      await boot();
      let roots = (await app!.inject({ method: 'GET', url: '/api/settings', headers })).json().approvedRoots.map((x: { path: string }) => x.path);
      expect(roots).toContain(pics);
      await app!.inject({ method: 'DELETE', url: '/api/settings/roots', headers, payload: { path: pics } });
      roots = (await app!.inject({ method: 'GET', url: '/api/settings', headers })).json().approvedRoots.map((x: { path: string }) => x.path);
      expect(roots).not.toContain(pics);
   });

   it('boots with defaults and a warning when the stored settings JSON is corrupted', async () => {
      await boot();
      await app!.close();
      const db = openDb(path.join(ws.dir, 'ws', 'else.db'));
      db.prepare("update settings set value = '{not json' where key = 'approvedRoots'").run();
      db.close();
      await boot();
      const r = (await app!.inject({ method: 'GET', url: '/api/settings', headers })).json();
      expect(r.approvedRoots.map((x: { path: string }) => x.path)).toEqual([videos]);
      expect(r.warnings.join(' ')).toMatch(/approvedRoots/);
   });
});

describe('fs browsing', () => {
   it('lists roots, then only folders and media files inside a root', async () => {
      await boot();
      const top = (await app!.inject({ method: 'GET', url: '/api/fs/list', headers })).json();
      expect(top.entries.map((e: { path: string }) => e.path)).toEqual([videos]);
      const inner = (await app!.inject({ method: 'GET', url: `/api/fs/list?path=${encodeURIComponent(path.join(videos, 'trip'))}`, headers })).json();
      expect(inner.entries.map((e: { name: string }) => e.name)).toEqual(['a.mp4']);
      expect(inner.entries[0]).toMatchObject({ kind: 'file', mediaKind: 'video' });
   });

   it('refuses to list outside approved roots', async () => {
      await boot();
      const r = await app!.inject({ method: 'GET', url: `/api/fs/list?path=${encodeURIComponent(ws.dir)}`, headers });
      expect(r.statusCode).toBe(403);
      expect(r.json().code).toBe('OUTSIDE_ROOT');
   });
});

describe('tool detection', () => {
   it('reports missing ffmpeg with an install hint and never crashes', async () => {
      const t = await detectTools({ env: { PATH: '' }, wingetRoot: path.join(ws.dir, 'none'), claudeCommand: null });
      expect(t.ffmpeg.status).toBe('missing');
      expect(t.ffmpeg.hint).toContain(FFMPEG_INSTALL_HINT);
      expect(t.claude.status).toBe('missing');
   });

   it('claude status payload never contains an email address', async () => {
      const t = await detectTools({ env: process.env, claudeCommand: undefined });
      expect(JSON.stringify(t.claude)).not.toMatch(/@/);
   });
});
