// Every analysis the screens ask for, with the same names and result shapes the screens have always used.
// No account, key or paid service is involved:
//   on the device:  symptom checker, mind check, assistant, Area Scan (photo model), Prescription Reader (text reader)
//   free public data (needs internet): weather, air quality, place names, nearby facilities, WHO outbreak news
import { safetyHint, understand } from './safetyModel';
import type { AnalysisResult, LocationAnalysisResult, Facility, PrescriptionAnalysisResult, HealthForecast, MentalHealthResult, SymptomAnalysisResult, Page, BotCommandResponse, Alert, CityHealthSnapshot, DiseaseReport } from '../types';
import { placeName, searchPlace, nearbyFacilities } from './geo';
import { fetchConditions, findings, summarise, recommendations } from './environment';
import { globalAlerts, localAlerts, donUrl } from './alerts';
import { analyse, triage } from './symptoms';
import { reflect } from './wellness';
import { command } from './assistant';
import { majorCities } from '../data/cities';

const base64ToBlob = (b64: string, type = 'image/jpeg') => {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return new Blob([bytes], { type });
};

/** Location report for a point on the globe, from live weather and air-quality data. `imageUrl` is always null. */
export const analyzeLocationByCoordinates = async (lat: number, lng: number, _language: string, knownLocationName?: string): Promise<{ analysis: LocationAnalysisResult, imageUrl: string | null }> => {
  const [place, cond] = await Promise.all([placeName(lat, lng), fetchConditions(lat, lng)]);
  const name = knownLocationName || place.name;
  const f = findings(cond);
  const raised = f.filter(x => x.factor.level !== 'Low');
  return {
    analysis: { locationName: name, summary: summarise(name, f), hazards: raised.map(x => x.hazard), diseases: raised.map(x => x.disease) },
    imageUrl: null,
  };
};

/** Area Scan on the device. `language` is not used: results are in English. */
export const analyzeImage = async (base64ImageData: string, _language: string): Promise<AnalysisResult> => {
  const { scanPhoto } = await import('./hazardScan');
  const r = await scanPhoto(base64ToBlob(base64ImageData));
  lastScan = r;
  return { hazards: r.hazards, diseases: r.diseases, summary: r.summary };
};

/** The last Area Scan's prediction and photo features, for the optional "Was this right?" feedback. */
export let lastScan: { top: string; confidence: number; features: number[]; version: string } | null = null;

/** Named hospitals, clinics and pharmacies near a point, from OpenStreetMap. */
export const findFacilitiesByCoordinates = (coords: { lat: number; lng: number }): Promise<Omit<Facility, 'distance'>[]> => nearbyFacilities(coords);

export const analyzePrescription = async (base64ImageData: string, _language: string): Promise<PrescriptionAnalysisResult> => {
  const { readPrescription } = await import('./prescription');
  return readPrescription(base64ToBlob(base64ImageData));
};

/** The meaning check, but when the written patterns already call for urgent help it may only add a moment's wait. */
const waitFor = (text: string) => ['crisis', 'emergency'].includes(triage(text).level) ? 1500 : undefined;
const hintFor = (text: string) => safetyHint(text, waitFor(text));

/** The intent head picks the screen when the model is loaded; otherwise the written phrases do. Safety comes first either way. */
export const getBotCommand = async (prompt: string, _language: string, availablePages: Page[]): Promise<BotCommandResponse> => {
  const { hint, intent } = await understand(prompt, waitFor(prompt));
  return command(prompt, availablePages, hint, intent as Page | 'answer' | undefined);
};

export const geocodeLocation = (query: string): Promise<{ lat: number, lng: number, foundLocationName: string }> => searchPlace(query);

export const getHealthForecast = async (coords: { lat: number; lng: number }, _language: string): Promise<HealthForecast> => {
  const [place, cond] = await Promise.all([placeName(coords.lat, coords.lng), fetchConditions(coords.lat, coords.lng)]);
  const f = findings(cond);
  return { locationName: place.name, summary: summarise(place.name, f), riskFactors: f.map(x => x.factor), recommendations: recommendations(f) };
};

export const analyzeMentalHealth = async (answers: Record<string, string>, _language: string): Promise<MentalHealthResult> => reflect(answers);

export const analyzeSymptoms = async (symptoms: string, _language: string): Promise<SymptomAnalysisResult> => analyse(symptoms, await hintFor(symptoms));

export const getLiveHealthAlerts = (forceRefresh: boolean = false): Promise<Alert[]> => globalAlerts(forceRefresh);

export const getLocalHealthAlerts = (lat: number, lng: number, forceRefresh: boolean = false): Promise<Alert[]> => localAlerts(lat, lng, forceRefresh);

/** City snapshot: live conditions and what they mean, plus WHO reports naming the country. No case counts are invented. */
export const getCityHealthSnapshot = async (cityName: string, country: string, _language: string): Promise<CityHealthSnapshot> => {
  const city = majorCities.find(c => c.name === cityName) ?? await searchPlace(`${cityName}, ${country}`);
  const [cond, who] = await Promise.all([fetchConditions(city.lat, city.lng), globalAlerts().catch(() => [] as Alert[])]);
  const f = findings(cond).filter(x => x.factor.level !== 'Low');
  const diseases: DiseaseReport[] = f.map(x => ({
    name: x.disease.name,
    summary: `${x.factor.name}: ${x.factor.description} ${x.disease.cause}`,
    reportedCases: 'Not available: GeoSick has no live case counts for cities. This is based on current conditions.',
    affectedDemographics: x.atRisk,
    trend: 'Unknown',
  }));
  const countryReports = who.filter(a => a.title.toLowerCase().includes(country.toLowerCase()));
  for (const a of countryReports.slice(0, 3)) {
    diseases.push({ name: a.title, summary: a.detailedInfo, reportedCases: 'See the WHO report linked below for case numbers.', affectedDemographics: 'See the WHO report.', trend: 'Unknown' });
  }
  const time = cond.time ? new Date(cond.time).toLocaleString([], { dateStyle: 'medium', timeStyle: 'short' }) : 'just now';
  return {
    cityName, country,
    lastUpdated: `Live conditions as of ${time} (local time in ${cityName})`,
    overallSummary: summarise(cityName, findings(cond)) + (countryReports.length ? ` WHO has recently reported on ${country}; see below.` : ''),
    diseases,
    dataDisclaimer: 'These are health risks that come with the current weather and air quality, not counts of people who are ill. GeoSick has no live disease case data for cities. For outbreaks, follow your local health authority and WHO.',
    sources: [
      { uri: 'https://open-meteo.com/', title: 'Open-Meteo: weather and air quality (Copernicus CAMS), CC BY 4.0' },
      ...countryReports.slice(0, 3).flatMap(a => a.sources),
      { uri: donUrl('').replace(/item\/$/, ''), title: 'WHO Disease Outbreak News' },
    ],
  };
};
