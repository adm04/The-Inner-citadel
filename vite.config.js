import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// `--mode single` inlines everything (models, fonts, js) into one html file
export default defineConfig(({ mode }) => mode === 'single'
  ? { base: './', publicDir: false, plugins: [viteSingleFile()], assetsInclude: ['**/*.bin', '**/*.glb'], build: { outDir: 'dist-single', assetsInlineLimit: 1e9 } }
  : { base: './', publicDir: false, assetsInclude: ['**/*.bin', '**/*.glb'], build: { assetsInlineLimit: 0 } });
