// Prescription Reader: reads the text on a photo of a prescription on the device (tesseract.js, English, bundled
// with the app) and points out the medicine names it recognises from a list of real medicine names
// (public/data/medicines.json, built from the US FDA NDC Directory by ml/medicines.py).
// It shows what it read, never dosing advice: each medicine comes with the line it was found on, so the person can
// compare it with the paper, and the report always says to confirm everything with a pharmacist.
// Reading accuracy is measured in ml/reports/prescription_eval.json; handwriting is read poorly.
import type { PrescriptionAnalysisResult } from '../types';

export interface MedicineList { generics: string[]; brands: Record<string, string>; international: Record<string, string> }

export interface Match { name: string; matched: string; generic?: string; line: string; exact: boolean }

/** Edit distance with an early exit once it exceeds `max`. */
export function editDistance(a: string, b: string, max = 3): number {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      best = Math.min(best, cur[j]);
    }
    if (best > max) return max + 1;
    prev = cur;
  }
  return prev[b.length];
}

/** How many letter changes a word of this length may have and still count as a match (chosen on the val split). */
export const DEFAULT_TOLERANCE = { minLength: 4, oneEditFrom: 5, twoEditsFrom: 8 };
export type Tolerance = typeof DEFAULT_TOLERANCE;
const allowed = (len: number, t: Tolerance) => (len >= t.twoEditsFrom ? 2 : len >= t.oneEditFrom ? 1 : 0);

export function buildIndex(list: MedicineList) {
  const names = new Map<string, { generic?: string }>();
  for (const g of list.generics) names.set(g, {});
  for (const [b, g] of Object.entries(list.brands)) if (!names.has(b)) names.set(b, { generic: g });
  for (const [intl, us] of Object.entries(list.international)) names.set(intl, intl === us ? {} : { generic: us });
  const byFirst = new Map<string, string[]>();
  for (const n of names.keys()) {
    const k = n[0];
    if (!byFirst.has(k)) byFirst.set(k, []);
    byFirst.get(k)!.push(n);
  }
  return { names, byFirst };
}
export type MedicineIndex = ReturnType<typeof buildIndex>;

const title = (s: string) => s.replace(/\b[a-z]/g, c => c.toUpperCase());

/** Finds medicine names in OCR text: one- and two-word phrases, exact or within a few letter changes. */
export function findMedicines(text: string, index: MedicineIndex, tol: Tolerance = DEFAULT_TOLERANCE): Match[] {
  const out = new Map<string, Match>();
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    const words = line.toLowerCase().replace(/[^a-z\- ]+/g, ' ').split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      for (const n of [2, 1]) {
        if (i + n > words.length) continue;
        const phrase = words.slice(i, i + n).join(' ');
        if (phrase.replace(/[ -]/g, '').length < tol.minLength) continue;
        let best: { name: string; d: number } | null = null;
        if (index.names.has(phrase)) best = { name: phrase, d: 0 };
        else {
          const max = allowed(phrase.length, tol);
          if (max > 0) {
            for (const cand of index.byFirst.get(phrase[0]) ?? []) {
              const d = editDistance(phrase, cand, max);
              if (d <= max && (!best || d < best.d)) best = { name: cand, d };
            }
          }
        }
        if (best && !out.has(best.name)) {
          out.set(best.name, { name: title(best.name), matched: phrase, generic: index.names.get(best.name)?.generic, line, exact: best.d === 0 });
          if (n === 2) i++; // the next word was part of this name
          break;
        }
      }
    }
  }
  // A one-word match inside a longer matched name ("amoxicillin" inside "amoxicillin clavulanate") is dropped.
  const all = [...out.values()];
  return all.filter(m => !all.some(o => o !== m && o.name.length > m.name.length && o.name.toLowerCase().includes(m.name.toLowerCase())));
}

export const PHARMACIST_NOTE = 'Always check each medicine name and dose against the paper prescription and confirm them with your pharmacist or doctor before taking anything.';

export function toResult(text: string, confidence: number, matches: Match[]): PrescriptionAnalysisResult {
  const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 2);
  const readWell = confidence >= 60;
  const medicines = matches.map(m => ({
    name: m.generic ? `${m.name} (contains ${m.generic})` : m.name,
    dosage: `Line read from the photo: "${m.line.slice(0, 140)}". ${m.exact ? '' : `The photo showed "${m.matched}", which is close to this name. `}Check the dose on the paper with your pharmacist.`,
  }));
  const summary = !lines.length
    ? "GeoSick couldn't find readable text in this photo. Try a sharper, well-lit photo taken straight on, with the whole prescription in view."
    : `GeoSick read ${lines.length} line${lines.length === 1 ? '' : 's'} of text on your device and recognised ${medicines.length} medicine name${medicines.length === 1 ? '' : 's'}. ` +
      (readWell ? 'Reading photos can still go wrong, so compare every name with the paper.' : 'The text was hard to read (handwriting and blurry photos are difficult), so some names may be missing or wrong.');
  const precautions = [
    PHARMACIST_NOTE,
    "GeoSick doesn't give dosing advice. Take medicines only as your doctor or pharmacist told you.",
    'Tell your pharmacist about any other medicines, supplements or allergies you have.',
  ];
  if (lines.length && !medicines.length) precautions.splice(1, 0, "No medicine names were recognised. The list GeoSick uses doesn't include every brand, especially outside the US, so ask your pharmacist to read it with you.");
  return { summary, medicines, precautions };
}

// ---------- Browser: OCR with bundled tesseract.js ----------

let listPromise: Promise<MedicineIndex> | null = null;
const loadIndex = () => (listPromise ??= fetch(`${import.meta.env.BASE_URL}data/medicines.json`).then(r => {
  if (!r.ok) throw new Error('medicine list missing');
  return r.json() as Promise<MedicineList>;
}).then(buildIndex).catch(e => { listPromise = null; throw e; }));

export async function readPrescription(image: Blob): Promise<PrescriptionAnalysisResult> {
  const { createWorker } = await import('tesseract.js');
  const base = `${location.origin}${import.meta.env.BASE_URL}tesseract/`;
  const [index, worker] = await Promise.all([
    loadIndex(),
    createWorker('eng', 1, { workerPath: `${base}worker.min.js`, corePath: base, langPath: `${base}lang`, gzip: true, workerBlobURL: false }),
  ]);
  try {
    const { data } = await worker.recognize(image);
    return toResult(data.text, data.confidence, findMedicines(data.text, index));
  } finally {
    await worker.terminate();
  }
}
