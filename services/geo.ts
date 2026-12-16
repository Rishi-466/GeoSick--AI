// Places: names for coordinates, search for a typed place, and real nearby hospitals, clinics and pharmacies.
// Sources (keyless): Open-Meteo Geocoding (GeoNames, CC BY 4.0), OpenStreetMap Nominatim and Overpass (ODbL).
// Nothing here is ever made up: if a service cannot answer, the caller gets an error or an empty list.
import * as cache from './cacheService';
import { getJSON, nominatim, NetworkError, isOffline } from './net';
import type { Facility } from '../types';

export interface Place { name: string; country: string; countryCode: string }

export const formatCoords = (lat: number, lng: number) =>
  `${Math.abs(lat).toFixed(2)}°${lat >= 0 ? 'N' : 'S'}, ${Math.abs(lng).toFixed(2)}°${lng >= 0 ? 'E' : 'W'}`;

/** A readable name for a point, e.g. "Banjara Hills, Hyderabad, India". Falls back to the coordinates. */
export async function placeName(lat: number, lng: number): Promise<Place> {
  const key = `gs_name_${lat.toFixed(3)}_${lng.toFixed(3)}`;
  const hit = cache.get<Place>(key);
  if (hit) return hit;
  try {
    const r = await nominatim<{ address?: Record<string, string>; error?: string }>(
      `reverse?format=jsonv2&zoom=12&lat=${lat.toFixed(3)}&lon=${lng.toFixed(3)}`);
    let place: Place = { name: `Open water near ${formatCoords(lat, lng)}`, country: '', countryCode: '' };
    if (r.address) {
      const a = r.address;
      const local = a.suburb || a.neighbourhood || a.city_district || a.village || a.town;
      const city = a.city || a.town || a.county || a.state_district;
      const parts = [local, city !== local ? city : undefined, a.state && a.state !== city ? a.state : undefined, a.country].filter(Boolean);
      place = { name: parts.slice(0, 3).join(', ') || `Near ${formatCoords(lat, lng)}`, country: a.country ?? '', countryCode: (a.country_code ?? '').toUpperCase() };
    }
    cache.set(key, place, 60 * 24 * 30);
    return place;
  } catch (e) {
    if (isOffline()) throw e;
    return { name: `Near ${formatCoords(lat, lng)}`, country: '', countryCode: '' };
  }
}

/** "17.38, 78.48" typed as a search is read directly. */
export function parseCoords(q: string): { lat: number; lng: number } | null {
  const m = q.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[, ]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!m) return null;
  const lat = +m[1], lng = +m[2];
  return Math.abs(lat) <= 90 && Math.abs(lng) <= 180 ? { lat, lng } : null;
}

/** Finds a typed place: Open-Meteo first (place names), then Nominatim (addresses and landmarks). Throws if not found. */
export async function searchPlace(query: string): Promise<{ lat: number; lng: number; foundLocationName: string }> {
  const q = query.replace(/[\u0000-\u001f]/g, ' ').trim().slice(0, 120);
  if (!q) throw new Error('Please type a place to search for.');
  const coords = parseCoords(q);
  if (coords) return { ...coords, foundLocationName: formatCoords(coords.lat, coords.lng) };
  const key = `gs_search_${q.toLowerCase()}`;
  const hit = cache.get<{ lat: number; lng: number; foundLocationName: string }>(key);
  if (hit) return hit;
  // Open-Meteo matches single place names; a comma or a number usually means an address, which Nominatim handles.
  if (!/[,\d]/.test(q)) {
    const om = await getJSON<{ results?: { name: string; latitude: number; longitude: number; admin1?: string; country?: string }[] }>(
      `https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=${encodeURIComponent(q)}`);
    const p = om.results?.[0];
    if (p) {
      const out = { lat: p.latitude, lng: p.longitude, foundLocationName: [p.name, p.admin1 !== p.name ? p.admin1 : undefined, p.country].filter(Boolean).join(', ') };
      cache.set(key, out, 60 * 24 * 30);
      return out;
    }
  }
  const nm = await nominatim<{ lat: string; lon: string; display_name: string }[]>(`search?format=jsonv2&limit=1&q=${encodeURIComponent(q)}`);
  if (!nm[0]) throw new Error(`No place called "${q}" was found.`);
  const out = { lat: +nm[0].lat, lng: +nm[0].lon, foundLocationName: nm[0].display_name.split(', ').slice(0, 4).join(', ') };
  cache.set(key, out, 60 * 24 * 30);
  return out;
}

