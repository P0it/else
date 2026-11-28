import Database from 'better-sqlite3';
import { copyFileSync, existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export type Db = Database.Database;

const MIGRATIONS_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');

export function openDb(file: string): Db {
   const db = new Database(file);
   db.pragma('journal_mode = WAL');
   db.pragma('foreign_keys = ON');
   db.pragma('busy_timeout = 3000');
   return db;
}

type MigrateOptions = { dbFile: string; backupDir: string; extraDirs?: string[] };

function listMigrations(dirs: string[]) {
   const files = new Map<string, string>();
   for (const dir of dirs) {
      if (!existsSync(dir)) continue;
      for (const f of readdirSync(dir).filter((n) => /^\d{3}_[\w-]+\.sql$/.test(n))) files.set(f, path.join(dir, f));
   }
   return [...files.entries()].sort(([a], [b]) => a.localeCompare(b));
}

function stamp() {
   return new Date().toISOString().replace(/[:.]/g, '-');
}

/**
 * Apply pending SQL migrations in order. Each file runs in its own transaction (all-or-nothing).
 * If the database already had applied migrations and something is pending, the DB file is copied to backupDir first.
 */
export function migrate(db: Db, opts: MigrateOptions): { applied: string[]; backup?: string } {
   db.exec('create table if not exists schema_migrations (name text primary key, applied_at text not null)');
   const done = new Set((db.prepare('select name from schema_migrations').all() as { name: string }[]).map((r) => r.name));
   const pending = listMigrations([MIGRATIONS_DIR, ...(opts.extraDirs ?? [])]).filter(([name]) => !done.has(name));
   if (pending.length === 0) return { applied: [] };

   let backup: string | undefined;
   if (done.size > 0 && existsSync(opts.dbFile) && statSync(opts.dbFile).size > 0) {
      db.pragma('wal_checkpoint(TRUNCATE)');
      backup = path.join(opts.backupDir, `else-${stamp()}-before-${pending[0][0].replace('.sql', '')}.db`);
      copyFileSync(opts.dbFile, backup);
   }

   const applied: string[] = [];
   const record = db.prepare('insert into schema_migrations(name, applied_at) values (?, ?)');
   for (const [name, file] of pending) {
      const sql = readFileSync(file, 'utf8');
      db.transaction(() => {
         db.exec(sql);
         record.run(name, new Date().toISOString());
      })();
      applied.push(name);
   }
   return { applied, backup };
}
