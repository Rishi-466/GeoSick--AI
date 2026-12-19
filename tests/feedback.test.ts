import { describe, it, expect } from 'vitest';
import { addFeedback, listFeedback, clearFeedback } from '../services/feedback';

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
