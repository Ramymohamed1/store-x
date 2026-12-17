import { createHash } from 'node:crypto';
import sharp from 'sharp';
import type { ImageStorage, StoredImage } from './types.js';

/**
 * Cloudinary, over its REST API - no SDK, because the shop needs exactly one
 * call: upload an image, overwriting whatever the product had.
 *
 * The upload is signed: the parameters are sorted, joined, and hashed with the
 * API secret, so the secret itself never leaves the server. The picture is
 * uploaded once at the size the product page shows; the card size is a
 * transformation in the URL (see imageSources in the locals), so the grid and the
 * product page stay in step without a second upload.
 */
export class CloudinaryImageStorage implements ImageStorage {
  readonly name = 'cloudinary' as const;

  constructor(
    private readonly cloudName: string,
    private readonly apiKey: string,
    private readonly apiSecret: string,
  ) {}

  get isConfigured(): boolean {
    return Boolean(this.cloudName && this.apiKey && this.apiSecret);
  }

  private signature(params: Record<string, string>): string {
    const sorted = Object.keys(params).sort().map((key) => `${key}=${params[key]}`).join('&');
    return createHash('sha1').update(`${sorted}${this.apiSecret}`).digest('hex');
  }

  async store(slug: string, input: Buffer): Promise<StoredImage> {
    if (!this.isConfigured) throw new Error('cloudinary is not configured');

    const body = await sharp(input, { failOn: 'error' })
      .rotate()
      .resize({ width: 1600, withoutEnlargement: true })
      .jpeg({ quality: 84 })
      .toBuffer();

    const timestamp = String(Math.floor(Date.now() / 1000));
    const publicId = `store-x/products/${slug}`;
    const params: Record<string, string> = {
      invalidate: 'true',
      overwrite: 'true',
      public_id: publicId,
      timestamp,
    };

    const form = new FormData();
    form.append('file', new Blob([body], { type: 'image/jpeg' }), `${slug}.jpg`);
    form.append('api_key', this.apiKey);
    form.append('public_id', publicId);
    form.append('timestamp', timestamp);
    form.append('overwrite', 'true');
    form.append('invalidate', 'true');
    form.append('signature', this.signature(params));

    const response = await fetch(`https://api.cloudinary.com/v1_1/${this.cloudName}/image/upload`, {
      method: 'POST',
      body: form,
    });

    if (!response.ok) {
      const text = await response.text();
      throw new Error(`cloudinary upload failed with ${response.status}: ${text.slice(0, 300)}`);
    }

    const result = (await response.json()) as { secure_url?: string };
    if (!result.secure_url) throw new Error('cloudinary did not return a url');

    // The version segment is part of the URL: it changes when the picture does,
    // which is what makes the browser fetch the new one.
    return { imagePath: result.secure_url, files: [] };
  }
}
