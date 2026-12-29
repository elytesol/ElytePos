import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  // The standalone storefront is served under /store by the ElytePOS server.
  base: '/store/',
  root: path.join(rootDir, 'client', 'store'),
  plugins: [react()],
  build: {
    outDir: path.join(rootDir, 'client', 'store', 'dist'),
    emptyOutDir: true,
    sourcemap: false
  }
});
