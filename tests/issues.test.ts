import { describe, it, expect, beforeEach } from 'vitest';
import { addIssue, advanceIssue, deleteIssue, listIssues } from '../services/issues';

describe('Local Issue Log (this browser only)', () => {
  beforeEach(() => localStorage.clear());

  it('adds issues newest first, trimmed and open', () => {
    addIssue({ what: ' Open drain ', where: 'Ward 4', details: '', priority: 'Medium' }, 1000);
    addIssue({ what: 'Standing water', where: ' Park gate ', details: ' Mosquitoes ', priority: 'High' }, 2000);
    expect(listIssues().map(i => [i.what, i.where, i.details, i.status])).toEqual([
      ['Standing water', 'Park gate', 'Mosquitoes', 'Open'],
      ['Open drain', 'Ward 4', '', 'Open'],
    ]);
  });
  it('needs what and where', () => {
    expect(() => addIssue({ what: ' ', where: 'x', details: '', priority: 'Low' })).toThrow();
    expect(() => addIssue({ what: 'x', where: '', details: '', priority: 'Low' })).toThrow();
    expect(listIssues()).toEqual([]);
  });
  it('moves Open → In progress → Resolved, then stays resolved', () => {
    const { id } = addIssue({ what: 'a', where: 'b', details: '', priority: 'Low' });
    const status = () => listIssues()[0].status;
    advanceIssue(id); expect(status()).toBe('In progress');
    advanceIssue(id); expect(status()).toBe('Resolved');
    advanceIssue(id); expect(status()).toBe('Resolved');
  });
  it('deletes one issue', () => {
    const a = addIssue({ what: 'a', where: 'b', details: '', priority: 'Low' }, 1);
    addIssue({ what: 'c', where: 'd', details: '', priority: 'Low' }, 2);
    deleteIssue(a.id);
    expect(listIssues().map(i => i.what)).toEqual(['c']);
  });
  it('survives a damaged store', () => {
    localStorage.setItem('geosick_issues', '{not json');
    expect(listIssues()).toEqual([]);
  });
});
