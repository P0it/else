import { existsSync, statSync } from 'node:fs';
import { realpath } from 'node:fs/promises';
import path from 'node:path';
import type { Db } from './db';

export type SettingsState = { approvedRoots: string[]; warnings: string[] };

export class SettingsError extends Error {
   constructor(
      public code: 'NOT_FOUND' | 'NOT_A_DIRECTORY' | 'DUPLICATE' | 'NOT_ALLOWED',
      message: string
   ) {
      super(message);
   }
}

function readKey<T>(db: Db, key: string, guard: (v: unknown) => v is T): { value?: T; corrupt: boolean } {
   const row = db.prepare('select value from settings where key = ?').get(key) as { value: string } | undefined;
   if (!row) return { corrupt: false };
   try {
      const v = JSON.parse(row.value);
      return guard(v) ? { value: v, corrupt: false } : { corrupt: true };
   } catch {
      return { corrupt: true };
   }
}

function writeKey(db: Db, key: string, value: unknown) {
   db.prepare(
      'insert into settings(key, value, updated_at) values (?, ?, ?) on conflict(key) do update set value = excluded.value, updated_at = excluded.updated_at'
   ).run(key, JSON.stringify(value), new Date().toISOString());
}

const isStringArray = (v: unknown): v is string[] => Array.isArray(v) && v.every((x) => typeof x === 'string');

/** Seed defaults on first boot. A corrupted value is reported and replaced by defaults in memory (not overwritten until the owner edits). */
export function loadSettings(db: Db, defaults: { approvedRoots: string[] }): SettingsState {
   const warnings: string[] = [];
   const roots = readKey(db, 'approvedRoots', isStringArray);
   if (roots.corrupt) warnings.push('settings.approvedRoots 값이 손상되어 기본 허용 폴더를 사용합니다.');
   if (!roots.value && !roots.corrupt) writeKey(db, 'approvedRoots', defaults.approvedRoots);
   return { approvedRoots: roots.value ?? defaults.approvedRoots, warnings };
}

const isWin = process.platform === 'win32';
const same = (a: string, b: string) => (isWin ? a.toLowerCase() === b.toLowerCase() : a === b);

export async function addRoot(db: Db, state: SettingsState, input: string): Promise<SettingsState> {
   if (!input || !path.isAbsolute(input) || input.includes('\0')) throw new SettingsError('NOT_ALLOWED', '절대 경로가 필요합니다');
   if (!existsSync(input)) throw new SettingsError('NOT_FOUND', '폴더가 없습니다');
   if (!statSync(input).isDirectory()) throw new SettingsError('NOT_A_DIRECTORY', '폴더가 아닙니다');
   const real = await realpath(input);
   if (state.approvedRoots.some((r) => same(r, real) || same(r, input))) throw new SettingsError('DUPLICATE', '이미 허용된 폴더입니다');
   const next = { approvedRoots: [...state.approvedRoots, real], warnings: state.warnings };
   writeKey(db, 'approvedRoots', next.approvedRoots);
   return next;
}

/** Removing a root only stops the app from reading it. Files are never touched. */
export function removeRoot(db: Db, state: SettingsState, input: string): SettingsState {
   const next = { approvedRoots: state.approvedRoots.filter((r) => !same(r, input)), warnings: state.warnings };
   writeKey(db, 'approvedRoots', next.approvedRoots);
   return next;
}
