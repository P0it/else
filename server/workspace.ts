import { mkdirSync } from 'node:fs';
import path from 'node:path';

export type WorkspaceLayout = {
   root: string;
   dbFile: string;
   thumbs: string;
   proxies: string;
   exports: string;
   backups: string;
   logs: string;
};

/** Derived data only. Originals stay where the owner keeps them (referenced in place). */
export function ensureWorkspace(root: string): WorkspaceLayout {
   const layout: WorkspaceLayout = {
      root,
      dbFile: path.join(root, 'else.db'),
      thumbs: path.join(root, 'cache', 'thumbs'),
      proxies: path.join(root, 'cache', 'proxies'),
      exports: path.join(root, 'exports'),
      backups: path.join(root, 'backups'),
      logs: path.join(root, 'logs'),
   };
   for (const dir of [layout.thumbs, layout.proxies, layout.exports, layout.backups, layout.logs]) mkdirSync(dir, { recursive: true });
   return layout;
}
