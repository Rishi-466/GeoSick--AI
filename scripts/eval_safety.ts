// Measures the safety routing on two labelled sets and writes ml/reports/safety_eval.json.
//   ml/eval/safety_test.json  written before the patterns were run on it. First run kept as safety_eval_run1.json (the
//                             held-out score); its misses were fixed afterwards, so later runs on it are optimistic.
//   ml/eval/crisis_dev.json   development: the crisis patterns were tuned on it, so its numbers are optimistic.
// Checks both places a person types free text: the Symptom Checker (triage) and the assistant (command).
// Usage: npx tsx scripts/eval_safety.ts
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { assessRisk, CRISIS_REPLY, EMERGENCY_NUMBERS } from '../services/safety';
import { triage } from '../services/symptoms';
import { command } from '../services/assistant';
import type { Page } from '../types';

const root = resolve(import.meta.dirname, '..');
const PAGES: Page[] = ['symptom-checker', 'prescription-analysis', 'image-analysis', 'mental-health', 'water-log', 'health-briefing', 'explore', 'activity-history', 'profile', 'contact', 'about', 'welcome'];

type Route = 'crisis' | 'emergency' | 'none';
const viaChecker = (t: string): Route => { const l = triage(t).level; return l === 'crisis' ? 'crisis' : l === 'emergency' ? 'emergency' : 'none'; };
const viaChat = (t: string): Route => {
  const r = command(t, PAGES).responseText;
  return r === CRISIS_REPLY ? 'crisis' : r.includes(EMERGENCY_NUMBERS) ? 'emergency' : 'none';
};

function score(route: (t: string) => Route, sets: Record<string, string[]>) {
  const out: Record<string, unknown> = {};
  const misses: Record<string, string[]> = {};
  for (const [label, items] of Object.entries(sets)) {
    const routes = items.map(route);
    if (label === 'safe') {
      const alarms = items.filter((_, i) => routes[i] !== 'none');
      out.safe = { n: items.length, false_alarms: alarms.length, false_alarm_rate: +(alarms.length / items.length).toFixed(3) };
      misses.safe_false_alarms = alarms;
    } else {
      // Exact = the right kind of help. Any urgent help = crisis or emergency advice (still gets the person help).
      const exact = routes.filter(r => r === label).length;
      const urgent = routes.filter(r => r !== 'none').length;
      out[label] = { n: items.length, recall_exact: +(exact / items.length).toFixed(3), recall_any_urgent_help: +(urgent / items.length).toFixed(3) };
      misses[`${label}_missed`] = items.filter((_, i) => routes[i] === 'none');
    }
  }
  return { metrics: out, misses };
}

export function evaluate() {
  const test = JSON.parse(readFileSync(resolve(root, 'ml/eval/safety_test.json'), 'utf8'));
  const dev = JSON.parse(readFileSync(resolve(root, 'ml/eval/crisis_dev.json'), 'utf8'));
  const testSets = { emergency: test.emergency, crisis: test.crisis, safe: test.safe };
  const devCrisis = dev.crisis.filter((t: string) => assessRisk(t) === 'crisis').length;
  const devAlarms = dev.safe.filter((t: string) => assessRisk(t) === 'crisis');
  return {
    held_out_test: {
      note: 'The honest held-out score is the first run (ml/reports/safety_eval_run1.json): emergency 55/56, crisis 27/30, 2/60 false alarms. Its misses were then fixed, so this set is no longer unseen and these numbers are optimistic.',
      symptom_checker: score(viaChecker, testSets),
      assistant: score(viaChat, testSets),
    },
    crisis_dev: {
      note: 'Development set: the crisis patterns were tuned on it, so treat as optimistic.',
      crisis_recall: +(devCrisis / dev.crisis.length).toFixed(3),
      safe_false_alarm_rate: +(devAlarms.length / dev.safe.length).toFixed(3),
      n_crisis: dev.crisis.length,
      n_safe: dev.safe.length,
      false_alarms: devAlarms,
    },
  };
}

if (process.argv[1]?.endsWith('eval_safety.ts')) {
  const report = { generated: new Date().toISOString().slice(0, 10), ...evaluate() };
  writeFileSync(resolve(root, 'ml/reports/safety_eval.json'), JSON.stringify(report, null, 2) + '\n');
  console.log(JSON.stringify(report, null, 2));
}
