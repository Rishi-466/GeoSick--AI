// Symptom checker: general guidance only, never a diagnosis.
// Order of checks:
//   1. Crisis language (suicide, self-harm, overdose) -> crisis lines, nothing else.
//   2. Medical red flags (services/safety.ts) -> "get emergency help now".
//   3. Urgent signs -> "see a doctor within 24 hours".
//   4. Otherwise -> self-care advice, with clear signs to watch for.
// "Conditions for discussion" come from a small, hand-written list of common symptom patterns. They are shown as
// possibilities to talk through with a health professional, never as what the person has.
// The triage text is worded so the report's colour matches it: emergency text says "prompt medical attention" (red),
// urgent text says "consult" (amber), routine text uses neither (green).
import { assessRisk, cannotRead, redFlags, CRISIS_REPLY, SUPPORT_LINE, EMERGENCY_NUMBERS } from './safety';
import type { Hint } from './safetyModel';
import type { SymptomAnalysisResult } from '../types';

export type Triage = 'crisis' | 'emergency' | 'urgent' | 'routine';

export const DISCLAIMER =
  "GeoSick gives general health information, not a diagnosis. It can't examine you and it can be wrong. If you're worried, or your symptoms get worse, contact a doctor, pharmacist or your local health service. In an emergency, call your local emergency number (112 in India and Europe, 911 in the US and Canada, 999 in the UK).";

const normalise = (t: string) => t.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ');

