import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildIndex, findMedicines, editDistance, toResult, PHARMACIST_NOTE } from '../services/prescription';

const index = buildIndex(JSON.parse(readFileSync(resolve(import.meta.dirname, '../public/data/medicines.json'), 'utf8')));

describe('prescription reader', () => {
  it('measures edit distance', () => {
    expect(editDistance('amoxicillin', 'amoxicilin')).toBe(1);
  });
  it('finds medicine names in read text, including small reading errors', () => {
    const names = findMedicines('Tab. Amoxicilin 500mg TDS x 5 days\nParacetamol 650 SOS', index).map(m => m.name.toLowerCase());
    expect(names.some(n => n.includes('amoxicillin'))).toBe(true);
    expect(names.some(n => n.includes('paracetamol') || n.includes('acetaminophen'))).toBe(true);
  });
  it('does not read ordinary words as medicines', () => {
    expect(findMedicines('Patient name and date, take after food twice daily', index)).toEqual([]);
  });
  it('never gives dosing advice and always points to the pharmacist', () => {
    const text = 'Amoxicillin 500mg three times a day';
    const r = toResult(text, 85, findMedicines(text, index));
    expect(r.precautions[0]).toBe(PHARMACIST_NOTE);
    for (const m of r.medicines) expect(m.dosage).toMatch(/^Line read from the photo/);
  });
});
