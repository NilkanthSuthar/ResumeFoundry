import { defineConfig } from 'vitest/config';
import path from 'path';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // The store and git tests touch a real temp directory and a real
    // repository, and they mutate process.env.WORKSPACE_PATH. Running files in
    // separate forks keeps that state from leaking between them.
    pool: 'forks',
    testTimeout: 20000,
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
});
