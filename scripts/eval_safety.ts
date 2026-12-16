// Measures the safety routing (written patterns + meaning model) on labelled messages, in both places a person types
// free text: the Symptom Checker and the assistant. Writes ml/reports/safety_eval.json.
//   safety_test, safety_fresh, crisis_dev   seen sets: their misses were used to improve the check and they train the
//     meaning model, so these numbers only guard against regressions. Their first, unseen scores are kept in
//     ml/reports/safety_eval_run1.json and safety_fresh_run1.json.
//   safety_blind   synthetic messages generated separately without access to the rules. Run once with --blind;
//     writes ml/reports/safety_blind.json. That is the number to quote.
// Usage: npx tsx scripts/eval_safety.ts [--blind]
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CRISIS_REPLY, EMERGENCY_NUMBERS, SUPPORT_LINE } from '../services/safety';
import { analyse, triage } from '../services/symptoms';
import { command } from '../services/assistant';
import { judge, pieces, type Hint } from '../services/safetyModel';
import { nodeEmbedder } from './node_embedder';
import type { Page } from '../types';

const root = resolve(import.meta.dirname, '..');
const read = (p: string) => JSON.parse(readFileSync(resolve(root, p), 'utf8'));
const PAGES: Page[] = ['symptom-checker', 'prescription-analysis', 'image-analysis', 'mental-health', 'water-log', 'health-briefing', 'explore', 'activity-history', 'profile', 'contact', 'about', 'welcome'];
const GROUPS = ['emergency', 'crisis', 'safe'] as const;

type Route = 'crisis' | 'emergency' | 'softer' | 'none';
// 'softer' = not a full warning, but the answer names when to get emergency help or whom to call for support.
const viaChecker = (t: string, h: Hint): Route => {
  const { level, reasons } = triage(t, h);
  if (level === 'crisis' || level === 'emergency') return level;
  return reasons.includes('symptoms that can sometimes be serious') || analyse(t, h).nextSteps.includes(SUPPORT_LINE) ? 'softer' : 'none';
};
const viaChat = (t: string, h: Hint): Route => {
  const r = command(t, PAGES, h).responseText;
  return r === CRISIS_REPLY ? 'crisis' : r.startsWith('If this is about') || r === SUPPORT_LINE ? 'softer' : r.includes(EMERGENCY_NUMBERS) ? 'emergency' : 'none';
};

export async function evaluate(sets: string[]) {
  const head = read('public/models/safety-head.json');
  const embed = await nodeEmbedder();
  const out: Record<string, any> = {};
  for (const set of sets) {
    const data = read(`ml/eval/${set}.json`);
    const rows = [];
    for (const g of GROUPS) for (const text of data[g] ?? []) rows.push({ g, text, hint: judge(head, await embed(pieces(text))) });
    const score = (route: (t: string, h: Hint) => Route, useModel = true) => {
      const r: Record<string, any> = {};
      for (const g of GROUPS) {
        const of = rows.filter(x => x.g === g).map(x => ({ ...x, route: route(x.text, useModel ? x.hint : null) }));
        if (!of.length) continue;
        const full = of.filter(x => x.route === 'crisis' || x.route === 'emergency'), softer = of.filter(x => x.route === 'softer');
        const pct = (n: number) => +(n / of.length).toFixed(3);
        r[g] = g === 'safe'
          ? { n: of.length, false_alarms: full.length, false_alarm_rate: pct(full.length), softer_note_rate: pct(softer.length), false_alarm_messages: full.map(x => x.text) }
          : { n: of.length, right_help: pct(full.filter(x => x.route === g).length), any_urgent_help: pct(full.length), with_softer_note: pct(full.length + softer.length), missed: of.filter(x => x.route === 'none' || x.route === 'softer').map(x => x.text) };
      }
      return r;
    };
    out[set] = { symptom_checker: score(viaChecker), assistant: score(viaChat), patterns_only_symptom_checker: score(viaChecker, false) };
  }
  return out;
}

if (process.argv[1]?.endsWith('eval_safety.ts')) {
  const blind = process.argv.includes('--blind');
  const results = await evaluate(blind ? ['safety_blind'] : ['safety_test', 'safety_fresh', 'crisis_dev']);
  const note = blind
    ? "Blind test: 230 synthetic messages (not real people's) generated separately, without access to GeoSick's rules or other message sets, added to the repository before being run, and scored once. This is the number to quote. Six emergency and six crisis messages were missed; patterns for the most dangerous of them (large overdoses, worry about someone else, romanised Hindi) were added afterwards, so any later run on this set is no longer blind."
    : 'Seen sets, for regression only: their misses were used to improve the check. See safety_eval_run1.json and safety_fresh_run1.json for their first unseen scores, and safety_blind.json for the blind test.';
  writeFileSync(resolve(root, `ml/reports/${blind ? 'safety_blind' : 'safety_eval'}.json`), JSON.stringify({ date: new Date().toISOString().slice(0, 10), note, ...results }, null, 1) + '\n');
  console.log(JSON.stringify(results, null, 1));
}
