// Deletes everything GeoSick keeps in this browser: history, water log, issue log, feedback, language and the
// scan answers kept for retraining. There are no accounts: whoever uses this browser owns its data.
import { clearFeedback, listFeedback } from './feedback';

const ownKeys = () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).filter(k => k.startsWith('geosick_'));

export async function deleteAllData(): Promise<void> {
  ownKeys().forEach(k => localStorage.removeItem(k));
  await clearFeedback();
}

/** Everything deleteAllData would delete, as one object: each geosick_ key (parsed when it is JSON) and the scan answers. */
export async function exportAllData(): Promise<{ exportedAt: string; storage: Record<string, unknown>; scanFeedback: unknown[] }> {
  const storage: Record<string, unknown> = {};
  for (const k of ownKeys()) {
    const v = localStorage.getItem(k)!;
    try { storage[k] = JSON.parse(v); } catch { storage[k] = v; }
  }
  return { exportedAt: new Date().toISOString(), storage, scanFeedback: await listFeedback().catch(() => []) };
}

/** Saves exportAllData() as geosick-my-data.json. */
export async function downloadAllData() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(await exportAllData(), null, 1)], { type: 'application/json' }));
  Object.assign(document.createElement('a'), { href: url, download: 'geosick-my-data.json' }).click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
