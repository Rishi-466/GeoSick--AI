import { describe, it, expect } from 'vitest';
import { reflect, QUESTION_BANK } from '../services/wellness';
import { SUPPORT_LINE } from '../services/safety';

const answersAt = (i: number) => Object.fromEntries(QUESTION_BANK.map(q => [q.text, q.options[Math.min(i, q.options.length - 1)]]));

describe('mind check', () => {
  it('returns the shape the results screen uses', () => {
    const r = reflect(answersAt(3));
    expect(typeof r.summary).toBe('string');
    expect(Array.isArray(r.copingStrategies)).toBe(true);
    expect(typeof r.recommendation).toBe('string');
  });
  it('adds a support line when many answers show strain', () => {
    expect(reflect(answersAt(0)).recommendation).toContain(SUPPORT_LINE);
  });
  it('gives positive feedback when answers are good', () => {
    expect(reflect(answersAt(3)).recommendation).not.toContain(SUPPORT_LINE);
  });
});
