// The numbers on /about must be the ones in the evaluation reports.
import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { AREA_SCAN, PRESCRIPTION, SAFETY, ASSISTANT, INTENT_HEAD } from '../data/about';

const report = (name: string) => JSON.parse(readFileSync(new URL(`../ml/reports/${name}`, import.meta.url), 'utf8'));
const total = (counts: Record<string, number>) => Object.values(counts).reduce((a, b) => a + b, 0);

describe('/about numbers match ml/reports', () => {
  it('Area Scan', () => {
    const h = report('hazard_eval.json');
    expect([AREA_SCAN.trainPhotos, AREA_SCAN.valPhotos, AREA_SCAN.testPhotos]).toEqual([total(h.counts.train), total(h.counts.val), total(h.counts.test)]);
    expect(AREA_SCAN).toMatchObject({
      accuracy: h.test.accuracy, macroF1: h.test.macro_f1, majorityClass: h.test.majority_class_accuracy,
      answered: h.test.answered, accuracyWhenAnswered: h.test.accuracy_when_answered, hazardsCalledNoHazard: h.test.hazard_photos_confidently_called_no_hazard,
    });
  });
  it('Prescription Reader, and that its test photos are synthetic', () => {
    const p = report('prescription_eval.json');
    expect(PRESCRIPTION).toMatchObject({ names: p.fresh_test.all.names, precision: p.fresh_test.all.precision, recall: p.fresh_test.all.recall, data: p.data });
    expect(p.data).toMatch(/^Synthetic/);
  });
  it('safety check blind test', () => {
    const s = report('safety_blind.json').safety_blind;
    expect(SAFETY).toEqual({
      emergencies: s.symptom_checker.emergency.n, emergencyHelp: s.symptom_checker.emergency.any_urgent_help,
      crises: s.symptom_checker.crisis.n, crisisHelp: s.symptom_checker.crisis.any_urgent_help,
      everyday: s.symptom_checker.safe.n, falseAlarms: s.symptom_checker.safe.false_alarms,
      patternsOnlyEmergency: s.patterns_only_symptom_checker.emergency.any_urgent_help, patternsOnlyCrisis: s.patterns_only_symptom_checker.crisis.any_urgent_help,
    });
  });
  it('assistant first run', () => {
    expect(ASSISTANT.firstRun).toBe(report('assistant_eval_run1.json').results[0].accuracy);
    const later = report('assistant_eval.json');
    expect(ASSISTANT.messages).toBe(later.n);
    expect(ASSISTANT.recheckNow).toBe(later.results[0].accuracy);
    expect(ASSISTANT.recheckBeforeFix).toBe(report('assistant_eval_2026-12-20_before_fix.json').results[0].accuracy);
    const unseen = report('assistant_eval_unseen_2026-12-20.json');
    expect([ASSISTANT.unseen, ASSISTANT.unseenMessages]).toEqual([unseen.results[0].accuracy, unseen.n]);
    const acc = (f: string) => [report(f).results[0].accuracy, report(f).n];
    expect([ASSISTANT.dev, ASSISTANT.devMessages]).toEqual(acc('assistant_eval_dev.json'));
    expect(ASSISTANT.testAfterDev).toBe(report('assistant_eval_test_after_dev.json').results[0].accuracy);
    expect([ASSISTANT.newUnseen, ASSISTANT.newUnseenMessages]).toEqual(acc('assistant_eval_unseen_2026-12-20b.json'));
    expect(ASSISTANT.smallLanguageModel).toBe(later.results.find((r: { name: string }) => r.name.startsWith('Qwen')).accuracy);
  });
  it('assistant intent head', () => {
    const cv = report('intent_head_cv.json');
    expect([INTENT_HEAD.trainMessages, INTENT_HEAD.cvAccuracy, INTENT_HEAD.majorityBaseline]).toEqual([cv.n, cv.cv_accuracy, cv.majority_baseline.accuracy]);
    const fresh = report('assistant_eval_unseen_2026-12-20c.json');
    expect([INTENT_HEAD.routerFresh, INTENT_HEAD.fresh, INTENT_HEAD.freshMessages]).toEqual([fresh.results[0].accuracy, fresh.results[1].accuracy, fresh.n]);
    const ind = report('assistant_eval_unseen_2026-12-21d.json');
    expect([INTENT_HEAD.routerIndependent, INTENT_HEAD.independent, INTENT_HEAD.independentMessages]).toEqual([ind.results[0].accuracy, ind.results[1].accuracy, ind.n]);
  });
});
