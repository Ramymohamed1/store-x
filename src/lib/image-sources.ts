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
