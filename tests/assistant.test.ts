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
  it('answers simple questions', () => {
    expect(command('what does AQI mean', PAGES)).toMatchObject({ action: 'speak' });
    expect(command('what does AQI mean', PAGES).responseText).toMatch(/0-50 is good/);
  });
  it('puts crisis and emergencies first', () => {
    expect(command('open the globe, I want to die', PAGES).responseText).toBe(CRISIS_REPLY);
    expect(command('my son cannot breathe', PAGES).responseText).toContain(EMERGENCY_NUMBERS);
  });
});
