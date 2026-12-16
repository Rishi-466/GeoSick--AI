// Area Scan: photo -> visible environmental hazards, on the device.
// Features: DINOv2-small (Meta, Apache-2.0, int8 ONNX in public/models/dinov2-small) -> [CLS token, mean of patch
// tokens] = 768 numbers, the same pooling the sister project GeoTrace uses. Head: multinomial logistic regression
// over six classes, trained by ml/train.py on Wikimedia Commons photos (public/models/hazard-head.json).
// When the top class is less likely than the threshold chosen on the val split, the result says the photo is unclear
// instead of guessing. Accuracy and its limits: MODEL_CARD_AREA_SCAN.md and ml/reports/hazard_eval.json.
import type { AnalysisResult } from '../types';

export const LABELS = ['standing_water', 'waste_sewage', 'flooding', 'mould_damp', 'smoke_haze', 'no_hazard'] as const;
export type Label = typeof LABELS[number];

export interface HazardHead { dim: number; labels: Label[]; W: number[][]; b: number[]; threshold: number; version: string }

/** CLS token plus the mean of the patch tokens, from last_hidden_state [1, tokens, hidden]. */
export function pool(hidden: Float32Array | number[], tokens: number, size: number): number[] {
  const out = new Array(size * 2).fill(0);
  for (let j = 0; j < size; j++) out[j] = hidden[j];
  for (let t = 1; t < tokens; t++) for (let j = 0; j < size; j++) out[size + j] += hidden[t * size + j];
  for (let j = 0; j < size; j++) out[size + j] /= tokens - 1;
  return out;
}

export function probabilities(head: HazardHead, x: number[]): number[] {
  const z = head.W.map((w, k) => w.reduce((acc, wj, j) => acc + wj * x[j], head.b[k]));
  const m = Math.max(...z);
  const e = z.map(v => Math.exp(v - m));
  const s = e.reduce((a, b) => a + b, 0);
  return e.map(v => v / s);
}

interface Info { hazard: string; description: string; diseases: { name: string; cause: string; precautions: string[] }[] }

// What each hazard means for health, in plain words (based on WHO and CDC public guidance).
export const INFO: Record<Exclude<Label, 'no_hazard'>, Info> = {
  standing_water: {
    hazard: 'Standing water', description: 'Still water such as puddles, open containers or blocked drains, where mosquitoes can breed within about a week.',
    diseases: [
      { name: 'Mosquito-borne illnesses (such as dengue, malaria or chikungunya, where they occur)', cause: 'Mosquitoes lay eggs in still water. Some species spread viruses and parasites when they bite.',
        precautions: ['Empty, cover or drain containers that hold water at least once a week.', 'Clear blocked drains and gutters.', 'Use insect repellent and wear long sleeves at dawn and dusk.', 'See a doctor promptly for a high fever.'] },
    ],
  },
  waste_sewage: {
    hazard: 'Rubbish or sewage', description: 'Piled-up rubbish, litter or open sewage, which attract flies, rats and mosquitoes and can contaminate water.',
    diseases: [
      { name: 'Diarrhoea and other water-borne infections (such as cholera or typhoid)', cause: 'Germs from sewage and rotting waste can get into water and food, often carried by flies or hands.',
        precautions: ['Drink boiled, treated or bottled water.', 'Wash hands with soap before eating and after using the toilet.', 'Keep food covered and away from flies.'] },
      { name: 'Leptospirosis and illnesses spread by rats', cause: 'Rats around rubbish can pass infections through their urine, especially into water and soil.',
        precautions: ['Avoid touching rubbish or wading through dirty water barefoot.', 'Cover cuts and wear gloves and boots when cleaning up.', 'Report illegal dumping to your local council.'] },
    ],
  },
  flooding: {
    hazard: 'Flooding', description: 'Flood water, which can carry sewage, chemicals and debris and leave standing water behind.',
    diseases: [
      { name: 'Water-borne illness and leptospirosis after floods', cause: 'Flood water often mixes with sewage; drinking it or wading through it with cuts can cause infections.',
        precautions: ['Avoid walking or driving through flood water.', 'Drink only boiled, treated or bottled water until your supply is declared safe.', 'Throw away food that has touched flood water.'] },
      { name: 'Injuries and electric shock', cause: 'Flood water hides sharp objects, open drains and live electricity.',
        precautions: ['Stay out of water near fallen power lines.', 'Turn off electricity at the mains before entering a flooded building, if it is safe to do so.'] },
    ],
  },
  mould_damp: {
    hazard: 'Mould and damp', description: 'Damp patches or mould growth on walls or ceilings, often from leaks, condensation or poor ventilation.',
    diseases: [
      { name: 'Asthma, allergies and breathing problems', cause: 'Mould releases spores and irritants that can trigger asthma, coughing, wheezing and allergic reactions, especially in children.',
        precautions: ['Open windows or use extractor fans when cooking, bathing and drying clothes.', 'Fix leaks and clean small patches of mould with soapy water while wearing gloves.', 'Get large areas of mould dealt with by a professional, and keep babies and people with asthma away from them.'] },
    ],
  },
  smoke_haze: {
    hazard: 'Smoke or haze', description: 'Visible smoke, smog or haze in the air, which often comes with high fine-particle pollution.',
    diseases: [
      { name: 'Breathing problems and asthma flare-ups', cause: 'Fine particles in smoke and smog reach deep into the lungs and can worsen asthma, COPD and heart conditions.',
        precautions: ['Check the live air quality in your Daily Health Briefing.', 'Keep hard outdoor exercise short while it is hazy.', 'A well-fitting N95/FFP2 mask filters most fine particles.'] },
    ],
  },
};

