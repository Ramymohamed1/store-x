/**
 * The hero's products keep their photograph's shape.
 *
 * The images carried width="600" height="600" as a presentational hint and the
 * stylesheet set only inline-size, so the height attribute won and every cut-out
 * was drawn at a fixed height, capped by max-block-size. A 4:3 cut-out ended up in
 * a 226x392 box on a phone: 2.5 times taller for its width than the photograph.
 *
 * Three things have to stay true for that not to come back, and none of them is
 * visible in a unit test that renders markup without a layout engine, so they are
 * checked where they live: the files' own dimensions, the template's attributes,
 * and the rule that lets the ratio through.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cutDir = path.join(root, 'public', 'img', 'cut');

/** A PNG's size is in the IHDR chunk: bytes 16..20 wide, 20..24 high, big-endian. */
function pngSize(file: string): { width: number; height: number } {
  const bytes = readFileSync(file);
  const signature = bytes.subarray(0, 8).toString('hex');
  if (signature !== '89504e470d0a1a0a') throw new Error(`${file} is not a PNG`);
  return { width: bytes.readUInt32BE(16), height: bytes.readUInt32BE(20) };
}

describe('the hero cut-outs', () => {
  const files = readdirSync(cutDir).filter((file) => file.endsWith('.png'));

  it('has cut-outs to check', () => {
    expect(files.length).toBeGreaterThan(0);
  });

  it('are all drawn on the same 4:3 canvas the template declares', () => {
    // The original is 1200x900 and is what the 1200-wide twins are encoded from.
    // A -640 variant is the browser fallback for a client with neither webp nor
    // avif, and it has to be the same picture at exactly half the size: same
    // canvas, same transparency, no crop.
    for (const file of files) {
      const half = /-640\.png$/.test(file);
      expect({ file, ...pngSize(path.join(cutDir, file)) }).toEqual(
        half ? { file, width: 640, height: 480 } : { file, width: 1200, height: 900 },
      );
    }
  });

  it('keeps a transparency channel in every fallback, so a dark theme shows no box', () => {
    for (const file of files.filter((name) => /-640\.png$/.test(name))) {
      const bytes = readFileSync(path.join(cutDir, file));
      // IHDR colour type 6 is RGBA; 2 would be opaque RGB, which is what a JPEG
      // conversion would have produced behind every cut-out.
      expect({ file, colourType: bytes.readUInt8(25) }).toEqual({ file, colourType: 6 });
    }
  });

  it('are declared at their own 4:3 shape in the hero, not at a square', () => {
    const template = readFileSync(path.join(root, 'views', 'shop', 'home.ejs'), 'utf8');
    const heroImages = template.match(/<img class="hero__item[\s\S]*?decoding="async">/g) ?? [];
    expect(heroImages.length).toBeGreaterThan(0);
    for (const tag of heroImages) {
      const size = tag.match(/width="(\d+)" height="(\d+)"/);
      expect(size, `no width and height on ${tag}`).not.toBeNull();
      expect(Number(size[1]) / Number(size[2])).toBeCloseTo(4 / 3, 5);
    }
  });

  it('let the ratio through instead of using the height attribute as a height', () => {
    const css = readFileSync(path.join(root, 'public', 'css', 'store.css'), 'utf8');
    const rule = css.match(/\.hero__item \{[^}]*\}/)?.[0] ?? '';
    expect(rule).toContain('block-size: auto');
  });
});
