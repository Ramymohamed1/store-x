import { describe, expect, it } from 'vitest';
import { cutOutFor, imageSourcesFor } from '../src/lib/image-sources.js';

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

describe('the cut-out rule', () => {
  const cut = new Set(['portable-speaker']);

  it('uses the cut-out while the product still carries the picture it shipped with', () => {
    expect(cutOutFor('portable-speaker', '/img/products/portable-speaker.jpg', cut)).toBe('/img/cut/portable-speaker.png');
  });

  it('uses the uploaded picture once the stored path is anything else', () => {
    const uploaded = 'https://res.cloudinary.com/zug5mt9h/image/upload/v1/store-x/products/portable-speaker.jpg';
    expect(cutOutFor('portable-speaker', uploaded, cut)).toBeNull();
    expect(cutOutFor('portable-speaker', '/img/products/other.jpg', cut)).toBeNull();
  });

  it('has nothing to show for a product with no cut-out, seeded or not', () => {
    expect(cutOutFor('chino-trousers', '/img/products/chino-trousers.jpg', cut)).toBeNull();
  });
});
