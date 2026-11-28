// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdirSync, symlinkSync, writeFileSync, realpathSync } from 'node:fs';
import path from 'node:path';
import { resolveInsideRoots, PathError } from '../../server/paths';
import { tempWorkspace } from './helpers';

let ws: ReturnType<typeof tempWorkspace>;
let root: string;
let outside: string;

beforeEach(() => {
   ws = tempWorkspace();
   root = path.join(ws.dir, 'Videos');
   outside = path.join(ws.dir, 'Secret');
   mkdirSync(path.join(root, 'trip'), { recursive: true });
   mkdirSync(outside, { recursive: true });
   writeFileSync(path.join(root, 'trip', 'clip.mp4'), 'x');
   writeFileSync(path.join(outside, 'passwords.txt'), 'x');
});
afterEach(() => ws.cleanup());

const code = async (p: Promise<unknown>) => {
   try {
      await p;
      return 'OK';
   } catch (e) {
      return e instanceof PathError ? e.code : String(e);
   }
};

describe('resolveInsideRoots', () => {
   it('resolves a file inside an approved root to its real path', async () => {
      const r = await resolveInsideRoots(path.join(root, 'trip', 'clip.mp4'), [root]);
      expect(r).toBe(realpathSync.native(path.join(root, 'trip', 'clip.mp4')));
   });

   it('rejects .. traversal out of the root', async () => {
      expect(await code(resolveInsideRoots(path.join(root, '..', 'Secret', 'passwords.txt'), [root]))).toBe('OUTSIDE_ROOT');
   });

   it('rejects a sibling folder sharing the root name prefix', async () => {
      mkdirSync(root + '-evil');
      writeFileSync(path.join(root + '-evil', 'a.mp4'), 'x');
      expect(await code(resolveInsideRoots(path.join(root + '-evil', 'a.mp4'), [root]))).toBe('OUTSIDE_ROOT');
   });

   it('rejects a junction inside the root that points outside', async () => {
      const link = path.join(root, 'shortcut');
      symlinkSync(outside, link, 'junction');
      expect(await code(resolveInsideRoots(path.join(link, 'passwords.txt'), [root]))).toBe('OUTSIDE_ROOT');
   });

   it('normalizes drive-letter case and trailing separators on Windows', async () => {
      if (process.platform !== 'win32') return;
      const flipped = root[0] === root[0].toUpperCase() ? root[0].toLowerCase() + root.slice(1) : root[0].toUpperCase() + root.slice(1);
      const r = await resolveInsideRoots(path.join(flipped, 'trip', 'clip.mp4'), [root + path.sep]);
      expect(r.toLowerCase()).toBe(realpathSync.native(path.join(root, 'trip', 'clip.mp4')).toLowerCase());
   });

   it('reports a missing path as NOT_FOUND and an empty root list as OUTSIDE_ROOT', async () => {
      expect(await code(resolveInsideRoots(path.join(root, 'nope.mp4'), [root]))).toBe('NOT_FOUND');
      expect(await code(resolveInsideRoots(path.join(root, 'trip', 'clip.mp4'), []))).toBe('OUTSIDE_ROOT');
   });

   it('rejects relative input', async () => {
      expect(await code(resolveInsideRoots('trip/clip.mp4', [root]))).toBe('NOT_ALLOWED');
   });
});
