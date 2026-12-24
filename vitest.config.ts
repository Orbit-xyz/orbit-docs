import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    coverage: {
      include: ['lib/**/*.ts'],
      // Site wiring that only runs inside Next.js, and code that needs a live network.
      exclude: ['lib/**/*.test.ts', 'lib/shared.ts', 'lib/source.ts', 'lib/cn.ts', 'lib/fetch-events.ts', 'lib/vault-transactions.ts'],
      reporter: ['text', 'text-summary'],
      thresholds: { lines: 80, functions: 80, statements: 80, branches: 75 },
    },
  },
});
