// Live conditions for a place and what they mean for health, from measured or modelled data only.
//   Air quality and pollen: Open-Meteo Air Quality API (Copernicus CAMS), CC BY 4.0. Pollen exists for Europe only.
//   Weather, UV and rain:   Open-Meteo Forecast API, CC BY 4.0.
// The levels use published scales: US EPA AQI categories, the WHO UV index scale, the US National Weather Service
// heat index bands (converted to °C) and the US National Allergy Bureau pollen scale. The mosquito line is an
// estimate from temperature, rain and humidity only and always says so. Nothing is invented: if a value is missing it is left out.
import * as cache from './cacheService';
import { getJSON } from './net';
import type { RiskFactor, Hazard, Disease } from '../types';

export interface Conditions {
  time: string;                 // local time of the reading, e.g. "2026-12-15T23:00"
  usAqi: number | null;
  pm25: number | null;
  pm10: number | null;
  ozone: number | null;
  uvMax: number | null;         // today's maximum UV index
  tempNow: number | null;
  feelsMax: number | null;      // today's highest "feels like" temperature, °C
  feelsMin: number | null;
  humidity: number | null;
  rain7d: number | null;        // rain over the last 7 days, mm
  meanTemp7d: number | null;
  pollen: { tree: number | null; grass: number | null; weed: number | null };
}

type Level = RiskFactor['level'];
const LEVELS: Level[] = ['Low', 'Moderate', 'High', 'Very High'];
const max = (xs: (number | null | undefined)[]) => { const v = xs.filter((x): x is number => typeof x === 'number'); return v.length ? Math.max(...v) : null; };
const round = (x: number | null, d = 0) => (x == null ? null : Math.round(x * 10 ** d) / 10 ** d);

const AIR = 'https://air-quality-api.open-meteo.com/v1/air-quality';
const WX = 'https://api.open-meteo.com/v1/forecast';

/** Fetches current air quality and weather for a point (coordinates rounded to about 1 km). Cached 15 minutes. */
export async function fetchConditions(lat: number, lng: number): Promise<Conditions> {
  const la = lat.toFixed(2), lo = lng.toFixed(2);
  const key = `gs_cond_${la}_${lo}`;
  const hit = cache.get<Conditions>(key);
  if (hit) return hit;
  const pollenVars = 'alder_pollen,birch_pollen,olive_pollen,grass_pollen,mugwort_pollen,ragweed_pollen';
  const [air, wx] = await Promise.all([
    getJSON<any>(`${AIR}?latitude=${la}&longitude=${lo}&current=us_aqi,pm2_5,pm10,ozone,${pollenVars}&timezone=auto`, {}, 10000,
      'The air quality service is busy right now. Please try again in a moment.'),
    getJSON<any>(`${WX}?latitude=${la}&longitude=${lo}&current=temperature_2m,relative_humidity_2m&daily=apparent_temperature_max,apparent_temperature_min,uv_index_max,precipitation_sum,temperature_2m_mean&past_days=7&forecast_days=1&timezone=auto`, {}, 10000,
      'The weather service is busy right now. Please try again in a moment.'),
  ]);
  const c = air.current ?? {}, w = wx.current ?? {}, d = wx.daily ?? {};
  const today = (arr?: (number | null)[]) => (arr && arr.length ? arr[arr.length - 1] : null);
  const past = (arr?: (number | null)[]) => (arr ?? []).slice(0, -1).filter((x): x is number => typeof x === 'number');
  const rain = past(d.precipitation_sum), temps = past(d.temperature_2m_mean);
  const out: Conditions = {
    time: w.time ?? c.time ?? '',
    usAqi: c.us_aqi ?? null, pm25: c.pm2_5 ?? null, pm10: c.pm10 ?? null, ozone: c.ozone ?? null,
    uvMax: today(d.uv_index_max), tempNow: w.temperature_2m ?? null,
    feelsMax: today(d.apparent_temperature_max), feelsMin: today(d.apparent_temperature_min),
    humidity: w.relative_humidity_2m ?? null,
    rain7d: rain.length ? round(rain.reduce((a, b) => a + b, 0), 1) : null,
    meanTemp7d: temps.length ? round(temps.reduce((a, b) => a + b, 0) / temps.length, 1) : null,
    pollen: { tree: max([c.alder_pollen, c.birch_pollen, c.olive_pollen]), grass: c.grass_pollen ?? null, weed: max([c.mugwort_pollen, c.ragweed_pollen]) },
  };
  cache.set(key, out, 15);
  return out;
}

