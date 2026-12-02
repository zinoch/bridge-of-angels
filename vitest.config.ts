import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@shared': path.resolve(__dirname, 'shared'),
    },
  },
  test: {
    environment: 'node',
    include: ['shared/__tests__/**/*.test.ts', 'server/__tests__/**/*.test.ts'],
    testTimeout: 30000,
  },
});
