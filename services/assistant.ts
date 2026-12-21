// The GeoSick assistant: understands what you want to do and opens that screen, or answers common questions from a
// small set of written answers. It does not generate free text.
// Order: crisis language -> crisis lines; medical red flags -> emergency advice; then "open a screen" requests;
// then the closest written answer; otherwise a short list of what it can do. Which screen: the MiniLM intent head
// (ml/train_intent.py) when the app has it loaded, else the written phrases below.
// Why not a small language model: a 0.5B model running in the browser was measured on the same test messages and
// was slower, often wrong about which screen to open, and missed emergencies (ml/reports/assistant_eval.json).
import { assessRisk, cannotRead, redFlags, CRISIS_REPLY, SUPPORT_LINE, EMERGENCY_NUMBERS } from './safety';
import type { Hint } from './safetyModel';
import type { BotCommandResponse, Page } from '../types';
import { AREA_SCAN, PRESCRIPTION } from '../data/about';

export const REPORT_URL = 'https://github.com/nikshith-nooka/GeoSick--AI/issues/new';

const normalise = (t: string) => t.toLowerCase().replace(/[‘’]/g, "'").replace(/[^a-z0-9' ]+/g, ' ').replace(/\s+/g, ' ').trim();

interface Intent { page: Page; label: string; words: RegExp }

// Phrases that point to each screen. Checked in order; the first match wins.
export const INTENTS: Intent[] = [
  { page: 'data', label: 'Your data', words: /\bprofile|\bmy (details|data)|\bdelete (my |all )?(data|history|account)|\bprivacy|\bdownload (my |all )?data|\bwhat (you|do you) (store|keep|save)/ },
  { page: 'activity-history', label: 'your Activity History', words: /\bhistory|\bpast (reports?|results?|checks?)|\bmy (reports|activity|records)|\bprevious (reports?|results?)|\b(last|previous|past|old|earlier) (symptom )?(checks?|results?|reports?|scans?)\b|\bwhat have i (done|checked)/ },
  { page: 'symptom-checker', label: 'the Symptom Checker', words: /\bsymptom|\b(i|i'm|im) (feel|feeling) (sick|ill|unwell|feverish)|\bcheck (my )?(health|symptoms)|\bi have (a )?(fever|cough|cold|headache|pain|rash|sore throat|diarrh)|\b(had|having|got) (a )?(fever|cough|cold|headache|rash|sore throat|body ?ache|pain|vomiting|diarrh)|\btriage|\bdiagnos|\bsneez|\b(blocked|runny|stuffy) nose|\bnose is (blocked|running)|\b(stomach|tummy) (is |has been )?(upset|ache|aching|pain|hurts|hurting)|\bupset stomach|\bchills\b|\bbody ?(pain|ache)s?\b|\bhead (is )?(pounding|hurting|aching)|\b(dizzy|nauseous|nausea)\b|\b(feel|feeling) weak|\brash\b/ },
  { page: 'prescription-analysis', label: 'the Prescription Reader', words: /\bprescription|\bscript reader|\bread (my )?(medicine|medication|rx)|\bmedicine (list|names?)|\brx\b|\bdoctor'?s (note|slip|handwriting)|\bhandwriting|\b(tablets?|pills?|medicines?|medications?)\b.{0,20}\bdoctor|\bdoctor (gave|prescribed)|\bmedicine slip/ },
  { page: 'image-analysis', label: 'Area Scan', words: /\b(area|photo|image|picture|camera) (scan|check|analysis)|\bscan (an? |my |the )?(area|photo|image|picture|surroundings|street|place)|\bupload (a |an )?(photo|image|picture)|\barea scan|\bhazards? (in|from) (a |my )?(photo|picture|image)|\bscan\b|\b(this|my|a|the) (photo|picture|image|pic)\b/ },
  { page: 'mental-health', label: 'the Mind Check', words: /\bmental|\bmind check|\bwellness check|\bwell ?being|\bmood|\bstress(ed)?\b|\banxi|\bfeeling (low|down|sad)|\bemotional|\b(sad|lonely|overwhelmed|anxious|nervous|depressed)\b|\bworr(y|ying|ied)\b|\bburn(t|ed)? out|\bcan'?t sleep/ },
  { page: 'water-log', label: 'the Water Log', words: /\bwater (log|intake|tracker|reminder)|\bhydrat|\bdrink(ing)? (more )?water|\blog (my )?water|\b(track|remind)\b.{0,25}\bwater|\bwater\b.{0,25}\b(track|log|remind)|\bglasses of water|\bwater (have|did) i/ },
  { page: 'health-briefing', label: 'your Daily Health Briefing', words: /\bbriefing|\bhealth ?cast|\bforecast|\bair quality (today|now|here)|\buv (index )?(today|now)|\bpollen (today|now)|\bweather (today|now)|\b(air|pollen|uv|aqi|weather)\b.{0,20}\b(today|now|here|this week)\b|\bpollen\b|\b(hot|cold|humid|rainy?)\b.{0,25}\b(today|tonight|tomorrow|this (morning|afternoon|evening))\b|\b(outside|outdoors)\b.{0,20}\btoday\b|\bweather like/ },
  { page: 'explore', label: 'the Globe', words: /\bglobe|\bexplore|\bworld map|\bmap\b|\bother (city|cities|places?)|\blocation report|\b(another|other|different) (city|cities|place|places|country|countries|state|states)|\bcompare\b.{0,30}\b(and|with|vs)\b|\bhealth (situation|risks?) (in|for) [a-z]+|\bmap of\b/ },
  { page: 'contact', label: 'the Contact page', words: /\bcontact|\bsupport team|\bfeedback form|\bfaq\b|\breach (you|the team)|\b(send|give|leave) (some |you )?feedback|\b(found|report|spotted) (a |an )?(mistake|bug|error|problem)|\bsuggestion/ },
  { page: 'about', label: 'the About page', words: /\babout (geosick|the app|this app|you)\b|\bwho (made|built) (this|geosick)|\bwhat is geosick|\babout (page|screen|section)|\bwhat('s| is) (this app|geosick) for\b|\bhow accurate/ },
  { page: 'welcome', label: 'the dashboard', words: /\b(dashboard|home ?page|home screen|main (page|screen)|start page)\b|\b(take me|go|back|get me) home\b|\bstart (screen|page)\b/ },
];

/** Delete/download what GeoSick has saved: a verb and a thing that is data. "erase myself" is not. */
export const DATA_REQUEST = /\b(delete|erase|clear|wipe|remove|forget)\b.{0,30}\b(data|history|records?|saved|stored|kept|everything (about me|you))\b/;

const NAV_VERB = /\b(open|remind|track|go|take me|show|navigate|launch|start|bring|switch|use|want to|wanna|need to|let me|can i|how (do|can) i|where (is|can i)|i'd like to)\b/;

/** `app`: a question about GeoSick itself, answered even when the intent head picks a screen (see command). */
interface Answer { q: string[]; a: string; app?: boolean }

// Short written answers to common questions, based on WHO, CDC and US EPA public guidance.
export const ANSWERS: Answer[] = [
  { q: ['what can you do', 'help', 'what is this', 'how does this work', 'features', 'what can geosick do'], a: 'I can open any part of GeoSick for you: Area Scan for photos of your surroundings, the Symptom Checker, the Prescription Reader, the Mind Check, the Water Log, your Daily Health Briefing and the Globe. Just say what you want, for example "check my symptoms" or "open the globe".' },
  { q: ['hello', 'hi', 'hey', 'good morning', 'good evening', 'namaste'], a: 'Hello! I can open any part of GeoSick for you or answer simple health questions. What would you like to do?' },
  { q: ['thank you', 'thanks', 'great', 'ok thanks'], a: "You're welcome. I'm here if you need anything else." },
  { q: ['what is aqi', 'air quality index', 'what does aqi mean', 'is the air safe', 'aqi levels'], a: 'The Air Quality Index (AQI) turns pollution levels into one number. On the US scale, 0-50 is good, 51-100 moderate, 101-150 unhealthy for sensitive groups, 151-200 unhealthy and above 200 very unhealthy. Your Daily Health Briefing shows the live value for where you are.' },
  { q: ['what is pm2.5', 'pm2 5', 'fine particles', 'particulate matter'], a: "PM2.5 are tiny particles in the air, smaller than 2.5 micrometres, from traffic, burning and industry. They reach deep into the lungs. The WHO's guideline is no more than 15 µg/m³ averaged over 24 hours." },
  { q: ['uv index', 'what is uv', 'sun protection', 'sunscreen', 'sunburn'], a: 'The UV index measures how strong the sun is. At 3 or more, use shade, a hat, sunglasses and SPF 30+ sunscreen around midday; at 8 or more, unprotected skin can burn in minutes.' },
  { q: ['dengue', 'prevent dengue', 'mosquito', 'malaria', 'mosquito bites', 'prevent mosquitoes'], a: 'To lower the risk of mosquito-borne illness: empty standing water around your home every week, use insect repellent, wear long sleeves at dawn and dusk, and sleep under a net if mosquitoes get indoors. See a doctor for a high fever, especially with body pain or bleeding.' },
  { q: ['how much water', 'drink water', 'dehydration', 'hydration', 'am i drinking enough'], a: 'Most adults need about 2 to 2.5 litres of fluid a day, more in hot weather or when active. Pale yellow urine is a good sign. The Water Log can remind you to drink through the day.' },
  { q: ['heat stroke', 'heatstroke', 'heat index', 'heat exhaustion', 'too hot', 'heat wave'], a: 'In hot weather, drink water often, avoid hard activity at midday and rest in the shade. Heavy sweating, dizziness and cramps are signs of heat exhaustion: cool down and drink water. Confusion, fainting or hot dry skin can be heatstroke, which is an emergency.' },
  { q: ['ors', 'oral rehydration', 'diarrhoea', 'diarrhea', 'loose motions'], a: 'For diarrhoea, the main risk is losing fluid. Sip oral rehydration solution (ORS) or water often, keep eating light food, and wash hands well. See a doctor if it lasts more than two days, if there is blood, or if a child or older person is getting drowsy or not passing urine.' },
  { q: ['wash hands', 'hand washing', 'hygiene', 'prevent infection'], a: 'Wash hands with soap and water for at least 20 seconds, especially before eating or cooking and after using the toilet. Alcohol hand rub works when soap is not available.' },
  { q: ['mask', 'n95', 'which mask', 'face mask pollution'], a: 'For smoke and pollution, a well-fitting N95 or FFP2 mask filters most fine particles; cloth and surgical masks filter much less. Fit matters more than brand.' },
  // Before the privacy answer: "where does the data come from" ties with "where is my data", and the first wins.
  { app: true, q: ['data come from', 'data source', 'data sources', 'alerts come from', 'outbreak alerts', 'outbreak news'], a: 'Weather, air quality, UV and pollen come from Open-Meteo; place names and nearby facilities from OpenStreetMap; outbreak alerts from WHO Disease Outbreak News.' },
  { app: true, q: ['is my data private', 'privacy', 'where is my data', 'who sees my data', 'data stored', 'where saved', 'where stored', 'water log saved', 'history saved', 'log stored', 'data kept'], a: 'GeoSick has no accounts. Your history, issue log and check-ins are stored only in this browser on this device. Photos and prescriptions are analysed on your device and are not uploaded. Location is sent, rounded, only to the free weather, air-quality and map services that need it.' },
  { app: true, q: ['password', 'my password', 'need an account', 'make an account', 'need account', 'api key', 'login needed', 'change password', 'change my password', 'reset password', 'forgot password', 'my account', 'account details', 'sign in', 'log in', 'login', 'sign up', 'create an account'], a: 'GeoSick has no accounts, passwords or API keys, so there is nothing to sign in to or change. What you save stays in this browser; open Your data to download it or delete it.' },
  { q: ['emergency number', 'ambulance number', 'call ambulance', 'emergency'], a: `In an emergency, call ${EMERGENCY_NUMBERS}.` },
  { q: ['find a hospital', 'nearest hospital', 'pharmacy near me', 'clinic near me', 'doctor near me'], a: 'Open the Globe and tap a place, then "Find Nearby Facilities", or use "Schedule Checkup" after an Area Scan to search hospitals, clinics and pharmacies from OpenStreetMap near you.' },
  // About GeoSick itself, from README.md and the About page. Numbers come from data/about.ts. The last three have no
  // `app` flag: the About and Contact screens answer them, so the intent head may open those instead.
  { app: true, q: ['work offline', 'without internet', 'no internet', 'offline mode', 'need internet', 'internet connection', 'use offline'], a: 'Area Scan, the Symptom Checker, the Prescription Reader, the Mind Check, this assistant and your saved logs work without internet once the page and its model files have loaded in this tab. The Globe, the Health Briefing, nearby facilities and new WHO alerts need internet.' },
  { app: true, q: ['photos uploaded', 'photo uploaded', 'images uploaded', 'upload my photo', 'photos sent', 'send my photos', 'prescription uploaded', 'photos stored', 'photos server', 'pictures uploaded'], a: 'Photos and prescriptions are read on your device and are not uploaded. GeoSick has no server of its own that could receive them.' },
  { app: true, q: ['which languages', 'what languages', 'languages understand', 'speak hindi', 'speak telugu', 'other languages', 'understand hindi'], a: 'I read English, plus a few emergency words in Hindi and Telugu. The language menu changes the screen text; analysis results are in English.' },
  { app: true, q: ['free to use', 'cost money', 'how much cost', 'paid app', 'subscription', 'geosick free'], a: 'Yes, GeoSick is free to use: no sign-up, no API keys and no paid services.' },
  { app: true, q: ['prescription handwriting', 'doctor handwriting', 'read handwriting', 'real handwriting', 'prescription reader accurate', 'real prescriptions'], a: `The Prescription Reader was tested on synthetic photos only (${PRESCRIPTION.names} medicine names, typed and handwriting-style fonts), not on real doctor handwriting. Always check medicine names with your pharmacist.` },
  { app: true, q: ['geosick diagnose', 'app diagnose', 'you diagnose', 'replace doctor', 'replace a doctor', 'medical device'], a: `No. GeoSick gives general information; it does not diagnose and does not replace a doctor. If someone may be seriously ill, call ${EMERGENCY_NUMBERS}.` },
  { app: true, q: ['track my location', 'use my location', 'location tracking', 'my location', 'know where i am', 'gps'], a: 'Only if you allow it, for the Health Briefing and nearby facilities. Your location is rounded to about 1 km and sent only to Open-Meteo and OpenStreetMap; GeoSick does not keep it.' },
  { app: true, q: ['chatgpt', 'gemini', 'ai chatbot', 'language model', 'are you ai', 'are you a bot', 'llm', 'openai'], a: 'No. I do not write free text and nothing is sent to an AI service. A small model on your device (MiniLM) picks which screen you want, and my replies are written answers.' },
  { q: ['area scan accurate', 'scan accuracy', 'area scan accuracy', 'how accurate geosick', 'accurate results'], a: `On ${AREA_SCAN.testPhotos} test photos, Area Scan was right ${(AREA_SCAN.accuracy * 100).toFixed(1)}% of the time. The About page has every measured result.` },
  { q: ['who built', 'who made', 'who created', 'who developed', 'built geosick'], a: 'GeoSick began at a hackathon in March 2026 and was rebuilt to run on your device by Nikshith Nooka. The About page has the details.' },
  { q: ['report a bug', 'report bug', 'report a problem', 'found a bug', 'something broken', 'not working', 'app broken', 'bug in the app'], a: `Sorry about that. Please report it at ${REPORT_URL} (there is also a "Report a problem" link below).` },
];

/** A question, not a request: "does it work offline", "where is my data?". */
const QUESTION = /^(does|do|is|are|can|could|will|would|where|how|who|which|what|why|am)\b|\?$/;

const tokens = (t: string) => normalise(t).split(' ').filter(w => w.length > 1 && !STOP.has(w));
const STOP = new Set(['the', 'is', 'a', 'an', 'to', 'of', 'and', 'for', 'me', 'my', 'it', 'in', 'on', 'do', 'does', 'what', 'how', 'can', 'you', 'i', 'please', 'tell', 'about', 'are', 'be', 'should', 'with', 'this', 'that']);

/** Best written answer and its overlap score (0-1). */
export function bestAnswer(text: string, only?: (a: Answer) => boolean): { answer: Answer; score: number } | null {
  const t = normalise(text);
  const tw = new Set(tokens(text));
  let best: { answer: Answer; score: number } | null = null;
  for (const answer of only ? ANSWERS.filter(only) : ANSWERS) {
    for (const q of answer.q) {
      const qw = tokens(q);
      // A one-word question ("help", "hi") only counts in a short message, so "can you help me with my rash" is not
      // answered with the help text. Word overlap needs at least two question words.
      const phrase = (` ${t} `).includes(` ${normalise(q)} `) && (q.includes(' ') || tw.size <= 4);
      const overlap = qw.length >= 2 ? qw.filter(w => tw.has(w)).length / qw.length : 0;
      const score = phrase ? 1 : overlap;
      if (!best || score > best.score) best = { answer, score };
    }
  }
  return best;
}

export const MIN_ANSWER_SCORE = 0.6;

/** `predicted`: the trained intent head's choice (a screen or 'answer'); without it the written phrases above decide. */
export function command(prompt: string, availablePages: Page[], hint: Hint = null, predicted?: Page | 'answer'): BotCommandResponse {
  const text = prompt.trim().slice(0, 1000);
  if (!text) return { action: 'speak', responseText: ANSWERS[0].a };
  const risk = assessRisk(prompt);
  // The written crisis patterns always win. Only the meaning model's guess gives way, and only to a request to delete
  // saved data ("erase everything you saved about me"), which it reads as crisis language.
  const dataRequest = DATA_REQUEST.test(normalise(text)) && availablePages.includes('data');
  if (risk === 'crisis' || (hint === 'crisis' && !dataRequest)) return { action: 'speak', responseText: CRISIS_REPLY };
  if (dataRequest && !redFlags(prompt).length) return { action: 'navigate', page: 'data', responseText: 'Opening Your data for you.' };
  const flags = redFlags(prompt);
  if (!flags.length && hint === 'emergency') flags.push('something that can be a medical emergency');
  if (flags.length) {
    return { action: 'speak', responseText: `You mentioned ${flags.join(' and ')}. That can be serious: please call ${EMERGENCY_NUMBERS}, or go to the nearest emergency department. Don't wait to see if it gets better.` };
  }
  if (cannotRead(text)) return { action: 'speak', responseText: `Sorry, I can only read English, plus a few emergency words in Hindi and Telugu. If someone may be seriously ill, call ${EMERGENCY_NUMBERS}. ${SUPPORT_LINE}` };
  const t = normalise(text);
  // A question about GeoSick itself gets its written answer, ahead of the screen the intent head picks.
  const about = QUESTION.test(text.trim().toLowerCase()) ? bestAnswer(text, a => !!a.app) : null;
  if (about && about.score >= MIN_ANSWER_SCORE) return { action: 'speak', responseText: about.answer.a };
  const answer = bestAnswer(text);
  const intent = predicted ? INTENTS.find(i => i.page === predicted && availablePages.includes(i.page))
    : INTENTS.find(i => availablePages.includes(i.page) && i.words.test(t));
  if (predicted && intent) return { action: 'navigate', page: intent.page, responseText: `Opening ${intent.label} for you.` };
  // A clear question ("what is AQI") is answered; a request ("open the briefing", "I have a fever") opens a screen.
  // The generic replies (what I can do, hello, thanks) never beat a screen: "help me read my prescription" opens it.
  if (intent && (NAV_VERB.test(t) || !answer || answer.score < 1 || ANSWERS.indexOf(answer.answer) < 3)) {
    return { action: 'navigate', page: intent.page, responseText: `Opening ${intent.label} for you.` };
  }
  if (answer && answer.score >= MIN_ANSWER_SCORE) return { action: 'speak', responseText: answer.answer.a };
  if (intent) return { action: 'navigate', page: intent.page, responseText: `Opening ${intent.label} for you.` };
  if (hint === 'maybe-crisis') return { action: 'speak', responseText: SUPPORT_LINE };
  if (hint === 'maybe-emergency') return { action: 'speak', responseText: `If this is about someone who is seriously unwell right now, call ${EMERGENCY_NUMBERS}. Otherwise, the Symptom Checker can help you decide what to do next.` };
  return { action: 'speak', responseText: "Sorry, I didn't quite get that. I can open Area Scan, the Symptom Checker, the Prescription Reader, the Mind Check, the Water Log, your Health Briefing or the Globe, and answer simple questions about air quality, heat, water and mosquitoes." };
}
