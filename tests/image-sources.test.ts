import { describe, expect, it } from 'vitest';
import { imageSourcesFor } from '../src/lib/image-sources.js';

describe('product picture urls', () => {
  it('names the four files of a picture kept in the repository', () => {
    expect(imageSourcesFor('/img/products/denim-jacket.jpg')).toEqual({
      full: { webp: '/img/products/denim-jacket.webp', jpg: '/img/products/denim-jacket.jpg' },
      card: { webp: '/img/products/denim-jacket-card.webp', jpg: '/img/products/denim-jacket-card.jpg' },
    });
  });

  it('uses transformations for a picture hosted on cloudinary', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v123/store-x/products/denim-jacket.jpg';
    const sources = imageSourcesFor(url);
    expect(sources.full.jpg).toBe(url);
    expect(sources.card.jpg).toBe(
      'https://res.cloudinary.com/demo/image/upload/w_800,c_limit/v123/store-x/products/denim-jacket.jpg',
    );
    expect(sources.card.webp).toContain('/upload/f_webp,w_800,c_limit/');
  });
});
