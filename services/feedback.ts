// Your answers to "Was this right?" after an Area Scan, kept only on this device (IndexedDB) and exportable as JSON.
// Each row holds the 768 photo features (never the photo), what GeoSick predicted and what you said it shows.
// ml/train.py --feedback <file> adds exported rows to the training split only, so test scores stay comparable.

export interface FeedbackRow { id?: number; at: number; predicted: string; label: string; confidence: number; features: number[]; version: string }

const DB = 'geosick', STORE = 'scanFeedback';

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB, 1);
    req.onupgradeneeded = () => req.result.createObjectStore(STORE, { keyPath: 'id', autoIncrement: true });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function run<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return open().then(db => new Promise<T>((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const req = fn(tx.objectStore(STORE));
    tx.oncomplete = () => { db.close(); resolve(req.result); };
    tx.onerror = () => { db.close(); reject(tx.error); };
  }));
}

export const addFeedback = (row: Omit<FeedbackRow, 'id' | 'at'>) => run('readwrite', s => s.add({ ...row, at: Date.now() })) as Promise<IDBValidKey>;
export const listFeedback = () => run<FeedbackRow[]>('readonly', s => s.getAll());
export const clearFeedback = () => run('readwrite', s => s.clear());

/** Saves all feedback rows as geosick-scan-feedback.json. */
export async function downloadFeedback() {
  const rows = await listFeedback();
  const url = URL.createObjectURL(new Blob([JSON.stringify(rows)], { type: 'application/json' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: 'geosick-scan-feedback.json' });
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return rows.length;
}
