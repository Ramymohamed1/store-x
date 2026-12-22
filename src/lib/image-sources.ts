export interface ImageVariant {
  webp: string;
  jpg: string;
}

export interface ImageSources {
  full: ImageVariant;
  card: ImageVariant;
}

/**
 * The four URLs a product picture is served as: full and card, jpg and webp.
 *
 * A picture in the repository is four files with four names. A picture on
 * Cloudinary is one file and three transformations, so the same question is
 * answered from the URL instead. Views ask this and never build a picture URL
 * themselves, which is what keeps the two storage backends interchangeable.
 */
export function imageSourcesFor(imagePath: string): ImageSources {
  if (/^https?:\/\//.test(imagePath)) {
    const withTransform = (transform: string) => imagePath.replace('/upload/', `/upload/${transform}/`);
    return {
      full: { webp: withTransform('f_webp'), jpg: imagePath },
      card: { webp: withTransform('f_webp,w_800,c_limit'), jpg: withTransform('w_800,c_limit') },
    };
  }

  const base = imagePath.replace(/\.jpg$/, '');
  return {
    full: { webp: `${base}.webp`, jpg: `${base}.jpg` },
    card: { webp: `${base}-card.webp`, jpg: `${base}-card.jpg` },
  };
}

/**
 * The picture a card shows when a cut-out exists for it.
 *
 * A cut-out is the seeded photograph with its studio background removed: it
 * belongs to the catalogue the shop shipped with, not to whatever a merchant
 * uploads later. So the cut-out is used only while the product still carries the
 * picture it was seeded with - a picture that is still a file in the repository
 * under the product's own slug. Once the stored path is anything else, an upload
 * on Cloudinary or a file someone else put there, the uploaded picture is what
 * the card shows. Otherwise a merchant changes a photograph, sees it on the
 * product page, and finds the old one still on every grid.
 */
export function cutOutFor(slug: string, imagePath: string, available: ReadonlySet<string>): string | null {
  const seeded = `/img/products/${slug}.jpg`;
  if (imagePath !== seeded) return null;
  return available.has(slug) ? `/img/cut/${slug}.png` : null;
}

/** The widths a cut-out is encoded at. */
export const CUT_OUT_WIDTHS = [1200, 640] as const;

export interface CutOutSources {
  /** The original PNG: the fallback for a browser with neither format. */
  png: string;
  wide: { webp: string; avif: string };
  narrow: { webp: string; avif: string };
}

/**
 * The files a cut-out is served as: two widths in two formats, plus the PNG.
 *
 * The originals are 260-930 KB each and five of them were the whole of the home
 * page's weight. WebP at the same width is a fifth of that and AVIF a tenth, and a
 * phone does not need the 1200-wide file at all.
 *
 * `files` is the set of file names that exist in `public/img/cut`, read once at
 * boot, so a twin that was never generated is simply not offered rather than
 * being referenced and 404ing.
 */
export function cutOutSetFor(
  slug: string,
  imagePath: string,
  available: ReadonlySet<string>,
  files: ReadonlySet<string>,
): CutOutSources | null {
  const png = cutOutFor(slug, imagePath, available);
  if (!png) return null;

  const [wide, narrow] = CUT_OUT_WIDTHS;
  const twin = (width: number, format: 'webp' | 'avif') =>
    files.has(`${slug}-${width}.${format}`) ? `/img/cut/${slug}-${width}.${format}` : null;

  // The fallback is the 640-wide PNG when it exists: the same picture with its
  // transparency, a third of the weight, and only a browser with neither webp nor
  // avif ever asks for it. A JPEG was the obvious candidate and the wrong one -
  // these cut-outs are transparent and the shop has light and dark themes, so a
  // JPEG would paint a white box behind the product.
  const pngFallback = files.has(`${slug}-${narrow}.png`) ? `/img/cut/${slug}-${narrow}.png` : png;

  const wideWebp = twin(wide, 'webp');
  const wideAvif = twin(wide, 'avif');
  const narrowWebp = twin(narrow, 'webp');
  const narrowAvif = twin(narrow, 'avif');

  // No twins at all: the PNG is still the picture, and the card shows it exactly as
  // it did before the encode step existed.
  if (!wideWebp && !wideAvif && !narrowWebp && !narrowAvif) return null;

  return {
    png: pngFallback,
    wide: { webp: wideWebp ?? png, avif: wideAvif ?? wideWebp ?? png },
    narrow: { webp: narrowWebp ?? wideWebp ?? pngFallback, avif: narrowAvif ?? narrowWebp ?? wideAvif ?? pngFallback },
  };
}
