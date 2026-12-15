import { defineConfig } from 'vite';
import { fileURLToPath } from 'node:url';

const r = (p) => fileURLToPath(new URL(p, import.meta.url));

export default defineConfig({
  build: {
    // hashed bundles live in /static/ so _headers can cache them immutably;
    // /assets/ is reserved for the unhashed client photos in public/
    assetsDir: 'static',
    target: 'es2020',
    chunkSizeWarningLimit: 900,
    rollupOptions: {
      input: { main: r('./index.html'), notfound: r('./404.html') },
    },
  },
  server: { port: 4181, strictPort: true },
  preview: { port: 4181, strictPort: true },
});
