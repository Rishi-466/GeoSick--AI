// Scores the assistant on questions about GeoSick itself (ml/eval/app_help_20.json), the way the app runs it:
// MiniLM safety and intent heads, then services/assistant.ts. Writes the report named by argv[2].
// Usage: npx tsx scripts/eval_app_help.ts ml/reports/app_help_eval.json
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { command } from '../services/assistant';
import { intentOf, judge, pieces } from '../services/safetyModel';
import { nodeEmbedder } from './node_embedder';
import type { Page } from '../types';

const root = resolve(import.meta.dirname, '..');
const PAGES: Page[] = ['welcome', 'image-analysis', 'prescription-analysis', 'mental-health', 'symptom-checker', 'water-log', 'health-briefing', 'activity-history', 'issues', 'data', 'about', 'contact', 'explore'];
const items: { text: string; answer: string; pages: string[] }[] = JSON.parse(readFileSync(resolve(root, 'ml/eval/app_help_20.json'), 'utf8')).items;
const embed = await nodeEmbedder();
const head = JSON.parse(readFileSync(resolve(root, 'public/models/safety-head.json'), 'utf8'));
const ih = JSON.parse(readFileSync(resolve(root, 'public/models/intent-head.json'), 'utf8'));
const rows = [];
for (const it of items) {
  const v = await embed(pieces(it.text));
  const r = command(it.text, PAGES, judge(head, v), intentOf(ih, v[0]) as Page | 'answer');
  const ok = r.action === 'navigate' ? it.pages.includes(r.page!) : new RegExp(it.answer, 'i').test(r.responseText);
  rows.push({ text: it.text, ok, got: r.action === 'navigate' ? `open ${r.page}` : r.responseText.slice(0, 160) });
}
const right = rows.filter(r => r.ok).length;
const out = { set: 'ml/eval/app_help_20.json', date: new Date().toISOString().slice(0, 10), accuracy: +(right / rows.length).toFixed(3), right, total: rows.length, rows };
writeFileSync(resolve(root, process.argv[2]), JSON.stringify(out, null, 1) + '\n');
console.log(`${right}/${rows.length}`);
for (const r of rows) if (!r.ok) console.log('MISS', r.text, '->', r.got);
