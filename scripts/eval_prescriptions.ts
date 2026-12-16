// Measures the Prescription Reader on the synthetic prescription photos (ml/make_prescriptions.py).
// Step 1 reads every photo once with the same tesseract.js version and English data the app ships, and caches the
// text (ml/data/prescriptions/ocr.json). Step 2 chooses the matching tolerance on the val photos only (best F1).
// Step 3 scores the test and fresh photos with that setting. Writes ml/reports/prescription_eval.json.
// A reported name counts as correct if it is the written name, or a brand whose ingredient list contains it.
// Usage: node scripts/eval_prescriptions.ts
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { createWorker } from 'tesseract.js';
import { buildIndex, findMedicines, DEFAULT_TOLERANCE, type Tolerance, type MedicineList } from '../services/prescription.ts';

const root = resolve(import.meta.dirname, '..');
const dir = resolve(root, 'ml/data/prescriptions');
type Med = { name: string; in_list: boolean };
type Truth = { id: number; split: 'val' | 'test' | 'fresh'; style: string; font: string; medicines: Med[] };
const truth: Truth[] = JSON.parse(readFileSync(resolve(dir, 'truth.json'), 'utf8'));
const index = buildIndex(JSON.parse(readFileSync(resolve(root, 'public/data/medicines.json'), 'utf8')) as MedicineList);

const ocrPath = resolve(dir, 'ocr.json');
let ocr: Record<number, { text: string; confidence: number; ms: number }> = existsSync(ocrPath) ? JSON.parse(readFileSync(ocrPath, 'utf8')) : {};
if (Object.keys(ocr).length < truth.length) {
  const worker = await createWorker('eng', 1, { langPath: resolve(root, 'node_modules/@tesseract.js-data/eng/4.0.0_best_int'), gzip: true, cachePath: resolve(dir, '.cache') });
  for (const t of truth) {
    if (ocr[t.id]) continue;
    const t0 = performance.now();
    const { data } = await worker.recognize(resolve(dir, `${String(t.id).padStart(3, '0')}.jpg`));
    ocr[t.id] = { text: data.text, confidence: data.confidence, ms: Math.round(performance.now() - t0) };
    if (t.id % 25 === 0) { console.log(t.id, ocr[t.id].ms, 'ms'); writeFileSync(ocrPath, JSON.stringify(ocr)); }
  }
  await worker.terminate();
  writeFileSync(ocrPath, JSON.stringify(ocr));
}

function score(rows: Truth[], tol: Tolerance) {
  let tp = 0, fn = 0, fp = 0, outFound = 0, outTotal = 0;
  for (const t of rows) {
    const found = findMedicines(ocr[t.id].text, index, tol);
    const used = new Set<number>();
    const want = t.medicines.filter(m => m.in_list).map(m => m.name);
    for (const w of want) {
      const k = found.findIndex((f, i) => !used.has(i) && (f.name.toLowerCase() === w || (f.generic ?? '').includes(w)));
      if (k >= 0) { tp++; used.add(k); } else fn++;
    }
    fp += found.filter((_, i) => !used.has(i)).length;
    for (const m of t.medicines.filter(m => !m.in_list)) { outTotal++; if (found.some(f => f.matched.includes(m.name))) outFound++; }
  }
  const precision = tp / Math.max(1, tp + fp), recall = tp / Math.max(1, tp + fn);
  return { names: tp + fn, found: tp, missed: fn, wrong_extra: fp, precision: +precision.toFixed(3), recall: +recall.toFixed(3),
    f1: +(2 * precision * recall / Math.max(1e-9, precision + recall)).toFixed(3), unknown_brands: outTotal, unknown_brands_matched_to_something: outFound };
}

const val = truth.filter(t => t.split === 'val'), test = truth.filter(t => t.split === 'test'), fresh = truth.filter(t => t.split === 'fresh');
const grid: Tolerance[] = [];
for (const minLength of [4, 5]) for (const oneEditFrom of [5, 6, 7, 99]) for (const twoEditsFrom of [8, 9, 11, 99])
  if (twoEditsFrom >= oneEditFrom) grid.push({ minLength, oneEditFrom, twoEditsFrom });
const trials = grid.map(tol => ({ tol, val: score(val, tol) })).sort((a, b) => b.val.f1 - a.val.f1);
const chosen = trials[0].tol;
console.log('chosen on val:', chosen, trials[0].val, 'default:', DEFAULT_TOLERANCE);

const byStyle = (rows: Truth[]) => Object.fromEntries(['typed', 'handwriting-style'].map(s => [s, score(rows.filter(r => r.style === s), chosen)]));
const conf = (rows: Truth[]) => +(rows.reduce((a, t) => a + ocr[t.id].confidence, 0) / rows.length).toFixed(1);
const ms = test.map(t => ocr[t.id].ms).sort((a, b) => a - b);
const report = {
  note: "'fresh_test' is the held-out score: 200 photos drawn after the last change to the medicine list and scored once. 'test' is not held out any more: the first run on it (ml/reports/prescription_eval_run1.json: precision 0.995, recall 0.941) exposed mistakes in the list that were then fixed.",
  date: new Date().toISOString().slice(0, 10),
  ocr: 'tesseract.js 7 (LSTM), English 4.0.0_best_int, in Node on CPU (same files the app ships)',
  data: 'Synthetic photos drawn by ml/make_prescriptions.py: half typed, half handwriting-style fonts, phone-photo damage. Not real handwriting.',
  chosen_on_val: chosen,
  val_top5: trials.slice(0, 5).map(t => ({ ...t.tol, f1: t.val.f1 })),
  fresh_test: { all: score(fresh, chosen), ...byStyle(fresh) },
  test: { all: score(test, chosen), ...byStyle(test) },
  mean_ocr_confidence: { typed: conf(test.filter(t => t.style === 'typed')), 'handwriting-style': conf(test.filter(t => t.style !== 'typed')) },
  seconds_per_photo_median: +(ms[Math.floor(ms.length / 2)] / 1000).toFixed(2),
};
mkdirSync(resolve(root, 'ml/reports'), { recursive: true });
writeFileSync(resolve(root, 'ml/reports/prescription_eval.json'), JSON.stringify(report, null, 1) + '\n');
console.log(JSON.stringify({ fresh: report.fresh_test, test: report.test }, null, 1));
