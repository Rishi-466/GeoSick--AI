// Embeds the labelled safety messages with the same MiniLM file the app ships.
// Output: ml/data/safety_vectors.json ({ set: { group: number[][] } }) for ml/train_safety.py.
// The blind test set is deliberately left out. Usage: npx tsx scripts/embed_safety.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nodeEmbedder } from './node_embedder';

const root = resolve(import.meta.dirname, '..');
const embed = await nodeEmbedder();
const out: Record<string, Record<string, number[][]>> = {};
for (const set of ['safety_train', 'safety_test', 'safety_fresh', 'crisis_dev']) {
  const d = JSON.parse(readFileSync(resolve(root, `ml/eval/${set}.json`), 'utf8'));
  out[set] = {};
  for (const g of ['emergency', 'crisis', 'safe']) if (d[g]) out[set][g] = await embed(d[g]);
}
writeFileSync(resolve(root, 'ml/data/safety_vectors.json'), JSON.stringify(out));
console.log('wrote ml/data/safety_vectors.json');
