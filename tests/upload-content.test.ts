/**
 * A picture is what its bytes say it is.
 *
 * The upload accepted the browser's Content-Type claim, so a renamed page, an
 * archive, or anything else a merchant's browser was told to send reached the image
 * library and, on Cloudinary, the CDN under an image name. The claim is now checked
 * against the first bytes of the file, and only the formats the shop re-encodes are
 * taken at all.
 *
 * The size half of this file is the merchant's side of the same question: a 4 MB
 * photograph out of a phone has to come out smaller, not doubled.
 */
import { afterAll, describe, expect, it } from 'vitest';
// Imported first on purpose: the local image store reads the project root from the
// app module, so entering the module graph at the store itself is a cycle.
import '../src/app.js';
import express from 'express';
import request from 'supertest';
import sharp from 'sharp';
import { readFile, stat, unlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sniffImageType } from '../src/lib/image-type.js';
import { multipartBody, uploadedImage } from '../src/middleware/upload.js';
import { LocalImageStorage } from '../src/services/image-storage/local.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const jpegBytes = () => sharp({ create: { width: 40, height: 30, channels: 3, background: '#7a4b2a' } }).jpeg().toBuffer();
const pngBytes = () => sharp({ create: { width: 40, height: 30, channels: 3, background: '#2a4b7a' } }).png().toBuffer();
const webpBytes = () => sharp({ create: { width: 40, height: 30, channels: 3, background: '#4b7a2a' } }).webp().toBuffer();

describe('what the bytes say', () => {
  it('names the formats the shop re-encodes', async () => {
    expect(sniffImageType(await jpegBytes())).toBe('jpeg');
    expect(sniffImageType(await pngBytes())).toBe('png');
    expect(sniffImageType(await webpBytes())).toBe('webp');
    expect(sniffImageType(Buffer.from('GIF89a' + '\0'.repeat(20), 'latin1'))).toBe('gif');
    expect(sniffImageType(Buffer.concat([Buffer.from([0, 0, 0, 0x20]), Buffer.from('ftypavif', 'latin1'), Buffer.alloc(8)]))).toBe('avif');
  });

  it('does not name a page, a script, an archive or an empty file', () => {
    expect(sniffImageType(Buffer.from('<!doctype html><html><body>hi</body></html>'))).toBeNull();
    expect(sniffImageType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'))).toBeNull();
    expect(sniffImageType(Buffer.from('PK\u0003\u0004' + '\0'.repeat(30), 'latin1'))).toBeNull();
    expect(sniffImageType(Buffer.alloc(0))).toBeNull();
  });
});

describe('an upload through the middleware', () => {
  // The same shape as the admin route: multipart first, then the handler.
  const app = express();
  app.post('/upload', multipartBody, (req, res) => {
    const file = uploadedImage(req);
    res.json({ type: file?.type ?? null, bytes: file?.buffer.length ?? 0 });
  });
  app.use((error: { status?: number; message?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    res.status(error.status ?? 500).json({ message: error.message });
  });

  it('takes a JPEG that claims to be a PNG, because the bytes are a JPEG', async () => {
    const response = await request(app)
      .post('/upload')
      .attach('image', await jpegBytes(), { filename: 'photo.png', contentType: 'image/png' });

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ type: 'jpeg', bytes: expect.any(Number) });
  });

  it('refuses a page that claims to be a JPEG, with a refusal rather than a crash', async () => {
    const response = await request(app)
      .post('/upload')
      .attach('image', Buffer.from('<!doctype html><html><body>not a picture</body></html>'), {
        filename: 'photo.jpg',
        contentType: 'image/jpeg',
      });

    expect(response.status).toBe(400);
    expect(response.body.message).toContain('not a picture the shop can use');
  });

  it('refuses an SVG that claims to be an image', async () => {
    const response = await request(app)
      .post('/upload')
      .attach('image', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), {
        filename: 'logo.svg',
        contentType: 'image/png',
      });

    expect(response.status).toBe(400);
  });
});

describe('what a phone photograph becomes', () => {
  const slug = `test-upload-${Date.now().toString(36)}`;
  const written: string[] = [];

  afterAll(async () => {
    for (const file of written) await unlink(file).catch(() => undefined);
  });

  it('gets smaller, and keeps a shape the shop can serve', async () => {
    // A real photograph from the catalogue, scaled up to the size a phone produces
    // and saved at a quality phones use. Nothing here is a flat colour: flat colours
    // compress to nothing and would make any encoder look good.
    const source = await readFile(path.join(root, 'public/img/products/denim-jacket.jpg'));
    const phoneSized = await sharp(source)
      .resize({ width: 4032, height: 3024, fit: 'cover' })
      .jpeg({ quality: 95 })
      .toBuffer();

    expect(phoneSized.length).toBeGreaterThan(1_000_000);

    const stored = await new LocalImageStorage().store(slug, phoneSized);
    written.push(...stored.files);

    const sizes = await Promise.all(
      stored.files.map(async (file) => ({ file, name: path.basename(file), bytes: (await stat(file)).size })),
    );
    const largest = Math.max(...sizes.map((size) => size.bytes));

    console.log(
      `phone-sized upload ${(phoneSized.length / 1024 / 1024).toFixed(2)} MB -> ` +
        sizes.map((size) => `${size.name} ${(size.bytes / 1024).toFixed(0)} KB`).join(', '),
    );

    expect(largest).toBeLessThan(phoneSized.length);
    for (const size of sizes) {
      const meta = await sharp(size.file).metadata();
      expect(meta.width).toBeLessThanOrEqual(1600);
    }
  });
});
