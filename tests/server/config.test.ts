// @vitest-environment node
import { expect, it } from 'vitest';
import path from 'node:path';
import { DEFAULT_WORKSPACE, defaultRootsFor, loadConfig } from '../../server/config';

it('defaults the workspace to <project>/workspace on every platform', () => {
   const expected = path.resolve('workspace');
   expect(path.resolve(DEFAULT_WORKSPACE)).toBe(expected);
   expect(path.resolve(loadConfig({}, 'darwin').workspace)).toBe(expected);
   expect(path.resolve(loadConfig({}, 'win32').workspace)).toBe(expected);
});

it('uses Movies and Pictures as default roots on macOS', () => {
   expect(defaultRootsFor('darwin', '/Users/me')).toEqual([path.join('/Users/me', 'Movies'), path.join('/Users/me', 'Pictures')]);
});

it('keeps the owner decision for roots on Windows', () => {
   expect(defaultRootsFor('win32', 'C:\\Users\\me')).toEqual([path.join('C:\\Users\\me', 'Videos'), path.join('C:\\Users\\me', 'OneDrive', '사진')]);
});

it('environment variables override defaults', () => {
   const c = loadConfig({ ELSE_WORKSPACE: '/tmp/ws', ELSE_ROOTS: ['/a', '/b'].join(path.delimiter) }, 'darwin');
   expect(c.workspace).toBe('/tmp/ws');
   expect(c.defaultRoots).toEqual(['/a', '/b']);
});
