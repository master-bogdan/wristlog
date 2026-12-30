import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: { obsidian: new URL('./tests/fakes/obsidian.ts', import.meta.url).pathname },
  },
  test: {
    include: ['src/**/*.test.{ts,tsx}', 'tests/**/*.test.ts'],
    clearMocks: true,
    env: { TZ: 'UTC' },
    coverage: { include: ['src/**/*.{ts,tsx}'] },
  },
});
