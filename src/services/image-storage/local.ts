import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { projectRoot } from '../../app.js';
import type { ImageStorage, StoredImage } from './types.js';

/**
 * The shop's own filesystem.
 *
 * Every product picture exists as a full-size jpg and webp and a card-size jpg and
 * webp, because the grid and the product page ask for different sizes and the
 * `<picture>` element asks for both formats. One upload keeps that set complete,
 * so a card can never point at a file nobody wrote.
 *
 * Note that a deployed filesystem is not durable: this is the fallback for a
 * machine that has one, and Cloudinary is what a hosted shop should use.
 */
export class LocalImageStorage implements ImageStorage {
  readonly name = 'local' as const;
  readonly isConfigured = true;

  async store(slug: string, input: Buffer): Promise<StoredImage> {
    const directory = path.join(projectRoot, 'public', 'img', 'products');
    await mkdir(directory, { recursive: true });

    const base = path.join(directory, slug);
    const image = sharp(input, { failOn: 'error' }).rotate();

    const full = await image.clone().resize({ width: 1600, withoutEnlargement: true }).jpeg({ quality: 84 }).toBuffer();
    const fullWebp = await image.clone().resize({ width: 1600, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
    const card = await image.clone().resize({ width: 800, withoutEnlargement: true }).jpeg({ quality: 82 }).toBuffer();
    const cardWebp = await image.clone().resize({ width: 800, withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();

    const files = [`${base}.jpg`, `${base}.webp`, `${base}-card.jpg`, `${base}-card.webp`];
    await Promise.all([
      writeFile(files[0]!, full),
      writeFile(files[1]!, fullWebp),
      writeFile(files[2]!, card),
      writeFile(files[3]!, cardWebp),
    ]);

    return { imagePath: `/img/products/${slug}.jpg`, files };
  }
}
