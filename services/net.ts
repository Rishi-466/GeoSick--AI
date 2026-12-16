// One small request layer for the free public services GeoSick uses. None of them needs a key or an account.
//   Open-Meteo (weather, air quality, place search)  open-meteo.com, CC BY 4.0
//   OpenStreetMap Nominatim (place names, address search)  ODbL, at most 1 request per second
//   OpenStreetMap Overpass (hospitals, clinics, pharmacies)  ODbL
//   WHO Disease Outbreak News  who.int
// Every request has a time limit and is tried once more after a short pause if it times out or the server is busy.
// When a service cannot be reached the caller gets a NetworkError with a message that can be shown as it is.
// Browsers do not let a page set its own User-Agent; Nominatim and Overpass identify browser apps by the Referer,
// so requests send this site's origin only (never the page path).

export class NetworkError extends Error {
  constructor(message = "You seem to be offline. This part of GeoSick needs an internet connection. Please try again when you're back online.") {
    super(message);
    this.name = 'NetworkError';
  }
}

export const isOffline = () => typeof navigator !== 'undefined' && navigator.onLine === false;

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const ORIGIN_ONLY: RequestInit = { referrerPolicy: 'strict-origin-when-cross-origin' };

/** GET (or POST when `init.body` is set) a JSON answer, with a time limit and (unless `tries` is 1) one retry on timeouts, 429 and 5xx. */
export async function getJSON<T>(url: string, init: RequestInit = {}, timeoutMs = 10000, busyMessage?: string, tries = 2): Promise<T> {
  if (isOffline()) throw new NetworkError();
  let lastError: unknown;
  for (let attempt = 0; attempt < tries; attempt++) {
    if (attempt) await sleep(800 + Math.random() * 400);
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), timeoutMs);
    let res: Response;
    try {
      res = await fetch(url, { ...ORIGIN_ONLY, ...init, signal: ctrl.signal });
    } catch {
      clearTimeout(timer);
      lastError = new NetworkError(isOffline() ? undefined : busyMessage ?? 'The service did not answer in time. Please try again in a moment.');
      continue;
    }
    try {
      if (res.status === 429 || res.status >= 500) { lastError = new NetworkError(busyMessage ?? 'The service is busy right now. Please try again in a moment.'); continue; }
      if (!res.ok) throw new NetworkError(busyMessage ?? `The service answered with an error (${res.status}).`);
      try { return await res.json() as T; } catch { throw new NetworkError(busyMessage ?? 'The service sent an answer GeoSick could not read.'); }
    } finally {
      clearTimeout(timer);
    }
  }
  throw lastError;
}

// Nominatim usage policy: at most one request per second, so calls wait in one queue.
let lastNominatim = 0;
let queue: Promise<unknown> = Promise.resolve();
export function nominatim<T>(path: string): Promise<T> {
  const run = queue.then(async () => {
    const wait = lastNominatim + 1100 - Date.now();
    if (wait > 0) await sleep(wait);
    try {
      return await getJSON<T>(`https://nominatim.openstreetmap.org/${path}`, { headers: { 'Accept-Language': 'en' } }, 12000,
        'The OpenStreetMap place service is busy right now. Please try again in a moment.');
    } finally { lastNominatim = Date.now(); }
  });
  queue = run.catch(() => undefined);
  return run;
}
