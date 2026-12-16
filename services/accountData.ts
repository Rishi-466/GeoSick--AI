// Deletes what GeoSick keeps in this browser for one account. Deleting the last account clears everything GeoSick stored.
import { clearFeedback } from './feedback';

const LISTS: Record<string, 'phone' | 'userPhone'> = {
  geosick_users: 'phone', geosick_activity_history: 'userPhone', geosick_global_activity_history: 'userPhone', geosick_feedback: 'userPhone',
};
// The water log is kept once per browser, not per account, so it goes with whoever deletes their data.
const ALWAYS = ['geosick_session_phone', 'geosick_waterlog_today', 'geosick_waterlog_settings', 'geosick_last_notification_timestamp'];

export async function deleteAccountData(phone: string): Promise<void> {
  const read = (k: string): any[] => { try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch { return []; } };
  for (const [key, field] of Object.entries(LISTS)) localStorage.setItem(key, JSON.stringify(read(key).filter(x => x?.[field] !== phone)));
  ALWAYS.forEach(k => localStorage.removeItem(k));
  if (read('geosick_users').length) return;
  Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!).filter(k => k.startsWith('geosick_')).forEach(k => localStorage.removeItem(k));
  await clearFeedback();
}
