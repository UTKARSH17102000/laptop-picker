import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Single-file build: JS, CSS and products.json are inlined into dist/index.html,
// so the submission is one HTML file that opens straight from disk (file://).
export default defineConfig({
  plugins: [react(), viteSingleFile()],
  base: './',
});
