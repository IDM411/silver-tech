import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { parse } from 'yaml';

/** Case packs and lessons are written in YAML and compiled to plain JSON. */
const yaml = (): Plugin => ({
  name: 'yaml',
  enforce: 'pre',
  transform(src, id) {
    if (id.endsWith('.yaml')) return { code: `export default ${JSON.stringify(parse(src))}`, map: null };
  },
});

export default defineConfig({
  plugins: [yaml(), react(), viteSingleFile()],
  build: { assetsInlineLimit: 1e8 },
});
