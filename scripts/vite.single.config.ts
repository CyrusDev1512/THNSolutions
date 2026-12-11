// Builds the demo into one folder; scripts/pack.py folds it into a single HTML file that opens without a server.
import { defineConfig, mergeConfig } from 'vite'
import base from '../vite.config'
export default mergeConfig(base, defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: process.env.OUT_DIR ?? 'dist-single', emptyOutDir: true, assetsInlineLimit: 100_000_000, cssCodeSplit: false, modulePreload: false,
    rollupOptions: { output: { inlineDynamicImports: true } },
  },
}))
