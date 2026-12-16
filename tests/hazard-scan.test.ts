import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe as describeScan, pool, probabilities, LABELS } from '../services/hazardScan';

const head = { labels: [...LABELS], threshold: 0.5 };
const at = (i: number, p: number) => LABELS.map((_, j) => (j === i ? p : (1 - p) / (LABELS.length - 1)));

describe('area scan', () => {
  it('pools the CLS token with the mean of patch tokens', () => {
    expect(pool([1, 2, 3, 4, 5, 6], 3, 2)).toEqual([1, 2, 4, 5]);
  });
  it('says it is unsure below the threshold', () => {
    const r = describeScan(at(0, 0.4), head);
    expect(r.hazards).toEqual([]);
    expect(r.summary).toMatch(/couldn't tell clearly/);
  });
  it('describes a confident hazard with diseases and advice', () => {
    const r = describeScan(at(0, 0.9), head);
    expect(r.top).toBe('standing_water');
    expect(r.hazards.length).toBe(1);
    expect(r.diseases.length).toBeGreaterThan(0);
  });
  it('reports no hazard without inventing risks', () => {
    const r = describeScan(at(5, 0.9), head);
    expect(r.hazards).toEqual([]);
    expect(r.diseases).toEqual([]);
  });
  it('the shipped head matches the labels and gives probabilities', () => {
    const file = resolve(import.meta.dirname, '../public/models/hazard-head.json');
    if (!existsSync(file)) return;
    const h = JSON.parse(readFileSync(file, 'utf8'));
    expect(h.labels).toEqual([...LABELS]);
    const p = probabilities(h, new Array(h.dim).fill(0));
    expect(p.reduce((a: number, b: number) => a + b, 0)).toBeCloseTo(1, 5);
  });
});