export const LABEL_NAMES: Record<Label, string> = {
  standing_water: 'standing water', waste_sewage: 'rubbish or sewage', flooding: 'flooding', mould_damp: 'mould or damp', smoke_haze: 'smoke or haze', no_hazard: 'no obvious hazard',
};

/** Turns class probabilities into the report the Area Scan screen shows. */
export function describe(probs: number[], head: Pick<HazardHead, 'labels' | 'threshold'>): AnalysisResult & { top: Label; confidence: number } {
  const order = probs.map((p, i) => [p, i] as const).sort((a, b) => b[0] - a[0]);
  const [pTop, iTop] = order[0];
  const top = head.labels[iTop];
  const note = 'This is an estimate from the photo only. It can miss things that are hard to see (like germs in water or invisible pollution) and can be fooled by unusual photos.';
  // The raw confidence runs too high to show as a percentage, so a named hazard quotes the held-out test instead (101 of 123 right).
  const rate = 'In testing, GeoSick was right about 8 times in 10 when it named a hazard.';
  if (pTop < head.threshold) {
    const guesses = order.slice(0, 2).map(([, i]) => LABEL_NAMES[head.labels[i]]).join(' or ');
    return { top, confidence: pTop, hazards: [], diseases: [],
      summary: `GeoSick couldn't tell clearly what this photo shows. Its best guesses are ${guesses}. Try a clearer photo of the area, taken in daylight. ${note}` };
  }
  if (top === 'no_hazard') {
    return { top, confidence: pTop, hazards: [], diseases: [],
      summary: `GeoSick didn't see an obvious environmental hazard in this photo. Things like dirty water, mould behind surfaces or polluted air aren't always visible. ${note}` };
  }
  const labels: Exclude<Label, 'no_hazard'>[] = [top as Exclude<Label, 'no_hazard'>];
  // A second hazard is added when it is also clearly likely (for example rubbish in flood water).
  const [p2, i2] = order[1];
  if (p2 >= 0.25 && head.labels[i2] !== 'no_hazard') labels.push(head.labels[i2] as Exclude<Label, 'no_hazard'>);
  const hazards = labels.map(l => ({ hazard: INFO[l].hazard, description: INFO[l].description }));
  const diseases = labels.flatMap(l => INFO[l].diseases);
  return { top, confidence: pTop, hazards, diseases,
    summary: `This photo most likely shows ${LABEL_NAMES[top]}${labels[1] ? `, possibly with ${LABEL_NAMES[labels[1]]}` : ''}. Below are the health risks this can bring and simple ways to reduce them. ${rate} ${note}` };
}

let loaded: Promise<{ extract: (img: unknown) => Promise<number[]>; head: HazardHead }> | null = null;

function load() {
  loaded ??= (async () => {
    const { env } = await import('./runtime');
    const { AutoProcessor, AutoModel } = await import('@huggingface/transformers');
    const [processor, model, head] = await Promise.all([
      AutoProcessor.from_pretrained('dinov2-small'),
      AutoModel.from_pretrained('dinov2-small', { dtype: 'q8', device: 'wasm' }),
      fetch(`${env.localModelPath}hazard-head.json`).then(r => r.json() as Promise<HazardHead>),
    ]);
    const extract = async (img: unknown) => {
      const inputs = await processor(img);
      const { last_hidden_state: h } = await model(inputs);
      const [, tokens, size] = h.dims as number[];
      return pool(h.data as Float32Array, tokens, size);
    };
    return { extract, head };
  })();
  loaded.catch(() => { loaded = null; });
  return loaded;
}

export interface ScanResult extends AnalysisResult { top: Label; confidence: number; features: number[]; version: string }

export async function scanPhoto(image: Blob): Promise<ScanResult> {
  const { RawImage } = await import('@huggingface/transformers');
  const { extract, head } = await load();
  const features = await extract(await RawImage.fromBlob(image));
  return { ...describe(probabilities(head, features), head), features, version: head.version };
}
