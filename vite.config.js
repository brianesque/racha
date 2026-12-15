import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';

const version = new Date().toISOString().slice(0, 16).replace(/[-:T]/g, '');

export default defineConfig({
  base: './',
  define: { __VERSION__: JSON.stringify(version) },
  plugins: [
    preact(),
    {
      name: 'version-json',
      generateBundle() {
        this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify({ version }) });
      },
    },
  ],
});
