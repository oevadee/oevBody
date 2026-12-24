import { fileURLToPath } from 'node:url';

import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

import { catalogue } from './catalogue.ts';

// `@/` is the iPhone app's own src, for the plain TypeScript that both share (macros, plans, dates).
// Nothing that imports React Native, Expo or the phone's database may come in.
export default defineConfig({
  plugins: [react(), catalogue()],
  resolve: { alias: { '@': fileURLToPath(new URL('../src', import.meta.url)) }, dedupe: ['react', 'react-dom'] },
  server: { port: 5175 },
  test: { include: ['src/**/*.test.ts'] },
});
