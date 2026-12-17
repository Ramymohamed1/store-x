import multer from 'multer';
import type { NextFunction, Request, Response } from 'express';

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
  fileFilter: (_req, file, done) => {
    const ok = ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype);
    if (ok) done(null, true);
    else done(new Error('unsupported image type'));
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
    next();
  });
}

export interface UploadedFile {
  buffer: Buffer;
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
