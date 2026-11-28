// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { existsSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { openDb, migrate } from '../../server/db';
import { ensureWorkspace } from '../../server/workspace';
import { tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
beforeEach(() => (ws = tempWorkspace()));
afterEach(() => ws.cleanup());

describe('workspace + migrations', () => {
   it('creates the workspace layout', () => {
      const layout = ensureWorkspace(ws.dir);
      for (const d of ['cache/thumbs', 'cache/proxies', 'exports', 'backups', 'logs']) expect(existsSync(path.join(ws.dir, d))).toBe(true);
      expect(layout.dbFile).toBe(path.join(ws.dir, 'else.db'));
   });

   it('applies the initial migration once and is idempotent', () => {
      const layout = ensureWorkspace(ws.dir);
      const db = openDb(layout.dbFile);
      const first = migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups });
      expect(first.applied).toContain('001_init.sql');
      const second = migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups });
      expect(second.applied).toEqual([]);
      const tables = (db.prepare("select name from sqlite_master where type='table'").all() as { name: string }[]).map((r) => r.name);
      expect(tables).toEqual(expect.arrayContaining(['settings', 'jobs', 'job_events', 'schema_migrations']));
      db.close();
   });

   it('backs up an existing database before applying a pending migration, not when nothing is pending', () => {
      const layout = ensureWorkspace(ws.dir);
      const db = openDb(layout.dbFile);
      migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups });
      expect(readdirSync(layout.backups)).toHaveLength(0); // fresh DB: nothing to back up
      const extra = path.join(ws.dir, 'extra-migrations');
      mkdirSync(extra);
      writeFileSync(path.join(extra, '999_test.sql'), 'create table t_extra(x integer);');
      const r = migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups, extraDirs: [extra] });
      expect(r.applied).toEqual(['999_test.sql']);
      expect(r.backup && existsSync(r.backup)).toBe(true);
      migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups, extraDirs: [extra] });
      expect(readdirSync(layout.backups)).toHaveLength(1);
      db.close();
   });

   it('rolls back a failing migration and leaves no partial schema', () => {
      const layout = ensureWorkspace(ws.dir);
      const db = openDb(layout.dbFile);
      migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups });
      const extra = path.join(ws.dir, 'bad');
      mkdirSync(extra);
      writeFileSync(path.join(extra, '998_bad.sql'), 'create table t_ok(x); this is not sql;');
      expect(() => migrate(db, { dbFile: layout.dbFile, backupDir: layout.backups, extraDirs: [extra] })).toThrow();
      const has = db.prepare("select count(*) c from sqlite_master where name='t_ok'").get() as { c: number };
      expect(has.c).toBe(0);
      db.close();
   });
});
