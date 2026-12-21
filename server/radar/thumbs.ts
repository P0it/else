import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';

/** Downloads one public thumbnail image. Returns the bytes and extension, or null when it is not a usable image. */
export type ThumbFetcher = (url: string, signal: AbortSignal) => Promise<{ bytes: Uint8Array; ext: string } | null>;

const MAX_BYTES = 3 * 1024 * 1024;
const EXT: Record<string, string> = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/avif': 'avif', 'image/gif': 'gif' };

export const httpThumbFetcher: ThumbFetcher = async (url, signal) => {
   let u: URL;
   try {
      u = new URL(url);
   } catch {
      return null;
   }
   if (u.protocol !== 'https:') return null;
   const res = await fetch(u, { signal: AbortSignal.any([signal, AbortSignal.timeout(15_000)]), redirect: 'follow', headers: { accept: 'image/*' } }).catch(() => null);
   if (!res?.ok) return null;
   const type = (res.headers.get('content-type') ?? '').split(';')[0].trim().toLowerCase();
   const ext = EXT[type];
   if (!ext) return null;
   const len = Number(res.headers.get('content-length') ?? 0);
   if (len > MAX_BYTES) return null;
   const bytes = new Uint8Array(await res.arrayBuffer());
   return bytes.byteLength > 0 && bytes.byteLength <= MAX_BYTES ? { bytes, ext } : null;
};

/** Saves under <thumbs>/radar/<id>.<ext> and returns the basename (what the DB keeps). */
export function saveThumb(thumbsDir: string, id: string, img: { bytes: Uint8Array; ext: string }) {
   const dir = path.join(thumbsDir, 'radar');
   mkdirSync(dir, { recursive: true });
   const name = `${id}.${img.ext}`;
   writeFileSync(path.join(dir, name), img.bytes);
   return name;
}
export const radarThumbPath = (thumbsDir: string, file: string) => path.join(thumbsDir, 'radar', path.basename(file));
