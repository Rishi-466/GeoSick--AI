/// <reference types="vitest/config" />
import path from 'path';
import { createHash } from 'node:crypto';
import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';

// The globe libraries add small <style> tags of their own (rollup-plugin-postcss `styleInject`). Instead of allowing
// every inline style, the build lists their SHA-256 hashes in csp-style-hashes.json; cloudflare/prepare.mjs puts them
// in the Content-Security-Policy and leaves the file out of the site.
const cspStyleHashes = (): Plugin => {
  const hashes = new Set<string>();
  return {
    name: 'csp-style-hashes',
    apply: 'build',
    transform(code, id) {
      if (!id.includes('node_modules')) return;
      // styleInject puts the <style> tag in the page empty and adds the text after, so the empty text is checked too.
      for (const m of code.matchAll(/var css_\w+ = ("(?:[^"\\]|\\.)*");\s*styleInject\(/g))
        for (const css of ['', JSON.parse(m[1])]) hashes.add(`'sha256-${createHash('sha256').update(css).digest('base64')}'`);
    },
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'csp-style-hashes.json', source: JSON.stringify([...hashes].sort()) });
    },
  };
};

export default defineConfig({
  server: { port: 5540, strictPort: true },
  preview: { port: 5541, strictPort: true },
  plugins: [react(), cspStyleHashes()],
  resolve: {
    alias: { '@': path.resolve(__dirname, '.') },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    setupFiles: ['tests/setup.ts'],
  },
});
