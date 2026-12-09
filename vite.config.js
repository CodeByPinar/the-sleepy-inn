import { defineConfig } from 'vite';

// Relative asset paths, so the built game works from any folder (e.g. GitHub Pages under /the-sleepy-inn/).
export default defineConfig({
  base: './',
});
