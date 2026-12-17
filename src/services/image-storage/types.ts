/**
 * Where a product picture lives.
 *
 * Two implementations: the shop's own filesystem, and Cloudinary. The rest of the
 * code asks for one thing - store this picture for this product and tell me what
 * to save as its path - so switching between them is configuration, not a
 * rewrite, and a shop with no cloud credentials keeps working exactly as before.
 */
export interface StoredImage {
  /** What goes in products.image_path. */
  imagePath: string;
  /** Files written locally, so their cached hashes can be forgotten. */
  files: string[];
}

export interface ImageStorage {
  readonly name: 'local' | 'cloudinary';
  /** False when the credentials are missing, which is when the local one is used. */
  readonly isConfigured: boolean;
  store(slug: string, image: Buffer): Promise<StoredImage>;
}
