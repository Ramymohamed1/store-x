import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';
import { projectRoot } from '../app.js';

/**
 * Turns one uploaded photograph into the four files the shop actually serves.
 *
 * Every product picture exists as a full-size jpg and webp and a card-size jpg
 * and webp, because the card grid and the product page ask for different sizes
 * and the `<picture>` element asks for both formats. Uploading one file here
 * keeps that set complete, so a product can never end up with a card that points
 * at a file nobody wrote.
 *
 * The files are written under public/img/products and named after the slug, which
 * is what the templates already derive the -card names from.
 */
export interface ProcessedImage {
  imagePath: string;
  files: string[];
}

export async function storeProductImage(slug: string, input: Buffer): Promise<ProcessedImage> {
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
