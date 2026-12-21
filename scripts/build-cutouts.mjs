/**
 * Encodes the cut-outs into the sizes and formats the shop serves them in.
 *
 * A cut-out is the seeded photograph with its studio background removed, and the
 * originals are 260-930 KB PNGs. This writes two widths of each in WebP and AVIF
 * beside the PNG, which the templates then offer through <picture>. The PNG stays
 * where it is: it is the fallback for a browser with neither format, and the
 * boot-time scan keys on the files that are here.
 *
 *   node scripts/build-cutouts.mjs
 */
import { readdir, stat } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

const DIRECTORY = path.resolve('public/img/cut');
const WIDTHS = [1200, 640];

const files = (await readdir(DIRECTORY)).filter((file) => file.endsWith('.png'));

let before = 0;
let after = 0;

for (const file of files) {
  const slug = file.replace(/\.png$/, '');
  const source = path.join(DIRECTORY, file);
  before += (await stat(source)).size;

  for (const width of WIDTHS) {
    const image = sharp(source).resize({ width, withoutEnlargement: true });

    const webp = path.join(DIRECTORY, `${slug}-${width}.webp`);
    const avif = path.join(DIRECTORY, `${slug}-${width}.avif`);

    await image.clone().webp({ quality: 82, effort: 6 }).toFile(webp);
    await image.clone().avif({ quality: 55, effort: 6 }).toFile(avif);

    const webpSize = (await stat(webp)).size;
    const avifSize = (await stat(avif)).size;
    console.log(`${slug}-${width}: webp ${(webpSize / 1024).toFixed(0)} KB, avif ${(avifSize / 1024).toFixed(0)} KB`);
  }
}

// What the home page actually downloads: the widest WebP of each cut-out, which is
// what a desktop browser picks out of the <picture>.
for (const file of files) {
  const slug = file.replace(/\.png$/, '');
  after += (await stat(path.join(DIRECTORY, `${slug}-1200.webp`))).size;
}

console.log(`\nPNGs: ${(before / 1024 / 1024).toFixed(2)} MB`);
console.log(`the same five as 1200-wide WebP: ${(after / 1024 / 1024).toFixed(2)} MB`);
