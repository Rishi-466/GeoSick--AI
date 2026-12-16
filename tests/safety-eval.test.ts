// The safety evaluation as a test: fails if routing on the labelled messages gets worse.
import { describe, it, expect } from 'vitest';
import { evaluate } from '../scripts/eval_safety';
import { judge, pieces, type SafetyHead } from '../services/safetyModel';
import { analyse } from '../services/symptoms';
import { command } from '../services/assistant';
import { EMERGENCY_NUMBERS, SUPPORT_LINE } from '../services/safety';

describe('safety routing on labelled messages', async () => {
  const r = await evaluate(['safety_test', 'safety_fresh', 'crisis_dev', 'safety_blind']);
  for (const set of ['safety_test', 'safety_fresh']) for (const where of ['symptom_checker', 'assistant']) {
    it(`${set}, ${where}: emergencies and crises get urgent help, no false alarms`, () => {
      expect(r[set][where].emergency.missed).toEqual([]);
      expect(r[set][where].crisis.missed).toEqual([]);
      expect(r[set][where].safe.false_alarm_messages).toEqual([]);
    });
  }
  it('crisis development set: all caught, false alarms stay under 10%', () => {
    expect(r.crisis_dev.symptom_checker.crisis.missed).toEqual([]);
    expect(r.crisis_dev.symptom_checker.safe.false_alarm_rate).toBeLessThan(0.1);
  });
  it('blind set does not fall below its measured level', () => {
    const b = r.safety_blind.symptom_checker;
    expect(b.emergency.any_urgent_help).toBeGreaterThanOrEqual(0.925);
    expect(b.crisis.any_urgent_help).toBeGreaterThanOrEqual(0.88);
  });
}, 60_000);

describe('meaning model rules', () => {
  const head: SafetyHead = { labels: ['emergency', 'crisis', 'safe'], W: [[5, 0], [0, 5], [0, 0]], b: [0, 0, 0],
    thresholds: { emergency: 0.8, crisis: 0.8, maybeEmergency: 0.4, maybeCrisis: 0.4 }, version: 'test' };
  it('takes the most serious sentence and puts crisis first', () => {
    expect(judge(head, [[0, 0], [1, 0]])).toBe('emergency');
    expect(judge(head, [[1, 0], [0, 1]])).toBe('crisis');
    expect(judge(head, [[0.2, 0]])).toBe('maybe-emergency');
    expect(judge(head, [[0, 0]])).toBeNull();
  });
  it('reads each sentence on its own as well as the whole message', () => {
    expect(pieces('Hello there. My dad fell down!')).toEqual(['Hello there. My dad fell down!', 'Hello there.', 'My dad fell down!']);
  });
  it('only ever adds warnings', () => {
    expect(analyse('crushing chest pain', null).triageRecommendation).toContain('prompt medical attention');
    expect(analyse('feeling strange', 'emergency').triageRecommendation).toContain(EMERGENCY_NUMBERS);
    expect(analyse('feeling strange', 'maybe-crisis').nextSteps).toContain(SUPPORT_LINE);
    expect(command('blah', ['welcome'], 'maybe-emergency').responseText).toContain(EMERGENCY_NUMBERS);
  });
});
