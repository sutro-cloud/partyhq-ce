import { randomUUID } from 'node:crypto';
import { createWriteStream, mkdirSync } from 'node:fs';
import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pipeline } from 'node:stream/promises';
import { isAcceptedUpload, UPLOAD_KINDS, type UploadKind } from '@playgiving/shared';
import type { FastifyRequest } from 'fastify';
import { headSheetFiles } from '../avatar/heads.ts';
import { HttpError } from '../http-error.ts';
import { smallPath } from './smallImages.ts';

export type StoredUpload = {
  kind: UploadKind;
  /** Path under the uploads dir, as stored in the database: `<kind>/<uuid>.<ext>`. */
  relPath: string;
  originalName: string;
  mime: string;
};

export const EXTENSION_BY_MIME: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
  'video/mp4': 'mp4',
  'video/webm': 'webm',
  'video/quicktime': 'mov',
  'audio/mpeg': 'mp3',
  'audio/mp3': 'mp3',
  'audio/mp4': 'm4a',
  'audio/x-m4a': 'm4a',
  'audio/aac': 'aac',
  'audio/ogg': 'ogg',
  'audio/wav': 'wav',
  'audio/x-wav': 'wav',
  'audio/webm': 'webm',
};

/** Reads the format from the file's magic bytes, because providers do not always say what they returned. */
export function sniffImageMime(bytes: Buffer): string | null {
  if (bytes.subarray(0, 4).toString('latin1') === 'GIF8') return 'image/gif';
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (bytes[0] === 0xff && bytes[1] === 0xd8) return 'image/jpeg';
  if (bytes.subarray(0, 4).toString('latin1') === 'RIFF' && bytes.subarray(8, 12).toString('latin1') === 'WEBP') return 'image/webp';
  return null;
}

export function uploadKindOfRoute(routePath: string): UploadKind {
  const kind = routePath.split('/').at(-1) ?? '';
  if (!(kind in UPLOAD_KINDS)) throw new Error(`Multipart route ${routePath} must end in an upload kind`);
  return kind as UploadKind;
}

export class Uploads {
  readonly dir: string;

  constructor(dir: string) {
    this.dir = dir;
    for (const kind of Object.keys(UPLOAD_KINDS)) mkdirSync(path.join(dir, kind), { recursive: true });
  }

  /** A fresh upload path for a file another program will write (a downloader, say). */
  reserve(kind: UploadKind, mime: string): { relPath: string; absPath: string } {
    return this.target(kind, mime);
  }

  private target(kind: UploadKind, mime: string): { relPath: string; absPath: string } {
    const relPath = `${kind}/${randomUUID()}.${EXTENSION_BY_MIME[mime] ?? 'bin'}`;
    return { relPath, absPath: path.join(this.dir, relPath) };
  }

  /** Streams the multipart field named "file" to disk, rejecting wrong types and oversize files. */
  async receive(req: FastifyRequest, kind: UploadKind): Promise<StoredUpload> {
    const { maxBytes } = UPLOAD_KINDS[kind];
    const part = await req.file({ limits: { fileSize: maxBytes, files: 1 } });
    if (!part || part.fieldname !== 'file') {
      part?.file.resume();
      throw new HttpError(400, 'Attach the file in a form field named "file".');
    }
    if (!isAcceptedUpload(kind, part.mimetype)) {
      part.file.resume();
      throw new HttpError(415, `Unsupported ${kind} file type: ${part.mimetype || 'unknown'}.`);
    }

    const { relPath, absPath } = this.target(kind, part.mimetype);
    try {
      await pipeline(part.file, createWriteStream(absPath));
    } catch (error) {
      await rm(absPath, { force: true });
      if ((error as { code?: string }).code === 'FST_REQ_FILE_TOO_LARGE') {
        throw new HttpError(413, `That file is too large (max ${Math.round(maxBytes / 1024 / 1024)} MB).`);
      }
      throw error;
    }
    return { kind, relPath, originalName: path.basename(part.filename || 'upload'), mime: part.mimetype };
  }

  async save(kind: UploadKind, bytes: Buffer, mime: string): Promise<string> {
    const { relPath, absPath } = this.target(kind, mime);
    await writeFile(absPath, bytes);
    return relPath;
  }

  read(relPath: string): Promise<Buffer> {
    return readFile(path.join(this.dir, relPath));
  }

  /** Deletes an upload, and the head sheet and small version made from it if it is a picture. */
  async remove(relPath: string | null | undefined): Promise<void> {
    if (!relPath) return;
    const derived = /^(avatar|photo)\//.test(relPath) ? [...headSheetFiles(relPath), smallPath(relPath)] : [];
    await Promise.all([relPath, ...derived].map((file) => rm(path.join(this.dir, file), { force: true })));
  }
}
