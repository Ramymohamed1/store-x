import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';
import { ACCEPTED_IMAGE_TYPES, sniffImageType } from '../lib/image-type.js';
import { badRequest } from '../lib/http-error.js';

/**
 * Multipart bodies, read before the CSRF check.
 *
 * Every form in the shop is urlencoded, so the CSRF middleware can read the token
 * straight out of `req.body`. A file upload is multipart instead, and multipart is
 * not parsed by the urlencoded parser - so without this the token would look
 * missing and every upload would be refused as a forgery. Reading the body first,
 * with a hard size limit and an image-only filter, keeps one rule for every form.
 *
 * Files stay in memory: the image library looks at the bytes before anything is
 * written to disk, so a renamed text file never becomes a product picture.
 */
const parser = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 8 * 1024 * 1024, files: 1 },
  // The claimed type is only used to fail fast on something obviously wrong; the
  // decision is made on the bytes below, because the claim is the client's.
  fileFilter: (_req, file, done) => {
    const claim = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'application/octet-stream'];
    if (claim.includes(file.mimetype)) done(null, true);
    else done(badRequest('That file is not a picture the shop can use. Use a JPEG, PNG, WebP, GIF or AVIF image.', 'unsupported_image'));
  },
});

export function multipartBody(req: Request, res: Response, next: NextFunction): void {
  if (!req.is('multipart/form-data')) {
    next();
    return;
  }
  parser.any()(req, res, (error?: unknown) => {
    // A body that will not parse is a refusal, not a crash: the route reports it.
    if (error) {
      next(error);
      return;
    }

    // What the file says it is, versus what it is. A file whose bytes are not one of
    // the formats the shop re-encodes is refused here, whatever its name and its
    // Content-Type claim: a renamed page, an archive, or an SVG carrying script
    // never reaches the image library or the CDN.
    const files = (req as Request & { files?: UploadedFile[] }).files ?? [];
    for (const file of files) {
      const type = sniffImageType(file.buffer);
      if (!type || !ACCEPTED_IMAGE_TYPES.includes(type)) {
        // A refusal with a reason a merchant can act on, not a 500.
        next(badRequest('That file is not a picture the shop can use. Use a JPEG, PNG, WebP, GIF or AVIF image.', 'unsupported_image'));
        return;
      }
      file.type = type;
    }
    next();
  });
}

export interface UploadedFile {
  buffer: Buffer;
  /** What the bytes are, decided by the sniffer rather than by the request. */
  type?: string;
  mimetype: string;
  size: number;
  originalname: string;
}

/** The single file a form sent, or null. */
export function uploadedImage(req: Request): UploadedFile | null {
  const files = (req as Request & { files?: UploadedFile[] }).files;
  if (!files || files.length === 0) return null;
  return files[0] ?? null;
}