// Signs that need a doctor soon (within about a day) but are not emergencies.
const URGENT: [RegExp, string][] = [
  [/\bfever\b.{0,40}\b([3-9]|three|four|five|six|seven|several) days|\b([3-9]|three|four|five|six|seven|several) days\b.{0,40}\bfever|\bfever (for|since) (a week|days)/, 'a fever lasting three days or more'],
  [/\b(39\.[5-9]|4[0-2](\.\d)?) ?(°|deg|c\b)|\b(10[3-6](\.\d)?) ?(°|deg|f\b)|\bvery high fever|\bhigh fever/, 'a high fever'],
  [/\bfever\b.{0,40}\brash|\brash\b.{0,40}\bfever/, 'a fever with a rash'],
  [/\b(pain|burning|stinging) (when|while) (i )?(pee|urinat)|\bpainful (urination|peeing)|\bburning urine/, 'pain when passing urine'],
  [/\bblood in (my |the )?(urine|pee)/, 'blood in the urine'],
  [/\bcough\w*\b.{0,40}\b([3-9]|three|four|five|six) weeks|\bcough (for|since) (a month|weeks)/, 'a cough lasting three weeks or more'],
  [/\b(swollen|swelling|painful|red|hot)\b.{0,20}\b(calf|leg)\b|\bcalf (pain|swelling)/, 'a painful or swollen leg'],
  [/\b(dog|cat|monkey|bat|animal) (bite|bit me|scratch)|\bbitten by a (dog|cat|monkey|bat)/, 'an animal bite (rabies risk)'],
  [/\b(dizzy|lightheaded)\b.{0,40}\b(not drinking|little urine|dark urine|dry mouth)|\bdehydrat/, 'signs of dehydration'],
  [/\b(ear pain|earache)\b.{0,40}\bfever|\bfever\b.{0,40}\b(ear pain|earache)/, 'ear pain with a fever'],
  [/\bjaundice|\byellow (eyes|skin)/, 'yellowing of the eyes or skin'],
  [/\b(lump|lumps)\b|\bunexplained weight loss/, 'a new lump or unexplained weight loss'],
  [/\bpregnan/, 'symptoms during pregnancy'],
  [/\b(getting|got) worse|\bworsening|\bnot getting better|\bisn'?t getting better/, 'symptoms that are getting worse'],
  [/\bdiarrh?o?ea\b.{0,40}\b([3-9]|three|four|five|several) days|\bloose motions?\b.{0,40}\b([3-9]|three|four|five) days/, 'diarrhoea lasting more than two days'],
  [/\b(child|kid|son|daughter|toddler)\b.{0,40}\bfever|\bfever\b.{0,40}\b(child|kid|son|daughter|toddler)/, 'a fever in a child'],
];

interface Pattern { name: string; description: string; any: RegExp; min?: number; also?: RegExp }

// Common, mostly self-limiting patterns. `any` must match; `also` (if given) must match too.
const PATTERNS: Pattern[] = [
  { name: 'Common cold or flu (a viral infection)', any: /\b(runny|blocked|stuffy) nose|\bsneez|\bsore throat|\bcough|\bbody ?aches?|\bchills/,
    description: 'Colds and flu cause a runny or blocked nose, sore throat, cough, aches and sometimes fever. Most people feel better within a week or two with rest and fluids.' },
  { name: 'Stomach bug or food poisoning (gastroenteritis)', any: /\bdiarrh?o?ea|\bloose (motions?|stools?)|\bvomit|\bnausea|\bstomach (ache|upset|cramps)|\bfood poisoning/,
    description: 'Vomiting and diarrhoea are often caused by a stomach infection or contaminated food or water. The main risk is losing too much fluid.' },
  { name: 'Dengue or another mosquito-borne fever (where these occur)', any: /\bfever/, also: /\b(joint|bone|muscle) (pain|ache)|\bbehind (my |the )?eyes|\bmosquito|\brash/,
    description: 'Fever with strong body, joint or eye pain can be dengue, chikungunya or malaria in places where they occur. A blood test is the only way to tell; see a doctor if you have a fever in such an area.' },
  { name: 'Tension headache or migraine', any: /\bheadache|\bmigraine|\bhead (hurts|pain|is pounding)/,
    description: 'Most headaches come from tension, tiredness, screen time, dehydration or migraine. They usually ease with rest, water and simple pain relief.' },
  { name: 'Urinary tract infection', any: /\b(pain|burning|stinging) (when|while) (i )?(pee|urinat)|\bpainful (urination|peeing)|\bburning urine|\bpee(ing)? (a lot|often|frequently)/,
    description: 'Burning when passing urine or needing to go often can be a bladder infection. These usually need a doctor to check and sometimes antibiotics.' },
  { name: 'Allergy or hay fever', any: /\bitchy (eyes|nose)|\bsneez|\bpollen|\ballerg|\bwatery eyes|\bhives/,
    description: 'Sneezing, itchy or watery eyes and a runny nose that come and go with pollen, dust or pets are often allergies.' },
  { name: 'Skin irritation, eczema or a fungal rash', any: /\brash|\bitch|\bdry skin|\bred (patch|spots)|\bring.?shaped/,
    description: 'Rashes are often caused by irritation, allergy, eczema or fungal infection. Keeping the skin clean, dry and moisturised helps many of them.' },
  { name: 'Heat exhaustion', any: /\b(heat|sun|hot weather|outside all day)\b/, also: /\b(dizzy|headache|tired|weak|nausea|sweating|cramps)/,
    description: 'Heat exhaustion causes heavy sweating, tiredness, dizziness, headache and cramps after time in the heat. Cooling down and drinking water usually helps within 30 minutes.' },
  { name: 'Muscle strain or sprain', any: /\bsprain|\bstrain|\btwisted|\b(back|knee|ankle|shoulder|neck) (pain|hurts|is sore)|\bmuscle (pain|ache|cramps?)/,
    description: 'Pain after exercise, lifting or a twist is often a strained muscle or sprained joint. Rest, ice and gentle movement usually help.' },
  { name: 'Acidity or indigestion', any: /\bacidity|\bheartburn|\bindigestion|\bbloat|\bacid reflux|\bburning (in|after)/,
    description: 'A burning feeling in the upper stomach or chest after meals is often acid reflux, especially after large, spicy or late meals.' },
  { name: 'Tiredness from poor sleep, stress or low iron', any: /\btired|\bfatigue|\bexhausted|\bno energy|\blow energy|\bcan'?t sleep|\binsomnia/,
    description: 'Feeling tired all the time has many causes, including poor sleep, stress, low iron (anaemia) or thyroid problems. A doctor can check with simple blood tests if it lasts more than a few weeks.' },
  { name: 'Eye irritation or conjunctivitis', any: /\bred eyes?|\bpink eye|\bsticky eyes?|\beyes? (are )?(itchy|red|watery)|\bconjunctivitis/,
    description: 'Red, itchy or sticky eyes are often conjunctivitis or irritation from dust, smoke or allergies.' },
  { name: 'Ear infection', any: /\bear ?ache|\bear pain|\bpain in (my|the) ear/,
    description: 'Ear pain, especially with a cold or fever, is often an ear infection. Many clear up on their own within a few days.' },
  { name: 'Dental problem', any: /\btooth ?ache|\btooth pain|\bgum (pain|swelling)/,
    description: 'Toothache is usually a dental problem such as decay or a gum infection and needs a dentist.' },
];

/** Picks the triage level for a description. */
export function triage(text: string, hint: Hint = null): { level: Triage; reasons: string[] } {
  if (assessRisk(text) === 'crisis' || hint === 'crisis') return { level: 'crisis', reasons: ['words about suicide, self-harm or overdose'] };
  const flags = redFlags(text);
  if (flags.length) return { level: 'emergency', reasons: flags };
  if (hint === 'emergency') return { level: 'emergency', reasons: ['something that can be a medical emergency'] };
  const t = normalise(text);
  const urgent = [...new Set(URGENT.filter(([re]) => re.test(t)).map(([, why]) => why))];
  if (urgent.length) return { level: 'urgent', reasons: urgent };
  if (hint === 'maybe-emergency') return { level: 'urgent', reasons: ['symptoms that can sometimes be serious'] };
  return { level: 'routine', reasons: [] };
}

/** Too short to analyse, unless the few words are themselves a warning sign ("stroke", "choking"). */
export const tooShort = (text: string) => text.trim().length < 10 && triage(text).level === 'routine';

export function matchConditions(text: string) {
  const t = normalise(text);
  return PATTERNS.filter(p => p.any.test(t) && (!p.also || p.also.test(t))).slice(0, 3).map(({ name, description }) => ({
    name, description: `${description} This is a possibility to discuss with a health professional, not a diagnosis.`,
  }));
}

const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0]);

