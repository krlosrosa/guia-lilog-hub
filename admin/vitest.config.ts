import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    globals: true,
    setupFiles: ['./vitest.setup.ts'],
    include: [
      'src/**/*.spec.ts',
      'src/**/*.spec.tsx',
      'src/**/*.test.ts',
      'src/**/*.test.tsx',
    ],
  },
  resolve: {
    alias: {
      '~': path.resolve(__dirname, './src'),
      'server-only': path.resolve(__dirname, './src/test/mocks/server-only.ts'),
      'next/cache': path.resolve(__dirname, './src/test/mocks/next-cache.ts'),
      'next/dynamic': path.resolve(__dirname, './src/test/mocks/next-dynamic.tsx'),
    },
  },
  ssr: {
    noExternal: ['server-only'],
  },
});
