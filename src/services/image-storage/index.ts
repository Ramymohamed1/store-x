import { env } from '../../config/env.js';
import { CloudinaryImageStorage } from './cloudinary.js';
import { LocalImageStorage } from './local.js';
import type { ImageStorage } from './types.js';

/**
 * The store the shop uses for product pictures: Cloudinary when its credentials
 * are in the environment, the local filesystem otherwise. Nothing else in the
 * codebase knows which one is in use.
 */
const cloudinary = new CloudinaryImageStorage(
  env.CLOUDINARY_CLOUD_NAME,
  env.CLOUDINARY_API_KEY,
  env.CLOUDINARY_API_SECRET,
);

export const imageStorage: ImageStorage = cloudinary.isConfigured ? cloudinary : new LocalImageStorage();
export type { ImageStorage, StoredImage } from './types.js';
