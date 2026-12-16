// MiniLM sentence embeddings in Node, from the app's own model file and one text at a time like the app.
import { resolve } from 'node:path';
import { env, pipeline } from '@huggingface/transformers';

export async function nodeEmbedder() {
  env.allowRemoteModels = false;
  env.localModelPath = resolve(import.meta.dirname, '../public/models') + '/';
  const extractor = await pipeline('feature-extraction', 'minilm', { dtype: 'q8' });
  return async (texts: string[]) => {
    const out: number[][] = [];
    for (const t of texts) out.push((await extractor(t, { pooling: 'mean', normalize: true })).tolist()[0] as number[]);
    return out;
  };
}
