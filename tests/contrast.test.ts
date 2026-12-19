import { describe, it, expect } from 'vitest';
import { PALETTE } from '../tailwind.config.js';

// WCAG 2.x contrast of the text and fill pairs the screens use, in both modes (AA: 4.5 for text).
const S = [50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950];
const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(c => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };

type Mode = 'light' | 'dark';
const color = (mode: Mode, name: string) => {
  if (name === 'white') return PALETTE[mode].surface as string;
  const [scale, step] = name.split('-');
  return PALETTE[mode][scale][S.indexOf(Number(step))] as string;
};

// [text, background]
const PAIRS: [string, string][] = [
  ...['neutral-400', 'neutral-500', 'neutral-600', 'neutral-700', 'neutral-900'].flatMap(t => [[t, 'white'], [t, 'neutral-50'], [t, 'neutral-100']] as [string, string][]),
  ...['accent-500', 'accent-600', 'accent-700', 'accent-800'].flatMap(t => [[t, 'white'], [t, 'neutral-50'], [t, 'accent-50']] as [string, string][]),
  ['white', 'accent-500'], ['white', 'accent-600'], ['white', 'accent-700'], ['white', 'neutral-800'], ['white', 'neutral-900'],
  ['white', 'danger-500'], ['white', 'danger-600'], ['white', 'ok-500'], ['white', 'ok-600'],
  ...['danger-500', 'danger-600', 'danger-700', 'danger-800'].flatMap(t => [[t, 'white'], [t, 'danger-50']] as [string, string][]),
  ...['ok-600', 'ok-700', 'ok-800'].flatMap(t => [[t, 'white'], [t, 'ok-50']] as [string, string][]),
  ...['warn-700', 'warn-800', 'warn-900'].flatMap(t => [[t, 'white'], [t, 'warn-50']] as [string, string][]),
];

describe('Ledger olive palette meets WCAG AA', () => {
  for (const mode of ['light', 'dark'] as Mode[]) {
    it(`${mode}: every text pair is at least 4.5:1`, () => {
      const failing = PAIRS.map(([t, b]) => [`${t} on ${b}`, ratio(color(mode, t), color(mode, b))] as const).filter(([, r]) => r < 4.5);
      expect(failing.map(([n, r]) => `${n} ${r.toFixed(2)}`)).toEqual([]);
    });
  }
  it('uses the shared Ledger accent and error colours', () => {
    expect([PALETTE.light.accent[6], PALETTE.dark.accent[6]]).toEqual(['#6B6A12', '#CBC922']);
    expect([PALETTE.light.danger[6], PALETTE.dark.danger[6]]).toEqual(['#B42318', '#FF8A7A']);
  });
});