export function analyse(symptoms: string, hint: Hint = null): SymptomAnalysisResult {
  const text = symptoms.trim().slice(0, 2000);
  const { level, reasons } = triage(symptoms, hint); // the whole text, so nothing serious is lost past the cut
  if (level === 'crisis') {
    return {
      summary: CRISIS_REPLY,
      triageRecommendation: 'Please reach out for support right now, and seek prompt medical attention if you are in danger or have taken anything harmful.',
      potentialConditions: [],
      nextSteps: [
        'If you might act on these thoughts, call your local emergency number or go to the nearest emergency department now.',
        'India: Tele-MANAS 14416 (free, 24/7). US and Canada: call or text 988. UK and Ireland: Samaritans 116 123.',
        'If you can, tell someone you trust how you are feeling and stay with them.',
        'If you have taken pills or something harmful, call your local emergency number now, even if you feel fine.',
      ],
      disclaimer: DISCLAIMER,
    };
  }
  const conditions = level === 'emergency' ? [] : matchConditions(text);
  const unknown = level === 'routine' && !conditions.length;
  const concern = cannotRead(text) || assessRisk(symptoms) === 'concern' || hint === 'maybe-crisis';
  if (level === 'emergency') {
    return {
      summary: `You mentioned ${list(reasons)}. This can be a sign of a serious problem that needs help straight away. GeoSick can't assess emergencies.`,
      triageRecommendation: `Seek prompt medical attention: call ${EMERGENCY_NUMBERS}, or go to the nearest emergency department. Don't wait to see if it gets better.`,
      potentialConditions: [],
      nextSteps: [
        `Call ${EMERGENCY_NUMBERS}.`,
        "Don't drive yourself if you feel faint, confused or have chest pain: ask someone to take you or call an ambulance.",
        'Stay with the person, keep them still and comfortable, and follow what the emergency operator tells you.',
        "If you know them, have the person's medicines and medical history ready for the ambulance crew.",
      ],
      disclaimer: DISCLAIMER,
    };
  }
  const steps: string[] = [];
  if (level === 'urgent') {
    steps.push('Contact a doctor or clinic today or tomorrow and describe your symptoms.');
    steps.push(`Get emergency help straight away if you develop chest pain, trouble breathing, confusion, fainting, a stiff neck or bleeding.`);
  } else {
    steps.push('Rest, drink plenty of fluids and eat light meals.');
    steps.push('A pharmacist can suggest suitable over-the-counter relief for your symptoms.');
    steps.push('See a doctor if you are no better in 3 days, if symptoms get worse, or if you are unsure.');
    steps.push('Get emergency help straight away for chest pain, trouble breathing, confusion, fainting or heavy bleeding.');
  }
  if (/\bdiarrh?o?ea|\bloose (motions?|stools?)|\bvomit/i.test(text)) steps.splice(1, 0, 'Sip oral rehydration solution (ORS) or water often to replace lost fluids.');
  if (/\bfever/i.test(text)) steps.splice(1, 0, 'Keep track of your temperature twice a day so you can tell a doctor how it has changed.');
  if (concern) steps.push(SUPPORT_LINE);

  const summary = level === 'urgent'
    ? `You described ${list(reasons)}. It's worth having a doctor check you soon. If it is severe, sudden or getting worse, treat it as an emergency.`
    : conditions.length
      ? `From what you've described, this sounds like something that often gets better with self-care, but keep an eye on it.`
      : cannotRead(text)
        ? `GeoSick can only read English, plus a few emergency words in Hindi and Telugu, so it could not check this. If it may be serious, call ${EMERGENCY_NUMBERS}.`
        : `GeoSick couldn't match your description to a common pattern, so it can't tell how serious this is. If it is severe, sudden or getting worse, call ${EMERGENCY_NUMBERS}.`;
  return {
    summary,
    triageRecommendation: level === 'urgent'
      ? `Consult a doctor within the next 24 hours because of ${list(reasons)}.`
      : unknown
        ? 'GeoSick could not work out how serious this is. Consult a doctor or pharmacist, and get emergency help if it is severe, sudden or getting worse.'
        : 'Self-care at home is usually enough for symptoms like these. See a doctor if they last more than a few days or get worse.',
    potentialConditions: conditions,
    nextSteps: [...new Set(steps)],
    disclaimer: DISCLAIMER,
  };
}
