// Word error rate of the on-device speech model (Whisper tiny.en, public/models/whisper-tiny.en) on ml/eval/speech.
// Usage: npx tsx scripts/eval_speech.ts   (writes ml/reports/speech_eval.json)
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { env, pipeline } from '@huggingface/transformers';

const root = resolve(import.meta.dirname, '..');
const set = JSON.parse(readFileSync(resolve(root, 'ml/eval/speech/refs.json'), 'utf8'));

/** 16-bit PCM mono WAV to samples in [-1, 1]. */
function wav(file: string): Float32Array {
  const b = readFileSync(file);
  let i = 12;
  while (b.toString('ascii', i, i + 4) !== 'data') i += 8 + b.readUInt32LE(i + 4);
  const pcm = new Int16Array(b.buffer.slice(b.byteOffset + i + 8, b.byteOffset + i + 8 + b.readUInt32LE(i + 4)));
  return Float32Array.from(pcm, x => x / 32768);
}

const words = (t: string) => t.toLowerCase().replace(/geo ?sick/g, 'geosick').replace(/[^a-z0-9' ]+/g, ' ').trim().split(/\s+/).filter(Boolean);
function edits(a: string[], b: string[]) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++)
    d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

env.allowRemoteModels = false;
env.localModelPath = resolve(root, 'public/models') + '/';
const asr = await pipeline('automatic-speech-recognition', 'whisper-tiny.en', { dtype: { encoder_model: 'q8', decoder_model_merged: 'q8' } });
let errs = 0, total = 0, exact = 0;
const rows = [];
for (const it of set.items) {
  const t = performance.now();
  const out = await asr(wav(resolve(root, 'ml/eval/speech', it.file))) as { text: string };
  const ref = words(it.text), hyp = words(out.text);
  const e = edits(ref, hyp);
  errs += e; total += ref.length; exact += e === 0 ? 1 : 0;
  rows.push({ file: it.file, ref: it.text, heard: out.text.trim(), word_errors: e, seconds: +((performance.now() - t) / 1000).toFixed(2) });
}
const report = { model: 'onnx-community/whisper-tiny.en (8-bit encoder and merged decoder)', set: 'ml/eval/speech (synthetic voice)', date: new Date().toISOString().slice(0, 10), wer: +(errs / total).toFixed(3), exact_sentences: `${exact}/${rows.length}`, rows };
writeFileSync(resolve(root, 'ml/reports/speech_eval.json'), JSON.stringify(report, null, 1) + '\n');
console.log(`WER ${report.wer}, exact ${report.exact_sentences}`);
for (const r of rows) if (r.word_errors) console.log(r.ref, '->', r.heard);
