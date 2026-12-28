import { defineConfig } from 'vite';
import { resolve } from 'node:path';

export default defineConfig({
  base: process.env.UPRIFT_BASE || '/',
  build: {
    target: 'es2022',
    rollupOptions: { input: { site: resolve('index.html'), play: resolve('play/index.html') } },
    chunkSizeWarningLimit: 1700
  }
});
