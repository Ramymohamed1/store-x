import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { projectRoot } from '../app.js';

/**
 * Asset URLs carry the content hash of the file they point at, so a deploy that
 * changes a stylesheet changes its URL. Without this a returning visitor keeps
 * the old CSS for as long as their browser cached it - the stylesheet path never
 * moves - and the new markup arrives wearing last week's clothes.
 *
 * The hash is read once per process, because a deploy restarts the process. The
 * one thing that changes a file without a restart is an uploaded product picture,
 * so that upload forgets the picture's entry (forgetAsset) and the next page asks
 * for the new bytes.
 */
const versions = new Map<string, string>();

export function assetVersion(urlPath: string): string {
  const cached = versions.get(urlPath);
  if (cached) return cached;

  let version = 'dev';
  try {
    const body = readFileSync(path.join(projectRoot, 'public', urlPath.replace(/^\//, '')));
    version = createHash('sha256').update(body).digest('hex').slice(0, 10);
  } catch {
    // A missing file is not worth failing a render over; the URL still works.
  }
  versions.set(urlPath, version);
  return version;
}

/** Forget one file's hash, after something wrote it while the process was running. */
export function forgetAsset(urlPath: string): void {
  versions.delete(urlPath);
}

/** The URL to link: the path itself, plus the version that belongs to this build. */
export function asset(urlPath: string): string {
  return `${urlPath}?v=${assetVersion(urlPath)}`;
}
