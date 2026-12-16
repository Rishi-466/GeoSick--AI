import { describe, it, expect } from 'vitest';
import { parseCoords, toFacilities, overpassQuery } from '../services/geo';

describe('geo', () => {
  it('reads typed coordinates', () => {
    expect(parseCoords('17.38, 78.48')).toEqual({ lat: 17.38, lng: 78.48 });
    expect(parseCoords('Hyderabad')).toBeNull();
  });
  it('keeps only named OpenStreetMap places, never invents names', () => {
    const f = toFacilities([
      { lat: 1, lon: 2, tags: { amenity: 'hospital', name: 'City Hospital' } },
      { lat: 1, lon: 2, tags: { amenity: 'hospital', name: 'City Hospital' } },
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
});
