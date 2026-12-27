import { defineConfig } from 'vitest/config';

/** Mutation testing runs the unit tests only. */
export default defineConfig({
  test: { include: ['tests/unit/**/*.test.ts'], restoreMocks: true, unstubGlobals: true },
});
