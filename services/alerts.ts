// Health alerts from real sources only.
//   Global: the latest WHO Disease Outbreak News reports (who.int public API, no key). If WHO can't be reached, a
//           saved copy (data/whoOutbreakNews.ts) is shown and every item says it is a saved copy and gives its date.
//   Local:  WHO reports that name your country, plus air-quality and heat alerts built from live Open-Meteo readings
//           for your location (only when they reach a published "unhealthy" or "danger" level).
// Nothing is made up: no outbreak, place or number is invented.
import * as cache from './cacheService';
import { getJSON } from './net';
import { WHO_DON_SAVED, SAVED_ON, type SavedReport } from '../data/whoOutbreakNews';
import { fetchConditions, aqiCategory, heatLevel, type Conditions } from './environment';
import { placeName } from './geo';
import type { Alert, AlertCategory } from '../types';

const DON_API = 'https://www.who.int/api/news/diseaseoutbreaknews?$orderby=PublicationDateAndTime%20desc&$top=20&$select=Title,OverrideTitle,UseOverrideTitle,UrlName,PublicationDateAndTime,Summary';
export const donUrl = (id: string) => `https://www.who.int/emergencies/disease-outbreak-news/item/${id}`;

const stripHtml = (s: string) => s.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();
const firstSentences = (s: string, n = 2) => (s.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [s]).slice(0, n).join('').trim();
const niceDate = (iso: string) => new Date(iso + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** "Influenza A(H5N1) - United States of America" -> place "United States of America". */
export function placeFromTitle(title: string): string {
  const parts = title.split(/\s[-–—]\s|-\s(?=[A-Z])/);
  const place = parts.length > 1 ? parts[parts.length - 1].trim() : "";
  return place && !/^\d+$/.test(place) ? place : "Global";
}

function categorise(title: string): AlertCategory {
  return /air|smoke|pollution/i.test(title) ? 'air' : /heat/i.test(title) ? 'heat' : /flood|chemical|radiation/i.test(title) ? 'environmental' :
    /health intelligence|activities/i.test(title) ? 'other' : 'disease';
}

export function reportToAlert(r: SavedReport, fetchedAt: number, saved: boolean): Alert {
  const place = placeFromTitle(r.title);
  return {
    id: r.id, fetchedAt, title: r.title, location: place, country: place === 'Global' ? 'Worldwide' : place,
    category: categorise(r.title),
    detailedInfo: r.summary || 'Open the full report on the WHO website.',
    threatAnalysis: saved
      ? `Saved copy: GeoSick couldn't reach WHO just now, so this is from the list saved on ${niceDate(SAVED_ON)} and newer reports may exist. Published by WHO on ${niceDate(r.published)}. Open the full report for WHO's own risk assessment and advice.`
      : `Published by WHO on ${niceDate(r.published)}. Open the full report for WHO's own risk assessment and advice.`,
    sources: [{ uri: donUrl(r.id), title: `WHO Disease Outbreak News: ${r.title}` }],
    source: 'global',
  };
}

interface DonRow { Title: string; OverrideTitle?: string; UseOverrideTitle?: boolean; UrlName: string; PublicationDateAndTime: string; Summary?: string }

export function parseDon(rows: DonRow[]): SavedReport[] {
  return rows.filter(r => r.UrlName && r.PublicationDateAndTime).map(r => ({
    id: r.UrlName, title: stripHtml((r.UseOverrideTitle && r.OverrideTitle) || r.Title),
    published: r.PublicationDateAndTime.slice(0, 10), summary: firstSentences(stripHtml(r.Summary ?? '')) || 'Open the full report on the WHO website.',
  }));
}

async function latestReports(forceRefresh: boolean): Promise<{ reports: SavedReport[]; saved: boolean }> {
  const key = 'gs_who_don';
  if (!forceRefresh) {
    const hit = cache.get<SavedReport[]>(key);
    if (hit) return { reports: hit, saved: false };
  }
  try {
    const r = await getJSON<{ value: DonRow[] }>(DON_API, {}, 12000, 'WHO\'s news service is busy right now.');
    const reports = parseDon(r.value ?? []);
    if (reports.length) cache.set(key, reports, 30);
    return { reports, saved: false };
  } catch {
    return { reports: WHO_DON_SAVED, saved: true };
  }
}

/** The 8 most recent WHO Disease Outbreak News reports. */
export async function globalAlerts(forceRefresh = false): Promise<Alert[]> {
  const { reports, saved } = await latestReports(forceRefresh);
  const now = Date.now();
  return reports.slice(0, 8).map(r => reportToAlert(r, now, saved));
}

/** Alerts built from live readings, only at published unhealthy/danger levels. */
export function conditionAlerts(c: Conditions, lat: number, lng: number, place: string, country: string): Alert[] {
  const out: Alert[] = [];
  const now = Date.now();
  const src = { uri: 'https://open-meteo.com/', title: 'Open-Meteo weather and air quality (Copernicus CAMS)' };
  if (c.usAqi != null && c.usAqi > 100) {
    out.push({ id: `air-${lat.toFixed(2)}-${lng.toFixed(2)}`, fetchedAt: now, title: `Air quality: ${aqiCategory(c.usAqi)} (US AQI ${Math.round(c.usAqi)})`,
      location: place, country, category: 'air', lat, lng,
      detailedInfo: `The current US AQI near you is ${Math.round(c.usAqi)}${c.pm25 != null ? `, with fine particles (PM2.5) at about ${Math.round(c.pm25)} µg/m³` : ''}. This is modelled data for your area, not a reading from a single street sensor.`,
      threatAnalysis: 'At this level, children, older adults and people with asthma, heart or lung conditions should keep hard outdoor exercise short. Everyone may notice effects as levels rise.',
      sources: [src], source: 'local' });
  }
  if (c.feelsMax != null && ['High', 'Very High'].includes(heatLevel(c.feelsMax))) {
    out.push({ id: `heat-${lat.toFixed(2)}-${lng.toFixed(2)}`, fetchedAt: now, title: `Heat: feels like up to ${Math.round(c.feelsMax)}°C today`,
      location: place, country, category: 'heat', lat, lng,
      detailedInfo: `Today's highest "feels like" temperature near you is ${Math.round(c.feelsMax)}°C (weather forecast).`,
      threatAnalysis: 'Heat exhaustion and heatstroke become likely with physical effort. Drink water often, rest in the shade, and check on older neighbours and young children. Confusion or fainting in the heat is an emergency.',
      sources: [src], source: 'local' });
  }
  return out;
}

/** WHO reports naming your country, plus live air and heat alerts for your location. */
export async function localAlerts(lat: number, lng: number, forceRefresh = false): Promise<Alert[]> {
  const [place, cond, { reports, saved }] = await Promise.all([placeName(lat, lng), fetchConditions(lat, lng), latestReports(forceRefresh)]);
  const now = Date.now();
  const country = place.country;
  const who = country
    ? reports.filter(r => r.title.toLowerCase().includes(country.toLowerCase())).slice(0, 3).map(r => ({ ...reportToAlert(r, now, saved), source: 'local' as const }))
    : [];
  return [...conditionAlerts(cond, lat, lng, place.name, country), ...who];
}
