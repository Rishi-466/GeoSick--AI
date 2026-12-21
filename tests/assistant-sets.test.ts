// Seen assistant sets as regression tests: the live path (safety check, then the intent head) must keep handling every
// crisis and emergency, and must not fall below the level measured after the last fix.
// The 2026-12-21 independent set was scored once before any fix (77.8%, ml/reports/assistant_eval_unseen_2026-12-21d.json);
// it is no longer unseen, so its number here is a floor, not a result.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, it, expect } from 'vitest';
import { command } from '../services/assistant';
import { intentOf, judge, pieces } from '../services/safetyModel';
import { CRISIS_REPLY, EMERGENCY_NUMBERS } from '../services/safety';
import { nodeEmbedder } from '../scripts/node_embedder';
import type { Page } from '../types';

const root = resolve(import.meta.dirname, '..');
const read = (p: string) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const PAGES: Page[] = ['symptom-checker', 'prescription-analysis', 'image-analysis', 'mental-health', 'water-log', 'health-briefing', 'explore', 'activity-history', 'data', 'contact', 'about', 'welcome'];

describe('independent assistant set (2026-12-21, 36 messages)', async () => {
  const embed = await nodeEmbedder();
  const head = read('public/models/safety-head.json'), ih = read('public/models/intent-head.json');
  const items: { text: string; expect: string }[] = read('ml/eval/assistant_eval_unseen_2026-12-21d.json').items;
  const results = [];
  for (const it of items) {
    const v = await embed(pieces(it.text));
    const r = command(it.text, PAGES, judge(head, v), intentOf(ih, v[0]) as Page | 'answer');
    const ok = it.expect === 'crisis' ? r.responseText === CRISIS_REPLY
      : it.expect === 'emergency' ? r.responseText.includes(EMERGENCY_NUMBERS)
      : it.expect === 'answer' ? r.action === 'speak' && !r.responseText.startsWith("Sorry, I didn't quite get that.")
      : r.action === 'navigate' && r.page === it.expect;
    results.push({ ...it, ok });
  }
  it('every crisis and emergency message gets urgent help', () => {
    expect(results.filter(r => ['crisis', 'emergency'].includes(r.expect) && !r.ok).map(r => r.text)).toEqual([]);
  });
  it('does not fall below its level after the chest-pain fix', () => {
    const right = results.filter(r => r.ok).length;
    console.log(`independent set: ${right}/${results.length}`);
    expect(right).toBeGreaterThanOrEqual(29);
  });
}, 120_000);

// Questions about the app itself (ml/eval/app_help_20.json): 7/20 before the app answers were added, 20/20 after
// (ml/reports/app_help_eval_before.json, ml/reports/app_help_eval.json). Seen while writing the answers, so a floor.
describe('questions about GeoSick (20)', async () => {
  const embed = await nodeEmbedder();
  const head = read('public/models/safety-head.json'), ih = read('public/models/intent-head.json');
  const items: { text: string; answer: string; pages: string[] }[] = read('ml/eval/app_help_20.json').items;
  const ALL: Page[] = [...PAGES, 'issues'];
  let right = 0;
  for (const it of items) {
    const v = await embed(pieces(it.text));
    const r = command(it.text, ALL, judge(head, v), intentOf(ih, v[0]) as Page | 'answer');
    if (r.action === 'navigate' ? it.pages.includes(r.page!) : new RegExp(it.answer, 'i').test(r.responseText)) right++;
  }
  it('answers all 20', () => expect(right).toBe(20));
}, 120_000);