// ---------- Published scales ----------

export const aqiLevel = (aqi: number): Level => (aqi <= 50 ? 'Low' : aqi <= 100 ? 'Moderate' : aqi <= 150 ? 'High' : 'Very High');
export const aqiCategory = (aqi: number) =>
  aqi <= 50 ? 'Good' : aqi <= 100 ? 'Moderate' : aqi <= 150 ? 'Unhealthy for sensitive groups' : aqi <= 200 ? 'Unhealthy' : aqi <= 300 ? 'Very unhealthy' : 'Hazardous';
/** WHO UV index: 0-2 low, 3-5 moderate, 6-7 high, 8+ very high or extreme. */
export const uvLevel = (uv: number): Level => (uv < 3 ? 'Low' : uv < 6 ? 'Moderate' : uv < 8 ? 'High' : 'Very High');
/** US NWS heat index bands in °C: under 27 fine, 27-32 caution, 32-39 extreme caution, 39+ danger. */
export const heatLevel = (feels: number): Level => (feels < 27 ? 'Low' : feels < 32 ? 'Moderate' : feels < 39 ? 'High' : 'Very High');
/** Cold: feels-like at or below 0 °C; frostbite can start within 30 minutes around -28 °C (Environment Canada). */
export const coldLevel = (feels: number): Level => (feels > 0 ? 'Low' : feels > -15 ? 'Moderate' : feels > -28 ? 'High' : 'Very High');
/** US National Allergy Bureau scale, grains per m³. */
export function pollenLevel(p: Conditions['pollen']): { level: Level; kind: string } | null {
  const bands: [keyof Conditions['pollen'], string, number[]][] = [
    ['tree', 'tree', [15, 90, 1500]], ['grass', 'grass', [5, 20, 200]], ['weed', 'weed', [10, 50, 500]]];
  let best: { level: Level; kind: string } | null = null;
  for (const [k, kind, [m, h, vh]] of bands) {
    const v = p[k];
    if (v == null) continue;
    const level: Level = v >= vh ? 'Very High' : v >= h ? 'High' : v >= m ? 'Moderate' : 'Low';
    if (!best || LEVELS.indexOf(level) > LEVELS.indexOf(best.level)) best = { level, kind };
  }
  return best;
}
/** Estimate only: mosquitoes breed fastest in warm (about 20-35 °C), wet weather. */
export const mosquitoFavourable = (c: Conditions) =>
  c.meanTemp7d != null && c.meanTemp7d >= 20 && c.meanTemp7d <= 35 && ((c.rain7d ?? 0) >= 10 || (c.humidity ?? 0) >= 70);

// ---------- From conditions to the screens ----------

export interface Finding {
  key: 'air' | 'uv' | 'heat' | 'cold' | 'pollen' | 'mosquito' | 'rain';
  factor: RiskFactor;
  hazard: Hazard;
  disease: Disease;
  advice: string[];
  atRisk: string;
}

