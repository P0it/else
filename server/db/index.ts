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
      try {
         db.transaction(() => {
            db.exec(sql);
            record.run(name, new Date().toISOString());
         })();
      } catch (err) {
         throw new MigrationError(name, opts.dbFile, opts.backupDir, applied, err);
      }
      applied.push(name);
   }
   return { applied, backup };
}

/**
 * A migration that does not fit the existing database, typically one made by an older or abandoned branch
 * (2026-12-20: a Mac DB from the dropped M3 branch already had renders.approved_at). The failing file was rolled back;
 * the message says which DB, which file, and the safe way out (move the DB aside, never delete it).
 */
export class MigrationError extends Error {
   constructor(
      readonly migration: string,
      readonly dbFile: string,
      backupDir: string,
      readonly appliedBefore: string[],
      cause: unknown,
   ) {
      const reason = cause instanceof Error ? cause.message : String(cause);
      super(
         [
            `데이터베이스 마이그레이션 ${migration} 을(를) 적용하지 못했습니다: ${reason}`,
            `데이터베이스: ${dbFile}`,
            '이 파일은 지금 코드와 다른 버전(예: 병합하지 않은 브랜치)에서 만들어졌을 수 있습니다. 실패한 마이그레이션은 되돌렸습니다.',
            `계속하려면 서버를 끈 뒤 ${path.basename(dbFile)}, ${path.basename(dbFile)}-wal, ${path.basename(dbFile)}-shm 을 ${backupDir} 안의 새 폴더로 옮기고 다시 켜세요. 새 데이터베이스가 만들어지고, 옮긴 파일은 그대로 남습니다.`,
         ].join('\n'),
         { cause },
      );
      this.name = 'MigrationError';
   }
}
