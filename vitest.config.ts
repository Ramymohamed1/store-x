import 'dotenv/config';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // The integration suite shares one Postgres database, so files must not race.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 20_000,
    env: {
      NODE_ENV: 'test',
      SESSION_SECRET: 'test-secret-0123456789abcdef0123456789abcdef',
      DATABASE_URL: process.env.DATABASE_URL ?? 'postgresql://store-x:store-x@localhost:5432/store-x',
    },
  },
});
