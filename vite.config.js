import { defineConfig } from 'vite';

// Dos páginas: la landing y su versión mala (fea.html), a la que se llega desde el pie.
export default defineConfig({
  build: { rollupOptions: { input: { main: 'index.html', fea: 'fea.html' } } },
});
