import { describe, it, expect } from 'vitest';
import { hashPassword, verifyPassword, isHashed } from '../services/passwords';
import { addFeedback, listFeedback, clearFeedback } from '../services/feedback';

describe('passwords', () => {
  it('stores a salted hash, never the password', async () => {
    const h = await hashPassword('correct horse');
    expect(isHashed(h)).toBe(true);
    expect(h).not.toContain('correct horse');
    expect(await verifyPassword('correct horse', h)).toBe(true);
    expect(await verifyPassword('wrong', h)).toBe(false);
    expect(h).not.toBe(await hashPassword('correct horse'));
  });
  it('still accepts old plain-text accounts so they can be upgraded', async () => {
    expect(await verifyPassword('old', 'old')).toBe(true);
    expect(await verifyPassword('x', undefined)).toBe(false);
  });
});

describe('scan feedback (on this device)', () => {
  it('saves, lists and clears answers', async () => {
    await clearFeedback();
    await addFeedback({ predicted: 'flooding', label: 'standing_water', confidence: 0.7, features: [0.1, 0.2], version: 'test' });
    const rows = await listFeedback();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ predicted: 'flooding', label: 'standing_water' });
    await clearFeedback();
    expect(await listFeedback()).toEqual([]);
  });
});
