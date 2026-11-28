import { realpath } from 'node:fs/promises';
import path from 'node:path';

export type PathErrorCode = 'NOT_FOUND' | 'OUTSIDE_ROOT' | 'NOT_ALLOWED';

export class PathError extends Error {
   constructor(
      public code: PathErrorCode,
      message: string
   ) {
      super(message);
      this.name = 'PathError';
   }
}

const isWin = process.platform === 'win32';
const norm = (p: string) => {
   const n = path.resolve(p);
   return isWin ? n.toLowerCase() : n;
};

/** true when `child` equals `parent` or is inside it (separator-aware, so `Videos-evil` ≠ `Videos`). */
export function isInside(child: string, parent: string) {
   const c = norm(child);
   const p = norm(parent).replace(/[\\/]+$/, '');
   return c === p || c.startsWith(p + path.sep);
}

/**
 * Resolve a user-supplied absolute path to its real path and require it to live inside an approved root.
 * realpath follows symlinks/junctions, so a link inside a root that points outside is rejected.
 */
export async function resolveInsideRoots(input: string, roots: string[]): Promise<string> {
   if (typeof input !== 'string' || input.length === 0 || !path.isAbsolute(input) || input.includes('\0')) {
      throw new PathError('NOT_ALLOWED', 'absolute path required');
   }
   let real: string;
   try {
      real = await realpath(path.resolve(input));
   } catch {
      throw new PathError('NOT_FOUND', 'path does not exist');
   }
   for (const root of roots) {
      let realRoot: string;
      try {
         realRoot = await realpath(path.resolve(root));
      } catch {
         continue; // a configured root that no longer exists grants nothing
      }
      if (isInside(real, realRoot)) return real;
   }
   throw new PathError('OUTSIDE_ROOT', 'path is outside the approved folders');
}