export function findings(c: Conditions): Finding[] {
  const out: Finding[] = [];
  if (c.usAqi != null) {
    const level = aqiLevel(c.usAqi), cat = aqiCategory(c.usAqi);
    const pm = c.pm25 != null ? ` Fine particles (PM2.5) are about ${round(c.pm25)} µg/m³; the WHO's 24-hour guideline is 15.` : '';
    out.push({ key: 'air', factor: { name: `Air Quality (US AQI ${Math.round(c.usAqi)})`, level, description: `${cat}.${pm}` },
      hazard: { hazard: 'Air pollution', description: `US AQI ${Math.round(c.usAqi)}: ${cat.toLowerCase()}.${pm}` },
      disease: { name: 'Asthma flare-ups and breathing problems', cause: 'Fine particles and ozone irritate the airways and can make asthma, COPD and heart conditions worse.',
        precautions: ['Keep strenuous outdoor exercise short when the AQI is above 100.', 'Keep reliever inhalers and usual medicines with you if you have asthma or COPD.', 'A well-fitting N95/FFP2 mask reduces the particles you breathe in on high-pollution days.'] },
      advice: level === 'Low' ? ['Air quality is good today: a good day for outdoor activity.'] :
        level === 'Moderate' ? ['Air quality is acceptable; people who are unusually sensitive to pollution may want to take it easier outdoors.'] :
        ['Limit long or hard outdoor exercise today, especially for children, older adults and people with asthma, heart or lung conditions.', 'Close windows during the most polluted hours and consider a well-fitting N95/FFP2 mask outdoors.'],
      atRisk: 'Children, older adults, pregnant people and anyone with asthma, COPD or heart disease.' });
  }
  if (c.uvMax != null) {
    const level = uvLevel(c.uvMax);
    out.push({ key: 'uv', factor: { name: `UV Index (max ${round(c.uvMax, 1)})`, level, description: level === 'Low' ? 'Little sun protection needed.' : `Sunburn is possible ${level === 'Moderate' ? 'with long exposure' : 'quickly'} around midday.` },
      hazard: { hazard: 'Strong sunlight', description: `Today's UV index reaches ${round(c.uvMax, 1)} (WHO scale: ${level.toLowerCase()}).` },
      disease: { name: 'Sunburn and eye damage', cause: 'Ultraviolet light burns skin and eyes; repeated burns raise the risk of skin cancer.',
        precautions: ['Seek shade around midday.', 'Wear a hat, sunglasses and clothing that covers the skin.', 'Use broad-spectrum sunscreen (SPF 30+) and reapply every 2 hours.'] },
      advice: level === 'Low' ? [] : ['Use shade, a hat, sunglasses and SPF 30+ sunscreen between late morning and mid-afternoon.'],
      atRisk: 'Children, outdoor workers and people with fair skin.' });
  }
  if (c.feelsMax != null && c.feelsMax >= 27) {
    const level = heatLevel(c.feelsMax);
    out.push({ key: 'heat', factor: { name: `Heat Stress (feels like ${Math.round(c.feelsMax)}°C)`, level, description: 'Heat can cause exhaustion or heatstroke, especially with physical effort.' },
      hazard: { hazard: 'Heat', description: `It will feel like up to ${Math.round(c.feelsMax)}°C today.` },
      disease: { name: 'Heat exhaustion and heatstroke', cause: 'The body struggles to cool down in hot, humid weather, especially during physical work or exercise.',
        precautions: ['Drink water regularly, before you feel thirsty.', 'Avoid hard physical activity in the hottest part of the day.', 'Check on older neighbours, young children and anyone living alone.', 'Heatstroke (confusion, fainting, hot dry skin) is an emergency: call your local emergency number.'] },
      advice: ['Drink water regularly and rest in the shade or indoors during the hottest hours.'],
      atRisk: 'Older adults, babies and young children, outdoor workers and people with long-term health conditions.' });
  }
  if (c.feelsMin != null && c.feelsMin <= 0) {
    const level = coldLevel(c.feelsMin);
    out.push({ key: 'cold', factor: { name: `Cold Stress (feels like ${Math.round(c.feelsMin)}°C)`, level, description: 'Cold can lead to hypothermia and frostbite and strains the heart.' },
      hazard: { hazard: 'Cold', description: `It will feel as cold as ${Math.round(c.feelsMin)}°C today.` },
      disease: { name: 'Hypothermia and frostbite', cause: 'Cold, wind and wet clothing make the body lose heat faster than it can make it.',
        precautions: ['Dress in layers and cover hands, ears and face.', 'Keep at least one room warm.', 'Check on older neighbours and people living alone.'] },
      advice: ['Dress in warm layers and limit time outside in the coldest hours.'],
      atRisk: 'Older adults, babies, people sleeping rough and people with heart or lung conditions.' });
  }
  const pollen = pollenLevel(c.pollen);
  if (pollen && pollen.level !== 'Low') {
    out.push({ key: 'pollen', factor: { name: `Pollen (${pollen.kind})`, level: pollen.level, description: `The ${pollen.kind} pollen count is ${pollen.level.toLowerCase()}.` },
      hazard: { hazard: 'Pollen', description: `${pollen.kind[0].toUpperCase() + pollen.kind.slice(1)} pollen is ${pollen.level.toLowerCase()} today.` },
      disease: { name: 'Hay fever and allergy flare-ups', cause: 'Airborne pollen triggers sneezing, itchy eyes and can set off asthma in people who are allergic.',
        precautions: ['Keep windows closed on high-pollen days.', 'Shower and change clothes after time outdoors.', 'Take your usual allergy medicines as advised by your pharmacist or doctor.'] },
      advice: ['If you have hay fever, keep windows closed and take your usual allergy medicine.'],
      atRisk: 'People with hay fever or allergic asthma.' });
  }
  if (mosquitoFavourable(c)) {
    out.push({ key: 'mosquito', factor: { name: 'Mosquito Conditions (estimate)', level: 'Moderate',
      description: 'Warm, wet weather helps mosquitoes breed. Estimated from the weather only, not from mosquito or case counts.' },
      hazard: { hazard: 'Mosquito-friendly weather (estimate)', description: `Average ${c.meanTemp7d}°C over the last week with ${(c.rain7d ?? 0) >= 10 ? `${c.rain7d} mm of rain` : `${c.humidity}% humidity now`} favours mosquitoes. This is not a count of mosquitoes or cases.` },
      disease: { name: 'Mosquito-borne illnesses (such as dengue or malaria, where they occur)', cause: 'Mosquitoes breed in standing water and can spread viruses and parasites. Which illnesses occur depends on where you are; your local health authority knows what is circulating.',
        precautions: ['Empty standing water around the home every week (buckets, pots, tyres, coolers).', 'Use insect repellent and wear long sleeves at dawn and dusk.', 'Sleep under a mosquito net or with screens if mosquitoes get indoors.', 'See a doctor promptly for a high fever, especially after mosquito bites.'] },
      advice: ['Empty standing water around your home and use insect repellent, especially at dawn and dusk.'],
      atRisk: 'Everyone in areas where mosquito-borne illnesses occur; young children and pregnant people especially.' });
  }
  if (c.rain7d != null && c.rain7d >= 50) {
    out.push({ key: 'rain', factor: { name: `Heavy Rain (${Math.round(c.rain7d)} mm this week)`, level: c.rain7d >= 150 ? 'High' : 'Moderate',
      description: 'Heavy rain and flooding can contaminate drinking water.' },
      hazard: { hazard: 'Heavy rain', description: `${Math.round(c.rain7d)} mm of rain fell over the last 7 days. Flood water can carry sewage and germs.` },
      disease: { name: 'Water-borne illness after heavy rain', cause: 'Flood water can mix with sewage and contaminate drinking water, causing diarrhoea; walking in flood water can spread leptospirosis.',
        precautions: ['Drink boiled, treated or bottled water if your water supply may be affected.', 'Avoid walking or wading in flood water, especially with cuts on your feet.', 'Wash hands with soap before eating and after using the toilet.'] },
      advice: ['After heavy rain, drink safe water and avoid wading in flood water.'],
      atRisk: 'Young children, older adults and people whose water supply may be affected.' });
  }
  return out;
}

const elevated = (f: Finding) => f.factor.level !== 'Low';

/** A short, plain summary of what the findings mean. */
export function summarise(place: string, f: Finding[]): string {
  const raised = f.filter(elevated);
  if (!f.length) return `GeoSick couldn't get live readings for ${place} right now.`;
  if (!raised.length) return `Conditions in ${place} look calm right now: air quality, sunlight and temperature are all at low-risk levels. Normal precautions apply.`;
  const names = raised.map(x => x.factor.name.replace(/ \(.*$/, '').toLowerCase().replace('uv', 'UV'));
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0];
  return `In ${place} right now, keep an eye on ${list}. The details below explain who is most affected and what helps. Readings come from live weather and air-quality data; the mosquito line, if shown, is an estimate.`;
}

export function recommendations(f: Finding[]): string[] {
  const recs = f.flatMap(x => x.advice);
  if (!recs.length) recs.push('Conditions are calm today: no special precautions are needed.');
  return [...new Set(recs)].slice(0, 6);
}
