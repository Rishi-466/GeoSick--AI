import { describe, it, expect, beforeEach } from 'vitest';
import { deleteAccountData } from '../services/accountData';
import { addFeedback, listFeedback } from '../services/feedback';

const put = (k: string, v: unknown) => localStorage.setItem(k, JSON.stringify(v));
const get = (k: string) => JSON.parse(localStorage.getItem(k) ?? 'null');

describe('deleting an account', () => {
  beforeEach(() => {
    localStorage.clear();
    put('geosick_users', [{ phone: '1' }, { phone: '2' }]);
    for (const k of ['geosick_activity_history', 'geosick_global_activity_history', 'geosick_feedback']) put(k, [{ userPhone: '1' }, { userPhone: '2' }]);
    put('geosick_waterlog_today', [{ amount: 200 }]);
    localStorage.setItem('someone_elses_key', 'x');
  });
  it('removes only that person, and the shared water log', async () => {
    await deleteAccountData('1');
    expect(get('geosick_users')).toEqual([{ phone: '2' }]);
    for (const k of ['geosick_activity_history', 'geosick_global_activity_history', 'geosick_feedback']) expect(get(k)).toEqual([{ userPhone: '2' }]);
    expect(get('geosick_waterlog_today')).toBeNull();
  });
  it('clears everything GeoSick stored when the last account goes', async () => {
    await addFeedback({ predicted: 'a', label: 'b', confidence: 1, features: [1], version: 'v' });
    await deleteAccountData('1');
    await deleteAccountData('2');
    expect(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))).toEqual(['someone_elses_key']);
    expect(await listFeedback()).toEqual([]);
  });
});
