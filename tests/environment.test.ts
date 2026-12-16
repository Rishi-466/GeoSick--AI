import { describe, it, expect, vi, afterEach } from 'vitest';
import { aqiLevel, uvLevel, heatLevel, coldLevel, findings, recommendations, fetchConditions, type Conditions } from '../services/environment';

const base: Conditions = { time: '2026-12-15T12:00', usAqi: 40, pm25: 8, pm10: 15, ozone: 50, uvMax: 2, tempNow: 22, feelsMax: 24, feelsMin: 15,
  humidity: 50, rain7d: 5, meanTemp7d: 20, pollen: { tree: null, grass: null, weed: null } };

afterEach(() => vi.unstubAllGlobals());

describe('environment scales', () => {
  it('uses published breakpoints', () => {
    expect([aqiLevel(50), aqiLevel(51), aqiLevel(151)]).toEqual(['Low', 'Moderate', 'Very High']);
    expect([uvLevel(2.9), uvLevel(3), uvLevel(8)]).toEqual(['Low', 'Moderate', 'Very High']);
    expect([heatLevel(26), heatLevel(33), heatLevel(40)]).toEqual(['Low', 'High', 'Very High']);
    expect(coldLevel(-20)).toBe('High');
  });
  it('reports nothing worrying on a mild clean day', () => {
    expect(findings(base).filter(f => f.factor.level !== 'Low')).toEqual([]);
  });
  it('flags bad air and heat with advice', () => {
    const f = findings({ ...base, usAqi: 180, feelsMax: 41 });
    const names = f.filter(x => x.factor.level !== 'Low').map(x => x.factor.name).join(' ');
    expect(names).toMatch(/Air Quality/);
    expect(recommendations(f).length).toBeGreaterThan(0);
  });
  it('gives the real reason for the mosquito estimate: humidity, not "0 mm of rain"', () => {
    const text = (c: Partial<Conditions>) => findings({ ...base, meanTemp7d: 26, ...c }).find(f => f.key === 'mosquito')?.hazard.description ?? '';
    expect(text({ rain7d: 0, humidity: 80 })).toMatch(/80% humidity/);
    expect(text({ rain7d: 0, humidity: 80 })).not.toMatch(/rain/);
    expect(text({ rain7d: 40, humidity: 80 })).toMatch(/40 mm of rain/);
  });
  it('reads Open-Meteo responses (no invented values when a field is missing)', async () => {
    const fetchMock = vi.fn(async (url: string) => new Response(JSON.stringify(url.includes('air-quality')
      ? { current: { time: '2026-12-15T12:00', us_aqi: 120, pm2_5: 40 } }
      : { current: { temperature_2m: 30, relative_humidity_2m: 70 }, daily: { apparent_temperature_max: [30, 35], uv_index_max: [5, 9], precipitation_sum: [10, 0], temperature_2m_mean: [28, 29] } })));
    vi.stubGlobal('fetch', fetchMock);
    const c = await fetchConditions(17.385, 78.486);
    expect(c.usAqi).toBe(120);
    expect(c.uvMax).toBe(9);
    expect(c.rain7d).toBe(10);
    expect(c.ozone).toBeNull();
    expect(fetchMock.mock.calls.every(([u]) => String(u).includes('latitude=17.39'))).toBe(true);
  });
});
