import { describe, it, expect, vi } from 'vitest';
import { parseCoords, toFacilities, overpassQuery, nearbyFacilities } from '../services/geo';

describe('geo', () => {
  it('reads typed coordinates', () => {
    expect(parseCoords('17.38, 78.48')).toEqual({ lat: 17.38, lng: 78.48 });
    expect(parseCoords('Hyderabad')).toBeNull();
  });
  it('keeps only named OpenStreetMap places, never invents names', () => {
    const f = toFacilities([
      { lat: 1, lon: 2, tags: { amenity: 'hospital', name: 'City Hospital' } },
      { lat: 1, lon: 2, tags: { amenity: 'hospital', name: 'City Hospital' } },
      { center: { lat: 1.002, lon: 2.001 }, tags: { amenity: 'hospital', name: 'City Hospital' } },
      { center: { lat: 3, lon: 4 }, tags: { healthcare: 'pharmacy', name: 'Corner Pharmacy' } },
      { lat: 5, lon: 6, tags: { amenity: 'clinic' } },
    ]);
    expect(f).toEqual([
      { name: 'City Hospital', type: 'Hospital', lat: 1, lng: 2 },
      { name: 'Corner Pharmacy', type: 'Pharmacy', lat: 3, lng: 4 },
    ]);
  });
  it('asks Overpass for health places around the point', () => {
    expect(overpassQuery(17.385, 78.4867, 5000)).toContain('around:5000,17.385,78.487');
  });
  it('falls back to OpenStreetMap search when the Overpass servers send an error page', async () => {
    const fetchMock = vi.fn(async (url: string) => {
      if (url.includes('overpass')) return new Response('<html>runtime error</html>', { status: 200 });
      const kind = new URL(url).searchParams.get('q')!;
      return Response.json([
        { name: `Real ${kind}`, lat: '12.97', lon: '77.59', category: 'amenity', type: kind },
        { name: 'Hospital Road', lat: '12.97', lon: '77.6', category: 'highway', type: 'residential' },
        { name: '', lat: '12.98', lon: '77.6', category: 'amenity', type: kind },
      ]);
    });
    vi.stubGlobal('fetch', fetchMock);
    try {
      const f = await nearbyFacilities({ lat: 12.972, lng: 77.594 });
      expect(f.map(x => x.name).sort()).toEqual(['Real clinic', 'Real hospital', 'Real pharmacy']);
    } finally { vi.unstubAllGlobals(); }
  });
});
