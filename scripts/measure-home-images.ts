/**
 * What the home page weighs in pictures, measured from the page itself.
 *
 * Renders `/` through the real app, pulls every image URL out of it, and sums the
 * bytes of the file a browser would pick at a wide and a narrow viewport. Run with
 * the database up:
 *
 *   DOKKAN_INTEGRATION=1 npx tsx scripts/measure-home-images.ts
 */
import { statSync } from 'node:fs';
import path from 'node:path';
import request from 'supertest';
import { createApp } from '../src/app.js';

const app = createApp();

const page = await request(app).get('/').expect(200);
const html = page.text;

const size = (url: string): number => {
  try {
    return statSync(path.join('public', url.replace(/^\//, ''))).size;
  } catch {
    return 0;
  }
};

/** Every <picture>'s sources and its <img> fallback, in document order. */
interface Picture {
  narrow: { avif: string; webp: string };
  wide: { avif: string; webp: string };
  fallback: string;
}

const pictures: Picture[] = [];
for (const block of html.matchAll(/<picture>([\s\S]*?)<\/picture>/g)) {
  const body = block[1]!;
  const sources = [...body.matchAll(/<source([^>]*)>/g)].map((match) => match[1]!);
  const img = /<img[^>]*src="([^"]+)"/.exec(body)?.[1] ?? '';
  const pick = (type: string, narrow: boolean) =>
    sources.find((attrs) => attrs.includes(`type="image/${type}"`) && attrs.includes('media=') === narrow)
      ?.match(/srcset="([^"]+)"/)?.[1] ?? '';
  pictures.push({
    narrow: { avif: pick('avif', true), webp: pick('webp', true) },
    wide: { avif: pick('avif', false), webp: pick('webp', false) },
    fallback: img,
  });
}

/** Plain <img> tags outside a <picture>: the cut-outs that had no twins, or photos. */
const bare = [...html.matchAll(/<img[^>]*src="([^"]+)"/g)]
  .map((match) => match[1]!)
  .filter((url) => !pictures.some((picture) => picture.fallback === url));

const sum = (urls: string[]) => urls.reduce((total, url) => total + size(url), 0);

// A plain <img> is always downloaded: it is a cut-out with no twins, or the old
// markup, and either way it is part of the page's weight at every width.
const bareSize = sum(bare);
const wideWebp = sum(pictures.map((picture) => picture.wide.webp || picture.fallback)) + bareSize;
const narrowWebp = sum(pictures.map((picture) => picture.narrow.webp || picture.fallback)) + bareSize;
const wideAvif = sum(pictures.map((picture) => picture.wide.avif || picture.fallback)) + bareSize;
const narrowAvif = sum(pictures.map((picture) => picture.narrow.avif || picture.fallback)) + bareSize;
const fallbacks = sum(pictures.map((picture) => picture.fallback)) + bareSize;

const mb = (bytes: number) => `${(bytes / 1024 / 1024).toFixed(2)} MB`;
const kb = (bytes: number) => `${(bytes / 1024).toFixed(0)} KB`;

console.log(`pictures on the page: ${pictures.length}, plain images: ${bare.length} (${kb(bareSize)})`);
console.log(`fallback files the markup names: ${mb(fallbacks)}`);
console.log(`what a wide browser downloads (WebP): ${mb(wideWebp)}`);
console.log(`what a wide browser downloads (AVIF): ${mb(wideAvif)}`);
console.log(`what a phone downloads (WebP): ${kb(narrowWebp)}`);
console.log(`what a phone downloads (AVIF): ${kb(narrowAvif)}`);
