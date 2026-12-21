/**
 * The two values this repository published.
 *
 * A development `SESSION_SECRET` sat in `.env.example` and an admin password in the
 * README until 18 December, and both are still in the git history. They were never
 * valid on the live admin, and this is the test that says why: the process refuses
 * either of them at boot, in every environment, before it opens a port.
 *
 * The check runs the real entry point in a child process with each value set, so what
 * is asserted is the process's behaviour rather than a function's return value.
 */
import { spawnSync } from 'node:child_process';
import { describe, expect, it } from 'vitest';

const PUBLISHED_SECRET = 'dev-only-change-me-0123456789abcdef0123456789abcdef';
const PUBLISHED_PASSWORD = 'storex12345';

function boot(env: Record<string, string>): { status: number | null; stderr: string; stdout: string } {
  // `src/config/env.ts` parses at import time and exits on a published value, so
  // importing it in a child process is the whole test.
  const result = spawnSync(
    process.execPath,
    ['--import', 'tsx', '-e', "import('./src/config/env.ts').then(() => { console.log('booted'); })"],
    {
      cwd: process.cwd(),
      encoding: 'utf8',
      timeout: 30_000,
      env: {
        ...process.env,
        NODE_ENV: 'production',
        DATABASE_URL: 'postgres://unused@127.0.0.1:5432/unused',
        ADMIN_EMAIL: 'admin@store-x.test',
        ...env,
      },
    },
  );

  return { status: result.status, stderr: result.stderr ?? '', stdout: result.stdout ?? '' };
}

describe('the values the repository used to publish', () => {
  it('refuses the published session secret', () => {
    const result = boot({ SESSION_SECRET: PUBLISHED_SECRET, ADMIN_PASSWORD: 'a-fresh-password-1234' });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('SESSION_SECRET');
    expect(result.stdout).not.toContain('booted');
  });

  it('refuses the published admin password', () => {
    const result = boot({ SESSION_SECRET: 'a-fresh-secret-0123456789abcdef0123456789', ADMIN_PASSWORD: PUBLISHED_PASSWORD });
    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('ADMIN_PASSWORD');
    expect(result.stdout).not.toContain('booted');
  });

  it('boots on values of its own', () => {
    // The control: without this, a broken harness would look like a pass.
    const result = boot({
      SESSION_SECRET: 'a-fresh-secret-0123456789abcdef0123456789',
      ADMIN_PASSWORD: 'a-fresh-password-1234',
    });
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('booted');
  });
});
