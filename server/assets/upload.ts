import { createHash, randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, rename, rm } from 'node:fs/promises';
import path from 'node:path';
import { Transform } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { mediaKindOf } from '../media';

/** One dropped file at most this big (a long 4K phone clip fits; a runaway request does not fill the disk). */
export const UPLOAD_MAX_BYTES = 20 * 1024 ** 3;

export class UploadError extends Error {
   constructor(
      readonly code: 'BAD_NAME' | 'NOT_MEDIA' | 'TOO_LARGE' | 'EMPTY',
      message: string
   ) {
      super(message);
   }
}

/**
 * The name the owner's file had, made safe to use as one path segment: no folders, no control characters,
 * no leading dots. The extension must be an allowlisted media type.
 */
export function safeUploadName(raw: string): string {
   let name = raw;
   try {
      name = decodeURIComponent(raw);
   } catch {
      // keep raw
   }
   // eslint-disable-next-line no-control-regex
   name = path.basename(name.replace(/\\/g, '/')).replace(/[\u0000-\u001f\u007f<>:"|?*]/g, '').replace(/^\.+/, '').trim();
   if (!name) throw new UploadError('BAD_NAME', '파일 이름이 없습니다');
   if (name.length > 180) {
      const ext = path.extname(name);
      name = name.slice(0, 180 - ext.length) + ext;
   }
   if (!mediaKindOf(name)) throw new UploadError('NOT_MEDIA', '이미지·영상·오디오 파일만 올릴 수 있습니다');
   return name;
}

/**
 * Streams a request body into `<uploadsDir>/<uuid>/<name>` (via a .partial file, renamed only when complete),
 * hashing as it goes. A failed or oversized upload leaves nothing behind.
 */
export async function receiveUpload(body: NodeJS.ReadableStream, uploadsDir: string, name: string, maxBytes = UPLOAD_MAX_BYTES) {
   const dir = path.join(uploadsDir, randomUUID());
   await mkdir(dir, { recursive: true });
   const partial = path.join(dir, `${name}.partial`);
   const hash = createHash('sha256');
   let size = 0;
   const meter = new Transform({
      transform(chunk: Buffer, _enc, done) {
         size += chunk.length;
         if (size > maxBytes) return done(new UploadError('TOO_LARGE', `파일이 너무 큽니다 (최대 ${Math.round(maxBytes / 1024 ** 3)}GB)`));
         hash.update(chunk);
         done(null, chunk);
      },
   });
   try {
      await pipeline(body, meter, createWriteStream(partial));
      if (size === 0) throw new UploadError('EMPTY', '빈 파일입니다');
      const file = path.join(dir, name);
      await rename(partial, file);
      return { file, dir, sha256: hash.digest('hex'), size };
   } catch (e) {
      await rm(dir, { recursive: true, force: true });
      throw e;
   }
}
