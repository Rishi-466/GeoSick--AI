// The Local Issue Log (from the March 2026 hackathon version): your own notes about local hazards, kept only in this
// browser. Nothing is sent to a city or any authority; print an issue to report it yourself.

export type Priority = 'High' | 'Medium' | 'Low';
export type Status = 'Open' | 'In progress' | 'Resolved';

export interface Issue {
  id: string;
  what: string;
  where: string;
  details: string;
  priority: Priority;
  status: Status;
  createdAt: number;
}

const KEY = 'geosick_issues';
const NEXT: Record<Status, Status> = { Open: 'In progress', 'In progress': 'Resolved', Resolved: 'Resolved' };

export function listIssues(): Issue[] {
  try {
    const rows = JSON.parse(localStorage.getItem(KEY) || '[]');
    return Array.isArray(rows) ? rows : [];
  } catch {
    return [];
  }
}

const save = (rows: Issue[]) => localStorage.setItem(KEY, JSON.stringify(rows));

/** Adds an issue (newest first). Text is trimmed; what and where are required. */
export function addIssue(input: Pick<Issue, 'what' | 'where' | 'details' | 'priority'>, now = Date.now()): Issue {
  const what = input.what.trim(), where = input.where.trim();
  if (!what || !where) throw new Error('Say what the issue is and where it is.');
  const issue: Issue = { id: now.toString(36).toUpperCase(), what, where, details: input.details.trim(), priority: input.priority, status: 'Open', createdAt: now };
  save([issue, ...listIssues()]);
  return issue;
}

/** Open → In progress → Resolved. */
export function advanceIssue(id: string): void {
  save(listIssues().map(i => (i.id === id ? { ...i, status: NEXT[i.status] } : i)));
}

export function deleteIssue(id: string): void {
  save(listIssues().filter(i => i.id !== id));
}
