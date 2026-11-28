import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** Isolated temp workspace per test; never touches the owner's real workspace. */
export function tempWorkspace(prefix = 'else-test-') {
   const dir = mkdtempSync(path.join(tmpdir(), prefix));
   return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

export const ORIGIN = 'http://127.0.0.1:5173';
export const HOST = '127.0.0.1:5174';
