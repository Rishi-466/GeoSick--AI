// Every screen has its own address, so a reload or a shared link opens the same screen.
// cloudflare/routes.js lists the same paths for the Worker (tests/routes.test.ts keeps the two in step).
import type { Page } from '../types';

export const PATHS: Record<Page, string> = {
  home: '/',
  welcome: '/dashboard',
  'image-analysis': '/area-scan',
  'prescription-analysis': '/prescription',
  checkup: '/checkup',
  'mental-health': '/mind-check',
  'symptom-checker': '/symptoms',
  'health-briefing': '/briefing',
  'activity-history': '/history',
  'water-log': '/water-log',
  issues: '/issues',
  explore: '/explore',
  about: '/about',
  privacy: '/privacy',
  contact: '/contact',
  data: '/your-data',
};

export const TITLES: Record<Page, string> = {
  home: 'GeoSick: health risks around you',
  welcome: 'Dashboard',
  'image-analysis': 'Area Scan',
  'prescription-analysis': 'Prescription Reader',
  checkup: 'Book a check-up',
  'mental-health': 'Mind Check',
  'symptom-checker': 'Symptom Checker',
  'health-briefing': 'Daily Health Briefing',
  'activity-history': 'History',
  'water-log': 'Water Log',
  issues: 'Local Issue Log',
  explore: 'Globe',
  about: 'How GeoSick works',
  privacy: 'Privacy',
  contact: 'Contact',
  data: 'Your data',
};

const BY_PATH = new Map(Object.entries(PATHS).map(([page, path]) => [path, page as Page]));

/** The screen at a path (a trailing slash is allowed), or null for an unknown path. */
export function pageOf(pathname: string): Page | null {
  const p = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;
  return BY_PATH.get(p || '/') ?? null;
}

/** Tab title for a path: "Screen · GeoSick", the landing title, or the not-found title. */
export function titleOf(pathname: string): string {
  const page = pageOf(pathname);
  if (page === 'home') return TITLES.home;
  return `${page ? TITLES[page] : 'Page not found'} · GeoSick`;
}
