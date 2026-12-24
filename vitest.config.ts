import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      include: ['lib/**/*.ts'],
      // Site wiring that only runs inside Next.js.
      exclude: ['lib/**/*.test.ts', 'lib/shared.ts', 'lib/source.ts', 'lib/cn.ts'],
      reporter: ['text', 'text-summary'],
      thresholds: { lines: 80, functions: 80, statements: 80, branches: 75 },
    },
  },
});
