// Deletes everything GeoSick keeps in this browser: history, water log, issue log, feedback, language and the
// scan answers kept for retraining. There are no accounts: whoever uses this browser owns its data.
import { clearFeedback } from './feedback';

export async function deleteAllData(): Promise<void> {
  Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!)
    .filter(k => k.startsWith('geosick_'))
    .forEach(k => localStorage.removeItem(k));
  await clearFeedback();
}
