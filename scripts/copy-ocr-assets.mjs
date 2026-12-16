// Copies the on-device text reader (tesseract.js worker, its WebAssembly core and the English language data) from
// node_modules into public/tesseract/, so prescriptions are read in the browser without downloading anything from
// the internet. Runs before `dev` and `build`. Licences: tesseract.js and tesseract.js-core Apache-2.0,
// @tesseract.js-data/eng MIT (data from tesseract-ocr/tessdata_best, Apache-2.0).
import { cpSync, mkdirSync, existsSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const out = resolve(root, 'public/tesseract');
mkdirSync(resolve(out, 'lang'), { recursive: true });
const files = [
  ['node_modules/tesseract.js/dist/worker.min.js', 'worker.min.js'],
  ...['lstm', 'simd-lstm', 'relaxedsimd-lstm'].map(v => [`node_modules/tesseract.js-core/tesseract-core-${v}.wasm.js`, `tesseract-core-${v}.wasm.js`]),
  ['node_modules/@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz', 'lang/eng.traineddata.gz'],
];
for (const [from, to] of files) {
  const src = resolve(root, from);
  if (!existsSync(src)) throw new Error(`missing ${from}: run npm install`);
  cpSync(src, resolve(out, to));
}
console.log('copied OCR assets to public/tesseract/');
