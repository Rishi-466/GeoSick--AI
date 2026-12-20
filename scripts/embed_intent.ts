// Embeds the assistant's training messages (DEV set without crisis/emergency items, plus the hand-written paraphrases)
// with the same MiniLM file the app ships, one whole message at a time.
// Output: ml/data/intent_vectors.json ({ labels, vectors }) for ml/train_intent.py. No test or unseen set is read.
// Usage: npx tsx scripts/embed_intent.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { nodeEmbedder } from './node_embedder';

const root = resolve(import.meta.dirname, '..');
const embed = await nodeEmbedder();
const items: { text: string; expect: string }[] = ['assistant_dev', 'assistant_train_paraphrases']
  .flatMap(s => JSON.parse(readFileSync(resolve(root, `ml/eval/${s}.json`), 'utf8')).items)
  .filter((i: { expect: string }) => i.expect !== 'crisis' && i.expect !== 'emergency');
const vectors = await embed(items.map(i => i.text));
writeFileSync(resolve(root, 'ml/data/intent_vectors.json'), JSON.stringify({ labels: items.map(i => i.expect), vectors }));
console.log(`wrote ml/data/intent_vectors.json (${items.length} messages)`);
