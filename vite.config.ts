import { revisions } from './tools/revisions.ts';
import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig(({ command }) => ({
  define: { __UPRIFT_FILES__: JSON.stringify(command === 'build' ? revisions() : {}) },
  base: process.env.UPRIFT_BASE || '/',
  build: {
    target: 'es2022',
    rollupOptions: { input: { site: resolve('index.html'), play: resolve('play/index.html') } },
    chunkSizeWarningLimit: 1700,
  },
}));