// ---------- Hospitals, clinics and pharmacies from OpenStreetMap ----------

export const OVERPASS_SERVERS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.private.coffee/api/interpreter', // overpass.kumi.systems is the same machine
];
export const FACILITIES_BUSY = "The free map servers that list nearby hospitals, clinics and pharmacies aren't answering right now. Please try again in a few minutes.";

type OverpassEl = { lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: Record<string, string> };

export function overpassQuery(lat: number, lng: number, radiusM: number) {
  const a = `(around:${radiusM},${lat.toFixed(3)},${lng.toFixed(3)})`;
  return `[out:json][timeout:9];(nwr["amenity"~"^(hospital|clinic|doctors|pharmacy)$"]${a};nwr["healthcare"~"^(hospital|clinic|pharmacy)$"]${a};);out center 60;`;
}

/** Overpass elements -> named facilities. Unnamed places are left out rather than given made-up names. */
export function toFacilities(elements: OverpassEl[]): Omit<Facility, 'distance'>[] {
  const out: Omit<Facility, 'distance'>[] = [];
  for (const e of elements) {
    const p = e.center ?? (e.lat != null && e.lon != null ? { lat: e.lat, lon: e.lon } : null);
    const t = e.tags ?? {};
    const name = t['name:en'] || t.name;
    if (!p || !name) continue;
    const kind = t.amenity || t.healthcare;
    const type: Facility['type'] = kind === 'hospital' ? 'Hospital' : kind === 'pharmacy' ? 'Pharmacy' : 'Clinic';
    const place = { name, type, lat: p.lat, lng: p.lon };
    // One hospital is often mapped twice, as a point and as a building outline.
    if (!out.some(o => o.name === name && o.type === type && haversineKm(o, place) < 0.5)) out.push(place);
  }
  return out;
}

const haversineKm = (a: { lat: number; lng: number }, b: { lat: number; lng: number }) => {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
};

type NominatimHit = { name?: string; lat: string; lon: string; category?: string; type?: string };

/** The same OpenStreetMap places through Nominatim's search, for when every Overpass server is down. Three searches, one a second. */
async function facilitiesFromSearch({ lat, lng }: { lat: number; lng: number }): Promise<OverpassEl[]> {
  const dLat = 5 / 111, dLng = dLat / Math.max(0.1, Math.cos(lat * Math.PI / 180));
  const box = [lng - dLng, lat + dLat, lng + dLng, lat - dLat].map(n => n.toFixed(3)).join(',');
  const found: OverpassEl[] = [];
  for (const kind of ['hospital', 'clinic', 'pharmacy']) {
    const hits = await nominatim<NominatimHit[]>(`search?format=jsonv2&accept-language=en&limit=40&bounded=1&viewbox=${box}&q=${kind}`);
    for (const h of hits) {
      if (h.type === kind && h.name) found.push({ lat: +h.lat, lon: +h.lon, tags: { amenity: kind, name: h.name } });
    }
  }
  return found;
}

/** Up to 15 named facilities within about 5 km (OpenStreetMap). Empty list = OpenStreetMap lists none. Throws when no server answers. */
export async function nearbyFacilities(coords: { lat: number; lng: number }): Promise<Omit<Facility, 'distance'>[]> {
  const key = `gs_fac_${coords.lat.toFixed(3)}_${coords.lng.toFixed(3)}`;
  const hit = cache.get<Omit<Facility, 'distance'>[]>(key);
  if (hit) return hit;
  const body = new URLSearchParams({ data: overpassQuery(coords.lat, coords.lng, 5000) });
  const overpass = (server: string) => async () => {
    const r = await getJSON<{ elements?: OverpassEl[]; remark?: string }>(server, { method: 'POST', body }, 10000, FACILITIES_BUSY, 1);
    if (r.remark && !r.elements?.length) throw new NetworkError(FACILITIES_BUSY);
    return r.elements ?? [];
  };
  for (const ask of [...OVERPASS_SERVERS.map(overpass), () => facilitiesFromSearch(coords)]) {
    try {
      const list = toFacilities(await ask())
        .sort((a, b) => haversineKm(coords, a) - haversineKm(coords, b))
        .slice(0, 15);
      cache.set(key, list, 60 * 24 * 7);
      return list;
    } catch {
      if (isOffline()) throw new NetworkError();
    }
  }
  throw new NetworkError(FACILITIES_BUSY);
}
