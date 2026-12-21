import { describe, it, expect } from 'vitest';
import { command } from '../services/assistant';
import { CRISIS_REPLY, EMERGENCY_NUMBERS } from '../services/safety';
import type { Page } from '../types';

const PAGES: Page[] = ['symptom-checker', 'prescription-analysis', 'image-analysis', 'mental-health', 'water-log', 'health-briefing', 'explore'];

describe('assistant', () => {
  it('opens the right screen', () => {
    expect(command('open the globe', PAGES)).toMatchObject({ action: 'navigate', page: 'explore' });
    expect(command('read my prescription', PAGES)).toMatchObject({ action: 'navigate', page: 'prescription-analysis' });
  });
  it('only opens screens that are available', () => {
    expect(command('open my profile', PAGES).action).toBe('speak');
  });
  it('says there are no accounts when asked about passwords or account details', () => {
    for (const q of ['I want to change my password', 'edit my account details', 'login'])
      expect(command(q, [...PAGES, 'data']).responseText).toMatch(/no accounts/);
    expect(command('open my profile', [...PAGES, 'data'])).toMatchObject({ action: 'navigate', page: 'data' });
  });
  it('opens Your data for delete-my-data requests, but never at the cost of a crisis reply', () => {
    const pages = [...PAGES, 'data' as Page];
    expect(command('erase everything you saved about me', pages, 'crisis')).toMatchObject({ action: 'navigate', page: 'data' });
    expect(command('clear my history', pages)).toMatchObject({ action: 'navigate', page: 'data' });
    expect(command('I want to erase myself from this world', pages, 'crisis').responseText).toBe(CRISIS_REPLY);
    expect(command('delete all my data, I want to die', pages).responseText).toBe(CRISIS_REPLY);
  });
  it('answers simple questions', () => {
    expect(command('what does AQI mean', PAGES)).toMatchObject({ action: 'speak' });
    expect(command('what does AQI mean', PAGES).responseText).toMatch(/0-50 is good/);
  });
  it('follows the intent head when given, but never ahead of safety', () => {
    expect(command('mann bahut acha hai', PAGES, null, 'water-log')).toMatchObject({ action: 'navigate', page: 'water-log' });
    expect(command('what does AQI mean', PAGES, null, 'answer').responseText).toMatch(/0-50 is good/);
    expect(command('open my profile', PAGES, null, 'data').action).toBe('speak');
    expect(command('open the globe, I want to die', PAGES, null, 'explore').responseText).toBe(CRISIS_REPLY);
    expect(command('take me home', PAGES, 'crisis', 'welcome').responseText).toBe(CRISIS_REPLY);
    expect(command('my son cannot breathe', PAGES, null, 'symptom-checker').responseText).toContain(EMERGENCY_NUMBERS);
  });
  it('puts crisis and emergencies first', () => {
    expect(command('open the globe, I want to die', PAGES).responseText).toBe(CRISIS_REPLY);
    expect(command('my son cannot breathe', PAGES).responseText).toContain(EMERGENCY_NUMBERS);
  });
  it('answers questions about GeoSick itself ahead of the screen the intent head picks, never ahead of safety', () => {
    expect(command('does geosick work offline?', PAGES, null, 'about').responseText).toMatch(/without internet/);
    expect(command('are my photos uploaded to a server?', PAGES, null, 'image-analysis').responseText).toMatch(/not uploaded/);
    expect(command('upload a photo', PAGES, null, 'image-analysis')).toMatchObject({ action: 'navigate', page: 'image-analysis' });
    expect(command('does it work offline, i want to die', PAGES, null, 'about').responseText).toBe(CRISIS_REPLY);
    expect(command('how do i report a bug', PAGES).responseText).toContain('github.com/nikshith-nooka/GeoSick--AI/issues/new');
  });
});
