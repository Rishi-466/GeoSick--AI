import { describe, it, expect } from 'vitest';
import { PATHS, pageOf, titleOf } from '../services/pages';
import { APP_ROUTES } from '../cloudflare/routes.js';

describe('routes', () => {
  it('the Worker serves exactly the screens the app has', () => {
    for (const path of Object.values(PATHS)) expect(APP_ROUTES.test(path), path).toBe(true);
    const workerPaths = String(APP_ROUTES.source).match(/\^\\\/\((.*)\)\\\/\?\$/)![1].split('|').map(p => `/${p}`);
    expect(workerPaths.sort()).toEqual(Object.values(PATHS).sort());
  });
  it('anything else is not a screen, including the old admin page', () => {
    for (const path of ['/admin', '/admin-dashboard', '/profile', '/login', '/no-such-page', '/about/x']) {
      expect(APP_ROUTES.test(path), path).toBe(false);
      expect(pageOf(path)).toBeNull();
    }
  });
  it('a trailing slash opens the same screen', () => {
    expect(pageOf('/area-scan/')).toBe('image-analysis');
    expect(pageOf('/')).toBe('home');
  });
  it('tab titles', () => {
    expect(titleOf('/')).toBe('GeoSick: health risks around you');
    expect(titleOf('/prescription')).toBe('Prescription Reader · GeoSick');
    expect(titleOf('/admin')).toBe('Page not found · GeoSick');
  });
});
