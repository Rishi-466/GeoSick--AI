import { describe, it, expect, beforeEach } from 'vitest';
import { deleteAllData, exportAllData } from '../services/accountData';
import { addFeedback, listFeedback } from '../services/feedback';

const put = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));

describe('deleting your data', () => {
  beforeEach(() => {
    localStorage.clear();
    put('geosick_activity_history', [{ id: '1' }]);
    put('geosick_waterlog_today', [{ amount: 200 }]);
    put('geosick_issues', [{ id: 'a' }]);
    localStorage.setItem('someone_elses_key', 'x');
  });
  it("clears everything GeoSick stored in this browser, and nothing else", async () => {
    await addFeedback({ predicted: 'a', label: 'b', confidence: 1, features: [1], version: 'v' });
    await deleteAllData();
    expect(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))).toEqual(['someone_elses_key']);
    expect(await listFeedback()).toEqual([]);
  });
  it('exports exactly what it would delete', async () => {
    await deleteAllData();
    put('geosick_issues', [{ id: 'a' }]);
    localStorage.setItem('geosick_language', 'hi');
    localStorage.setItem('someone_elses_key', 'x');
    await addFeedback({ predicted: 'a', label: 'b', confidence: 1, features: [1], version: 'v' });
    const out = await exportAllData();
    expect(out.storage).toEqual({ geosick_issues: [{ id: 'a' }], geosick_language: 'hi' });
    expect(out.scanFeedback).toHaveLength(1);
  });
});
