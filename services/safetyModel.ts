// The meaning-based half of the safety check. The written patterns in safety.ts only catch phrasings someone thought
// of; this compares the meaning of a message (all-MiniLM-L6-v2 sentence embeddings, on the device) with labelled
// emergency, crisis and everyday messages through a small trained head (ml/train_safety.py).
// It can only add a warning, never remove one the patterns raised. If it can't load, the patterns still work alone.

import { cannotRead } from './safety';

export interface SafetyHead { labels: ['emergency', 'crisis', 'safe']; W: number[][]; b: number[]; thresholds: { emergency: number; crisis: number; maybeEmergency: number; maybeCrisis: number }; version: string }
/** 'maybe-…' = not sure enough to say so outright; the answer adds a clear line on when to get help. */
export type Hint = 'emergency' | 'crisis' | 'maybe-emergency' | 'maybe-crisis' | null;
type Embedder = (texts: string[]) => Promise<number[][]>;
/** The assistant's intent head (ml/train_intent.py): whole-message vector -> a screen id or 'answer'. */
export interface IntentHead { labels: string[]; W: number[][]; b: number[]; version: string }

export function intentOf(head: IntentHead, v: number[]): string {
  const z = head.W.map((w, i) => w.reduce((s, x, j) => s + x * v[j], head.b[i]));
  return head.labels[z.indexOf(Math.max(...z))];
}

/** The whole message plus each sentence, so one serious sentence in a long message is not averaged away. */
export function pieces(text: string): string[] {
  const t = text.trim().replace(/\s+/g, ' ').slice(0, 2000);
  const parts = t.split(/(?<=[.!?])\s+|[\n;]+/).map(s => s.trim()).filter(s => s.length > 3);
  return [...new Set([t, ...parts])].slice(0, 12);
}

export function judge(head: SafetyHead, vectors: number[][]): Hint {
  let emergency = 0, crisis = 0;
  for (const v of vectors) {
    const z = head.W.map((w, i) => w.reduce((s, x, j) => s + x * v[j], head.b[i]));
    const m = Math.max(...z), e = z.map(x => Math.exp(x - m)), sum = e.reduce((a, x) => a + x, 0);
    emergency = Math.max(emergency, e[0] / sum);
    crisis = Math.max(crisis, e[1] / sum);
  }
  if (crisis >= head.thresholds.crisis) return 'crisis';
  if (emergency >= head.thresholds.emergency) return 'emergency';
  if (crisis >= head.thresholds.maybeCrisis) return 'maybe-crisis';
  return emergency >= head.thresholds.maybeEmergency ? 'maybe-emergency' : null;
}

let loaded: Promise<{ embed: Embedder; head: SafetyHead; intentHead: IntentHead | null }> | null = null;

function load() {
  loaded ??= (async () => {
    const { env } = await import('./runtime');
    const { pipeline } = await import('@huggingface/transformers');
    const [extractor, head, intentHead] = await Promise.all([
      pipeline('feature-extraction', 'minilm', { dtype: 'q8', device: 'wasm' }),
      fetch(`${env.localModelPath}safety-head.json`).then(r => r.json() as Promise<SafetyHead>),
      // Optional: without it the assistant uses its written phrases.
      fetch(`${env.localModelPath}intent-head.json`).then(r => r.json() as Promise<IntentHead>).catch(() => null),
    ]);
    // One text at a time: the 8-bit model's output shifts slightly with padding, and this is how it was trained.
    const embed: Embedder = async texts => {
      const out: number[][] = [];
      for (const t of texts) out.push((await extractor(t, { pooling: 'mean', normalize: true })).tolist()[0]);
      return out;
    };
    return { embed, head, intentHead };
  })();
  loaded.catch(() => { loaded = null; });
  return loaded;
}

/**
 * What the meaning of the message suggests, or null (nothing serious, not English, or the model is not available).
 * Gives up after `waitMs`: the first use downloads about 50 MB, and nobody should wait on that to be told to call for help.
 */
export async function safetyHint(text: string, waitMs = 20_000): Promise<Hint> {
  return (await understand(text, waitMs)).hint;
}

/** safetyHint plus, for the assistant, the intent head's choice (undefined when the model is not available). */
export async function understand(text: string, waitMs = 20_000): Promise<{ hint: Hint; intent?: string }> {
  if (!text.trim() || cannotRead(text)) return { hint: null }; // the model only knows English: it called a Hindi headache a crisis
  try {
    const late = new Promise<never>((_, no) => setTimeout(() => no(new Error(`no answer in ${waitMs} ms`)), waitMs));
    return await Promise.race([load().then(async ({ embed, head, intentHead }) => {
      const v = await embed(pieces(text));
      return { hint: judge(head, v), intent: intentHead ? intentOf(intentHead, v[0]) : undefined };
    }), late]);
  } catch (e) {
    console.warn('Safety model not available; using the written patterns only.', e);
    return { hint: null };
  }
}
