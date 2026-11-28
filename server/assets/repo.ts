import { existsSync } from 'node:fs';
import type { Db } from '../db';

export type AssetRow = {
   id: string;
   path: string;
   hash: string;
   kind: 'image' | 'video' | 'audio';
   size_bytes: number;
   mtime_ms: number | null;
   width: number | null;
   height: number | null;
   duration_sec: number | null;
   codec: string | null;
   fps: number | null;
   audio_codec: string | null;
   thumb_file: string | null;
   tags: string;
   rights: string;
   parent_id: string | null;
   imported_at: string;
   updated_at: string;
};

export type AssetDto = {
   id: string;
   name: string;
   path: string;
   hashPrefix: string;
   kind: AssetRow['kind'];
   status: 'ok' | 'missing';
   sizeBytes: number;
   width?: number;
   height?: number;
   durationSec?: number;
   codec?: string;
   fps?: number;
   audioCodec?: string;
   hasThumb: boolean;
   tags: string[];
   rights: string;
   parentId?: string;
   duplicatePaths: string[];
   importedAt: string;
};

const base = (p: string) => p.split(/[\\/]/).pop() ?? p;
const opt = <T>(v: T | null) => (v === null ? undefined : v);

/** Status is computed from the filesystem at read time, so a moved original shows as missing immediately. */
export function toDto(row: AssetRow, aliases: string[]): AssetDto {
   return {
      id: row.id,
      name: base(row.path),
      path: row.path,
      hashPrefix: row.hash.slice(0, 12),
      kind: row.kind,
      status: existsSync(row.path) ? 'ok' : 'missing',
      sizeBytes: row.size_bytes,
      width: opt(row.width),
      height: opt(row.height),
      durationSec: opt(row.duration_sec),
      codec: opt(row.codec),
      fps: opt(row.fps),
      audioCodec: opt(row.audio_codec),
      hasThumb: !!row.thumb_file,
      tags: JSON.parse(row.tags),
      rights: row.rights,
      parentId: opt(row.parent_id),
      duplicatePaths: aliases,
      importedAt: row.imported_at,
   };
}

export function createAssetRepo(db: Db) {
   const aliasesOf = (id: string) => (db.prepare('select path from asset_aliases where asset_id = ? order by added_at').all(id) as { path: string }[]).map((r) => r.path);
   return {
      list(): AssetDto[] {
         const rows = db.prepare('select * from assets order by imported_at desc, rowid desc').all() as AssetRow[];
         return rows.map((r) => toDto(r, aliasesOf(r.id)));
      },
      get(id: string): AssetRow | undefined {
         return db.prepare('select * from assets where id = ?').get(id) as AssetRow | undefined;
      },
      dto(id: string): AssetDto | undefined {
         const r = this.get(id);
         return r && toDto(r, aliasesOf(r.id));
      },
      byHash(hash: string): AssetRow | undefined {
         return db.prepare('select * from assets where hash = ?').get(hash) as AssetRow | undefined;
      },
      insert(row: AssetRow) {
         db.prepare(
            `insert into assets(id, path, hash, kind, size_bytes, mtime_ms, width, height, duration_sec, codec, fps, audio_codec, thumb_file, tags, rights, parent_id, imported_at, updated_at)
             values (@id, @path, @hash, @kind, @size_bytes, @mtime_ms, @width, @height, @duration_sec, @codec, @fps, @audio_codec, @thumb_file, @tags, @rights, @parent_id, @imported_at, @updated_at)`
         ).run(row);
      },
      setThumb(id: string, file: string | null) {
         db.prepare('update assets set thumb_file = ?, updated_at = ? where id = ?').run(file, new Date().toISOString(), id);
      },
      addAlias(assetId: string, path: string) {
         db.prepare('insert or ignore into asset_aliases(path, asset_id, added_at) values (?, ?, ?)').run(path, assetId, new Date().toISOString());
      },
      relink(id: string, path: string, mtimeMs: number) {
         db.prepare('update assets set path = ?, mtime_ms = ?, updated_at = ? where id = ?').run(path, mtimeMs, new Date().toISOString(), id);
         db.prepare('delete from asset_aliases where path = ?').run(path);
      },
      update(id: string, patch: { tags?: string[]; rights?: string }) {
         const cur = this.get(id);
         if (!cur) return;
         db.prepare('update assets set tags = ?, rights = ?, updated_at = ? where id = ?').run(
            JSON.stringify(patch.tags ?? JSON.parse(cur.tags)),
            patch.rights ?? cur.rights,
            new Date().toISOString(),
            id
         );
      },
      remove(id: string) {
         db.prepare('delete from assets where id = ?').run(id);
      },
   };
}

export type AssetRepo = ReturnType<typeof createAssetRepo>;
