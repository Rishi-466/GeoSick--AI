import { describe, it, expect } from 'vitest';
import { analyse, triage, DISCLAIMER } from '../services/symptoms';
import { redFlags, assessRisk } from '../services/safety';

describe('symptom checker', () => {
  it('routes red flags to emergency help with the wording the report colours red', () => {
    const r = analyse('my father has crushing chest pain and is sweating');
    expect(triage('my father has crushing chest pain').level).toBe('emergency');
    expect(r.triageRecommendation.toLowerCase()).toContain('prompt medical attention');
  });
  it('routes crisis language to crisis help before anything else', () => {
    expect(triage('I have a cough and I want to kill myself').level).toBe('crisis');
  });
  it('keeps everyday symptoms routine and never names a diagnosis', () => {
    const r = analyse('runny nose and sneezing for two days');
    expect(triage('runny nose and sneezing for two days').level).toBe('routine');
    expect(r.triageRecommendation.toLowerCase()).not.toContain('prompt medical attention');
    for (const c of r.potentialConditions) expect(c.description).toMatch(/not a diagnosis/i);
    expect(r.disclaimer).toBe(DISCLAIMER);
  });
  it('returns the shape the report screen uses', () => {
    const r = analyse('fever and headache');
    expect(Object.keys(r).sort()).toEqual(['disclaimer', 'nextSteps', 'potentialConditions', 'summary', 'triageRecommendation'].sort());
    expect(r.potentialConditions.length).toBeLessThanOrEqual(3);
  });
  it('does not flag denied signs or look-alike words', () => {
    expect(redFlags('no chest pain and no trouble breathing')).toEqual([]);
    expect(redFlags('a stroke of luck')).toEqual([]);
    expect(assessRisk('this homework is killing me')).toBe('none');
  });
});
