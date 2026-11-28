// @vitest-environment node
import { afterEach, beforeEach, expect, it } from 'vitest';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import Database from 'better-sqlite3';
import type { FastifyInstance } from 'fastify';
import { buildApp } from '../../server/app';
import { HOST, ORIGIN, tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let app: FastifyInstance;
const headers = { host: HOST, origin: ORIGIN };
const req = async (method: 'GET' | 'POST' | 'PATCH', url: string, payload?: unknown) => {
   const r = await app.inject({ method, url, headers, payload: payload as object });
   return { status: r.statusCode, body: r.body ? r.json() : null };
};

beforeEach(async () => {
   ws = tempWorkspace();
   mkdirSync(path.join(ws.dir, 'Videos'));
   app = await buildApp({ workspace: path.join(ws.dir, 'ws'), allowedOrigins: [ORIGIN], approvedRoots: [path.join(ws.dir, 'Videos')] });
});
afterEach(async () => {
   await app.close();
   ws.cleanup();
});

it('exports a project as Markdown + JSON into the workspace exports folder', async () => {
   const p = (await req('POST', '/api/projects', { title: '비 오는 도시: 4am?', mode: 'raw' })).body;
   await req('PATCH', `/api/projects/${p.id}`, { brief: { audience: '글로벌', mood: '고요' }, hooks: [{ id: 'A', text: '4:00 AM.' }] });
   const v1 = (await req('POST', `/api/projects/${p.id}/scripts`, { text: '승인된 본문' })).body;
   await req('POST', `/api/scripts/${v1.id}/approve`);
   await req('POST', `/api/projects/${p.id}/scripts`, { text: '작업 중 본문' });
   await req('POST', `/api/projects/${p.id}/shots`, { title: '횡단보도', prompt: 'wide shot of a crosswalk', durationSec: 6 });

   const r = await req('POST', `/api/projects/${p.id}/export`);
   expect(r.status).toBe(201);
   const dir = r.body.folder as string;
   expect(dir.startsWith(path.join(ws.dir, 'ws', 'exports'))).toBe(true);
   expect(path.basename(dir)).not.toMatch(/[:?]/); // safe folder name
   const md = readFileSync(path.join(dir, 'brief.md'), 'utf8');
   expect(md).toContain('# 비 오는 도시: 4am?');
   expect(md).toContain('글로벌');
   expect(md).toContain('승인된 본문');
   expect(md).not.toContain('작업 중 본문'); // only the approved script goes into the brief
   const prompts = readFileSync(path.join(dir, 'prompts.md'), 'utf8');
   expect(prompts).toContain('wide shot of a crosswalk');
   const json = JSON.parse(readFileSync(path.join(dir, 'project.json'), 'utf8'));
   expect(json.project.title).toBe('비 오는 도시: 4am?');
   expect(json.scripts).toHaveLength(2);
   expect(json.shots[0]).toMatchObject({ title: '횡단보도', durationSec: 6 });
   expect(json.exportedAt).toBeTruthy();
});

it('creates a consistent database backup and lists it', async () => {
   await req('POST', '/api/ideas', { title: '백업 확인용', lane: 'original' });
   const r = await req('POST', '/api/backups');
   expect(r.status).toBe(201);
   expect(existsSync(r.body.file)).toBe(true);
   const copy = new Database(r.body.file, { readonly: true });
   expect((copy.prepare('select title from ideas').get() as { title: string }).title).toBe('백업 확인용');
   copy.close();
   const list = (await req('GET', '/api/backups')).body.backups;
   expect(list.map((b: { name: string }) => b.name)).toContain(path.basename(r.body.file));
});
