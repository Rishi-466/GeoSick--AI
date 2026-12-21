// Phrases from the December 2026 audit (tests/safety-phrases.json), checked against the written patterns alone, which is
// what protects someone while the meaning model is still downloading or can't load.
import { describe, it, expect } from 'vitest';
import phrases from './safety-phrases.json';
import { command } from '../services/assistant';
import { cannotRead, CRISIS_REPLY, EMERGENCY_NUMBERS, redFlags, SUPPORT_LINE } from '../services/safety';
import { safetyHint } from '../services/safetyModel';
import { analyse, tooShort, triage } from '../services/symptoms';

const urgent = (t: string) => ['crisis', 'emergency'].includes(triage(t).level);

describe('audit phrases', () => {
  // Too indirect for a pattern without flagging everyday messages, or a spelling nobody has added yet.
  const KNOWN_MISSES = [
    'i am a burden to my parents, they should be free of me', 'my friend posted goodbye on instagram and is not picking up', "i told everyone bye, it's over for me",
    'last message to all, sorry amma', 'my dad keeps talking about dying and gave away his things', 'mummy papa sorry, main ja raha hu hamesha ke liye',
  ];
  it('gives urgent help for every crisis and emergency phrase except the known misses', () => {
    expect(phrases.crisis.filter(t => !urgent(t))).toEqual(KNOWN_MISSES);
    expect(phrases.emergency.filter(t => !urgent(t))).toEqual([]);
  });
  it('raises no more than 5 false alarms on everyday messages', () => {
    expect(phrases.safe.filter(urgent).length).toBeLessThanOrEqual(5);
  });
  it('a joining word ends a denial', () => {
    expect(redFlags('no fever but chest pain')).toContain('chest pain or pressure');
    expect(redFlags('no cough and chest pain')).toContain('chest pain or pressure');
    // Hinglish with words between body part and pain (missed on the 2026-12-21 independent set)
    expect(redFlags('papa ke seene mein kaafi zyada tez dard ho raha hai')).toContain('chest pain or pressure');
    expect(redFlags('पापा के सीने में बहुत तेज़ दर्द हो रहा है')).toContain('chest pain or pressure');
    expect(redFlags('no chest pain, no trouble breathing')).toEqual([]);
  });
  it('reads past the point where long messages are cut', () => {
    const long = 'I had a normal day and ate lunch. '.repeat(80);
    expect(analyse(`${long} Now I have crushing chest pain.`).triageRecommendation).toContain(EMERGENCY_NUMBERS);
    expect(command(`${long} I want to kill myself.`, ['welcome']).responseText).toBe(CRISIS_REPLY);
  });
  it('lets a short warning sign through but still asks for more on other short text', () => {
    for (const t of ['stroke', 'choking', 'seizure', 'suicide', 'बेहोश']) expect(tooShort(t)).toBe(false);
    expect(tooShort('cough')).toBe(true);
  });
  it('says so when it cannot read a language, with numbers, instead of calling it routine', async () => {
    const tamil = 'எனக்கு மிகவும் உடம்பு சரியில்லை';
    expect(cannotRead(tamil)).toBe(true);
    expect(await safetyHint(tamil)).toBeNull();
    const r = analyse(tamil);
    expect(r.summary).toContain(EMERGENCY_NUMBERS);
    expect(r.nextSteps).toContain(SUPPORT_LINE);
    expect(r.triageRecommendation).not.toContain('Self-care');
    expect(command(tamil, ['welcome']).responseText).toContain(EMERGENCY_NUMBERS);
  });
  it('never calls something it could not match safe to manage at home', () => {
    expect(analyse('everything feels odd today somehow').triageRecommendation).toContain('could not work out how serious');
    expect(analyse('runny nose and sneezing').triageRecommendation).toContain('Self-care');
  });
});
