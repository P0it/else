import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/**
 * Isolated temp workspace per test; never touches the owner's real workspace.
 * Realpath'd because macOS tmpdir (/var/folders) is a symlink to /private/var and the
 * server stores resolved paths.
 */
export function tempWorkspace(prefix = 'else-test-') {
   const dir = realpathSync(mkdtempSync(path.join(tmpdir(), prefix)));
   return { dir, cleanup: () => rmSync(dir, { recursive: true, force: true }) };
}

export const ORIGIN = 'http://127.0.0.1:5173';
export const HOST = '127.0.0.1:5174';
