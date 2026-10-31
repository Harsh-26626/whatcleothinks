import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    testTimeout: 240000,
    hookTimeout: 30000,
    include: ['tests/**/*-live.test.ts'],
  },
});

