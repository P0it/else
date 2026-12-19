import { mkdirSync } from 'node:fs';
import path from 'node:path';

export type WorkspaceLayout = {
   root: string;
   dbFile: string;
   thumbs: string;
   proxies: string;
   exports: string;
   renders: string;
   models: string;
   /** Files the app makes itself (synthesized narration). Readable like an approved folder; never the owner's folders. */
   generated: string;
   temp: string;
   /** Low-resolution edit previews (disposable; the newest few per project are kept). */
   previews: string;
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
      renders: path.join(root, 'renders'),
      models: path.join(root, 'models'),
      generated: path.join(root, 'generated'),
      temp: path.join(root, 'cache', 'tmp'),
      previews: path.join(root, 'cache', 'previews'),
      backups: path.join(root, 'backups'),
      logs: path.join(root, 'logs'),
   };
   for (const dir of [layout.thumbs, layout.proxies, layout.exports, layout.renders, layout.models, layout.generated, layout.temp, layout.previews, layout.backups, layout.logs]) mkdirSync(dir, { recursive: true });
   return layout;
}
