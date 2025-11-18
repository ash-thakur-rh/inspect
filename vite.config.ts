import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  build: {
    target: 'node20', // Target Node.js
    lib: {
      entry: resolve(__dirname, 'src/extension.ts'),
      formats: ['cjs'],
      fileName: 'extension',
    },
    rollupOptions: {
      external: [
        '@podman-desktop/api',
        'tar-stream',
        'fs',
        'fs/promises',
        'path',
        'events',
        'os',
        'child_process',
        'util',
      ],
    },
    outDir: 'dist',
    minify: false,
    sourcemap: true,
  },
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  ssr: {
    // Treat as server-side rendering (Node.js environment)
    noExternal: false,
  },
});
