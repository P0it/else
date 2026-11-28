// Restore the else. database from a backup file. Run with the app stopped:
//   pnpm restore workspace/backups/else-2026-11-29T10-00-00-manual.db
// Safety: refuses while the API answers on 127.0.0.1, and first copies the current DB to backups/ (nothing is deleted).
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// same default as server/config.ts: <project>/workspace
const workspace = process.env.ELSE_WORKSPACE ?? fileURLToPath(new URL('../workspace', import.meta.url));
mkdirSync(path.join(workspace, 'backups'), { recursive: true });
const port = process.env.ELSE_API_PORT ?? '5174';
const source = process.argv[2];

if (!source || !existsSync(source)) {
   console.error('사용법: pnpm restore <백업 파일 경로>');
   process.exit(1);
}
try {
   const r = await fetch(`http://127.0.0.1:${port}/api/health`, { signal: AbortSignal.timeout(1500) });
   if (r.ok) {
      console.error('앱이 실행 중입니다. pnpm dev를 종료한 뒤 다시 실행하세요.');
      process.exit(1);
   }
} catch {
   /* server not running — good */
}

const db = path.join(workspace, 'else.db');
const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
if (existsSync(db)) {
   const safety = path.join(workspace, 'backups', `else-${stamp}-before-restore.db`);
   copyFileSync(db, safety);
   console.log(`현재 DB를 먼저 보관했습니다: ${safety}`);
}
copyFileSync(source, db);
for (const side of ['-wal', '-shm']) rmSync(db + side, { force: true }); // stale WAL from the replaced DB
console.log(`복원 완료: ${source} → ${db}`);
