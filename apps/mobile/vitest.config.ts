import { defineConfig } from 'vitest/config';
// Pure-logic unit tests only (no React Native runtime). UI is verified on device/simulator.
export default defineConfig({ test: { include: ['src/**/*.test.ts'], environment: 'node' } });
