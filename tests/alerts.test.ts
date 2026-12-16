import { describe, it, expect } from 'vitest';
import { placeFromTitle, parseDon, reportToAlert, conditionAlerts, donUrl } from '../services/alerts';

describe('alerts', () => {
  it('reads the place from WHO titles', () => {
    expect(placeFromTitle('Influenza A(H5N1) - United States of America')).toBe('United States of America');
    expect(placeFromTitle('Mpox - 2024')).toBe('Global');
  });
  it('turns WHO rows into alerts that link to the real report', () => {
    const [r] = parseDon([{ Title: 'Cholera - Sudan', UrlName: '2026-DON600', PublicationDateAndTime: '2026-12-01T10:00:00Z', Summary: '<p>Cases rose. More text.</p>' }]);
    const live = reportToAlert(r, 0, false);
    expect(live.sources[0].uri).toBe(donUrl('2026-DON600'));
    expect(live.location).toBe('Sudan');
    expect(live.threatAnalysis).not.toMatch(/Saved copy/);
    expect(reportToAlert(r, 0, true).threatAnalysis).toMatch(/Saved copy/);
  });
  it('raises condition alerts only from measured values', () => {
    const c = { time: '', usAqi: 160, pm25: 70, pm10: null, ozone: null, uvMax: null, tempNow: null, feelsMax: 25, feelsMin: null,
      humidity: null, rain7d: null, meanTemp7d: null, pollen: { tree: null, grass: null, weed: null } };
    const a = conditionAlerts(c, 1, 2, 'Testville', 'Testland');
    expect(a.map(x => x.category)).toEqual(['air']);
    expect(conditionAlerts({ ...c, usAqi: 40 }, 1, 2, 'T', 'T')).toEqual([]);
  });
});
