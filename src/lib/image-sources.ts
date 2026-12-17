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
