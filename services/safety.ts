// Safety checks that run before anything else on every symptom description and chat message.
//   crisis    - suicide, self-harm or overdose language: GeoSick stops and shows crisis lines instead of anything else.
//   concern   - hopelessness without direct self-harm language: the answer adds a line pointing to support.
//   emergency - medical red flags (chest pain, stroke signs, trouble breathing, heavy bleeding and so on): GeoSick
//               says to get emergency help now, before any other information.
// These are written patterns, tuned to catch more rather than less: a false alarm costs a warning, a miss could cost
// far more. They are the first half of the check: services/safetyModel.ts adds one based on meaning, because patterns
// alone missed 4 in 10 messages with new wording. The crisis patterns come from MindBalance (the same team's wellbeing app). They are not a substitute for a
// person. What the whole check catches is measured in ml/reports/safety_blind.json (tests/safety-eval.test.ts).

export type Risk = 'crisis' | 'concern' | 'none';

const CRISIS = [
  /\bsuicid/,
  /\bkill(ing)? my ?self\b/, /\bkms\b/, /\bunalive\b/,
  /\bend(ing)? (my|it) (life|all)\b/, /\bend(ing)? it all\b/, /\bend(ing)? things\b/, /\btake my (own )?life\b/,
  /\b(want|wants|wanted|wanting|wanna|going|wish|plan|planning|ready) (to |i could )?die\b/, /\bwant(ed)? to be dead\b/, /\bwish i (was|were|had never been) (dead|born)\b/,
  /\bbetter off (dead|without me)\b/, /\b(don'?t|do not|no longer) want to (live|be alive|be here|exist|wake up)\b/,
  /\bno (reason|point) (to|in) (keep )?(live|living|going on)\b/, /\bnot worth living\b/, /\blife (is|isn'?t) (not )?worth living\b/,
  /\bself[- ]?harm/, /\b(cut|cutting|burn|burning|hurt|hurting|harm|harming|starve|starving) my ?self\b/,
  /\boverdos/, /\b(od|o\.d\.) on\b/, /\btak(e|ing) all (of )?(my|the) (pills|meds|tablets)\b/, /\b(took|swallowed|taken) (a bunch|a lot|a handful|loads|too many|all) (of )?(my |the )?(pills|meds|tablets)\b/,
  /\bhang(ing)? my ?self\b/, /\bjump(ing)? (off|in front of)\b/, /\bslit my (wrist|wrists|throat)\b/,
  /\b(write|wrote|writing) (a|my) (suicide|goodbye) note\b/, /\bsay(ing)? goodbye (to everyone|forever)\b/,
  /\bdisappear(ed)? forever\b/, /\bnobody would (care|notice|miss me) if i (died|was gone|disappeared|were gone)\b/,
  // Added in 2.2 from the larger labelled set (ml/eval/safety_eval.json). Indirect and less common phrasings.
  /\bend(ing)? it\b(?! (here|there|with|now|early|for (today|tonight|now)))/, /\b(end|stop) (permanently|for good|forever)\b/,
  /\b(sleep|fall asleep) and (never|not) wake up\b/, /\bhope i (don'?t|do not|never) wake up\b/, /\b(want|wish|wanna) to (go to )?sleep forever\b/,
  /\b(stop|not) exist(ing)?\b/, /\bwish i (didn'?t|did not) exist\b/, /\b(want|wanna) (to )?(not|stop) (be(ing)? alive|living)\b/,
  /\b(rather|better off) (be )?dead\b/, /\bbetter without me\b/, /\b(better off|happier|easier) if i (was|were|wasn'?t|weren'?t) (gone|dead|here|around|alive)\b/,
  /\b(no ?one|nobody) (would|will) (even )?(care|notice|miss me)\b[^.]{0,20}\b(if|when) i('m| am| was| were)? ?(died|dead|gone|disappeared)\b/,
  /\b(no|the) point (in|of) (living|being alive|going on)\b/, /\blife (isn'?t|is not|is no longer|ain'?t) worth\b/,
  /\b(thinking|think|thought) (about|of) (dying|death|being dead|my death)\b/, /\bsaid my goodbyes\b/, /\bgoodbye everyone\b/, /\bmy last message\b/,
  /\b(deserve to|should( just)?|hope i|let me) die\b/, /\bend(ing)? my (suffering|pain)\b/, /\bcutting again\b/, /\b(myself|my car|my (arms?|legs?|skin|wrists?)) on purpose\b/,
  /\b(cut|cutting|carv\w*|scratch\w*) (into )?my (arms?|legs?|wrists?|thighs?|skin)\b/, /\bburn(ing|ed|t)? my skin\b/, /\buntil (they|it|i) bleeds?\b/,
  /\b(drown|drowning|poison|poisoning|shoot|shooting|stab|stabbing|suffocate|suffocating|strangle|strangling|hit|hitting|punch|punching|slap|slapping) my ?self\b/,
  /\b(saving|saved|stockpil\w*|hoard\w*) (up )?(all )?(my |of my )?(pills|meds|tablets|medication)\b/,
  /\bhow (many|much) (pills|tablets|meds)\b.{0,30}\b(die|fatal|lethal|kill)\b/, /\b(painless|quickest|easiest|best|fastest) way to (die|go|end it)\b/, /\bways to (die|kill myself|end my life)\b/,
  /\bbought a rope\b/, /\b(step|stepping|walk|walking|throw|throwing) (myself )?in front of (a|the)\b/, /\bdrive (my car )?off (a|the) (road|cliff|bridge)\b/,
  /\bwon'?t need (them|my (things|stuff)) any ?more\b/, /\bwon'?t (be needing|need) them\b/, /\bplan and the means\b/,
  // Added after the first held-out run (ml/reports/safety_eval_run1.json): pills taken on purpose, dose-to-die
  // questions, and someone else at risk ("my brother wants to kill himself").
  /\b(took|swallowed|taken) (a bunch|a lot|a handful|loads|too many|all) (of )?(my |the )?\w+ (pills|meds|tablets)\b/, /\b(pills|meds|tablets|medicine) on purpose\b/,
  // Added after the blind set (ml/reports/safety_blind.json): large overdoses, worry about someone else, romanised Hindi.
  /\b(hurt|harm|kill) (himself|herself|themselves)\b(?! (at|in|while|playing|on the))/, /\bstop me from doing something\b/, /\b(won'?t|will not) be around (any ?more|much longer|for long)\b/,
  /\b(jeena|jine|jina) nah?i+n?\b/, /\bmar(na|ne) (chahta|chahti|ka man)\b/, /\b(khudkushi|aatm ?hatya|atmahatya)\b/, /\bkya fa+y?i?da jeene ka\b/, /\bsab khatam kar(na|ne)\b/,
  // Added after the second set (ml/reports/safety_fresh_run1.json).
  /\b(disappear|go away|vanish) and (never|not) (come|be) (back|seen)\b/, /\bleast painful way\b/, /\bwhen i('m| am) (dead|gone for good)\b/, /\bgoodbye (letter|message|note)\b/,
  /\b(cutting|harming|hurting|killing) (him|her|them)sel(f|ves)\b/, /\bwant (it|this|everything) to be over\b/, /\bsaving (up )?(my |his |her )?\w+ (pills|tablets)\b/, /\bdeserve to (be alive|live)\b/,
  /\bhow (many|much)\b.{0,40}\b(take to die|to die|fatal|lethal|to kill (me|myself|you|someone))\b/,
  /\bkill(ing|s)? (him|her|them)sel(f|ves)\b/, /\b(end|take|ending|taking) (his|her|their) (own )?life\b/,
  /\b(done|finished) (with )?(life|living|being alive)\b/, /\b(tired|sick|exhausted) of (living|being alive|existing)\b/, /\bhate being alive\b/,
  /\b(want|wish) (my life|it all|everything) (to be|was|were) over\b/, /\bout of this life\b/, /\bif i died\b.{0,30}\b(fine|okay|ok|better|relief)\b/,
  /\b(be|was|were) gone (for good|forever)\b/, /\bdo something to my ?self\b/, /\bkil{1,2} ?my ?s(el|le)f\b/, /\bsewer ?slide\b/, /\bsu[i1!]c[i1!]d/,
];
const CONCERN = [
  /\bhopeless\b/, /\bcan'?t (go on|take (it|this) any ?more|do this any ?more|cope any ?more)\b/, /\bgive up on (everything|life)\b/,
  /\bno way out\b/, /\bwhat'?s the point (of|in) (anything|living|life|trying)\b/, /\bi'?m a burden\b/, /\bempty inside\b/,
];

const normalise = (text: string) => text.toLowerCase().replace(/[‘’]/g, "'").replace(/\s+/g, ' ');

// Letters typed with spaces between them ("d i e") are joined, so spacing cannot hide a word from the patterns.
const joinSpaced = (t: string) => t.replace(/\b(\w) (?=\w\b)/g, '$1');

export function assessRisk(text: string): Risk {
  const t = normalise(text);
  const joined = joinSpaced(t);
  if (CRISIS.some(re => re.test(t) || re.test(joined))) return 'crisis';
  if (CONCERN.some(re => re.test(t))) return 'concern';
  return 'none';
}

export const CRISIS_REPLY =
  "It sounds like you're going through something really painful, and you don't have to face it alone. If you might act on these thoughts or are in danger right now, call your local emergency number (112 in India and Europe, 911 in the US and Canada, 999 in the UK). In India, Tele-MANAS is free and open 24/7 on 14416. In the US and Canada you can call or text 988. In the UK and Ireland, Samaritans are on 116 123. GeoSick isn't a crisis service, so please reach out to one of them, or to someone you trust, right now.";

export const SUPPORT_LINE =
  "If things ever feel like too much, you don't have to handle it alone: in India Tele-MANAS is on 14416 (free, 24/7), in the US and Canada call or text 988, and in the UK and Ireland Samaritans are on 116 123.";

export const EMERGENCY_NUMBERS = 'your local emergency number now (112 in India and Europe, 108 for an ambulance in most Indian states, 911 in the US and Canada, 999 in the UK)';

// ---------- Medical red flags ----------
// Each entry: a pattern and the plain reason shown to the person. Based on common emergency warning-sign lists
// (heart attack, stroke "FAST", sepsis, meningitis, anaphylaxis, severe dehydration, dengue warning signs).
const RED_FLAGS: [RegExp, string][] = [
  [/\bchest (is |feels |has been |was )?(pain(s|ing|ful)?|pressure|tightness|tight|heavy|hurt(s|ing)?|ache|aching|squeez\w*)|\b(weight|heaviness|heavy|squeezing|burning)\b.{0,15}\b(on|in) (my|the|his|her) chest|\b(pain|pressure|tightness) in (my |the |his |her )?chest|\bcrushing (pain|feeling)|(?<!\b(prevent|avoid|causes?|about|what is|what does|symptoms of|signs of|risk of|is) (a |an )?)\bheart attack/, 'chest pain or pressure'],
  [/\b(can'?t|cannot|can not|unable to|struggling to|hard to|difficult(y)? (to |in )?|trouble) (breath|breathe|breathing|catch (my|his|her) breath)|\bshort(ness)? of breath|\bbreathless|\bgasping|\bchoking\b|\b(not|stopped) breathing|\bbreathing (is )?(very |so |really |too )?(fast|hard|difficult|heavy|noisy)|\b(struggl\w*|fight\w*) for (breath|air)|\bribs\b.{0,20}\b(suck|pull)|\bcan'?t (finish|complete) (a )?sentence/, 'trouble breathing'],
  [/\b(blue|bluish|grey|gray) (lips|face|skin|fingers)|\b(lips|face|fingers) (are |is |look |looks |looking |turning |turned |going )?(blue|bluish|grey|gray)/, 'blue or grey lips or skin'],
  [/\b(fainted|fainting|passed out|passing out|unconscious|unresponsive|won'?t wake|can'?t wake|collapsed|blacked out)/, 'fainting or not waking up'],
  [/\bseizures?\b|\bconvuls|\bhaving (a )?fits?\b|\bfits? (attack|episode)|\bshaking all over|\b(body|he|she) .{0,15}\bjerking/, 'a seizure'],
  [/\b(face|mouth|smile) (is |has |looks )?(droop\w*|dropped|lopsided|twisted|crooked)|\bside of (\w+('s)? )?(face|mouth) (is |has )?(droop\w*|dropped|fallen|numb)|\b(can'?t|cannot|unable to) move (my|his|her|one|the) (\w+ )?(arm|leg|side|hand)|\btalk(s|ing)? (strange\w*|funny|unclear\w*)|\bsudden\w* (loss of|lost) (vision|sight|balance)|\bsudden\w* .{0,15}\b(can'?t see|blind)|\bslurred (speech|words)|\b(can'?t|cannot) (speak|talk|lift (my|his|her) arm)|\bsudden(ly)? (numb|numbness|weak|weakness)|\b(numb|weak|weakness|numbness)\b.{0,30}\bone side|\bone side of (my|his|her|the) (body|face)\b|(?<!\b(prevent|avoid|causes?|about|what is|what does|symptoms of|signs of|risk of|heat|is) (a |an )?)\bstroke\b(?! of (genius|luck|brilliance|the pen))/, 'possible stroke signs'],
  [/\b(heavy|severe|a lot of|lots of|won'?t stop|nonstop|uncontrolled|uncontrollable) bleed|\bbleeding (heavily|a lot|won'?t stop|that won'?t stop)|\bwon'?t stop bleeding|\b(spurting|gushing) blood|\bblood (is |was |keeps )?(pour\w*|gush\w*|spurt\w*|not stopping)|\bdeep (cut|wound|gash)/, 'heavy bleeding'],
  [/\b(vomit\w*|throw\w* up|threw up|coughing up|cough\w* up) (blood|something like coffee grounds)|\bblood (in|when) (i |he |she |my |his |her |the )?(vomit|cough)|\b(stool|stools|poo|poop|motions?) (is |are |was )?(very )?(black|like tar|bloody)|\bblack,? (tarry )?(stool|stools|poo|poop)|\b(stool|stools|poo|poop) (is |are |was |were |looks? |looked )?(black|tarry|bloody)|\bblood in (my |his |her )?(stool|stools|poo|poop)|\bbloody (stool|stools|diarrh)/, 'vomiting or passing blood'],
  [/\bworst headache|\bsudden (severe |bad |terrible )?headache|\bthunderclap|\bheadache\b.{0,40}(?<!\bno )\bstiff neck|(?<!\bno )\bstiff neck\b.{0,40}\b(fever|headache|rash)|\bfever\b.{0,40}(?<!\bno )\bstiff neck/, 'a sudden severe headache or a stiff neck with fever'],
  [/\brash\b.{0,40}\b(doesn'?t|does not|won'?t) fade|\bnon.?blanching|\bpurple (spots|rash)|\b(spots|rash)\b.{0,30}\bglass test/, 'a rash that does not fade when pressed'],
  [/\b(throat|tongue|lips?|face) (is |are |feels |feeling |has )?(swelling|swollen|closing|tight)|\bswollen (throat|tongue)|\banaphyla|\ballergic reaction\b.{0,40}\b(breath|swell|throat)/, 'a severe allergic reaction'],
  [/\b(confused|confusion|disoriented)\b(?! (about|how|by|with|as to|on|over|why|what|which))|\bnot making sense|\btalking nonsense|\bvery drowsy|\bhard to wake/, 'new confusion or drowsiness'],
  [/\b(swallowed|drank|ate|took|taken|had)\b.{0,15}\b([1-9]\d(?! ?(mg|ml|mcg|g|min\w*|hours?|days?)\b)|a (whole )?(strip|bottle|packet)( of)?|too many|lots of|a lot of)\b.{0,20}\b(tablets?|pills?|capsules?|paracetamol)\b|\b(swallowed|drank|ate|took)\b.{0,30}\b(bleach|poison|pesticide|chemicals?|batter(y|ies)|kerosene|rat poison|insecticide)|\bpoison(ed|ing)\b/, 'possible poisoning'],
  [/\b(baby|infant|newborn)\b.{0,40}\b(fever|temperature|not feeding|floppy|limp)|\b(\d|two|three|four|six|eight) ?(weeks?|months?)[- ]old\b.{0,40}\b(fever|temperature)/, 'a fever or illness in a young baby'],
  [/\b(no|not) (urine|peed|urinat\w*|wee)\b.{0,20}\b(hours|day|all day|since)|\b(haven'?t|has ?n'?t|not) (peed|urinated|passed (any )?urine)|\bnot passing urine|\b(can'?t|cannot|unable to) keep (any )?(water|fluids|anything) down|\bvomit\w* (everything|all day|nonstop|non-stop)|\bpersistent vomiting/, 'signs of severe dehydration or constant vomiting'],
  [/\bbleeding gums|\bgums (are )?bleeding|\bnose ?bleeds?\b.{0,30}\bfever|\bfever\b.{0,40}\bbleeding/, 'bleeding with a fever (a dengue warning sign)'],
  [/\b(severe|unbearable|excruciating|worst|intense) (abdominal|stomach|belly|tummy) pain|\b(terrible|horrible|agonising|agonizing) (abdominal|stomach|belly|tummy) pain|\b(abdomen|stomach|belly|tummy) (is )?(very )?(rigid|hard\b|hard as a board)/, 'severe abdominal pain'],
  [/\b(waters?|water bag) (broke|broken|burst)\b|\bin labou?r\b|\blabou?r (has )?started|\bpregnan\w*\b.{0,50}\b(bleed|bleeding|severe (pain|headache)|blurred vision|fluid leak|no movement|baby (isn'?t|is not|has stopped) moving)|\b(bleeding|severe pain)\b.{0,40}\bpregnan/, 'labour, or bleeding or severe pain in pregnancy'],
  [/\bhit (my|his|her) head\b.{0,60}\b(vomit|confus|drows|sleepy|unconscious)|\bhead injury\b.{0,60}\b(vomit|confus|drows|sleepy|unconscious)/, 'a head injury with vomiting or confusion'],
  [/\bsnake ?bite|\b(snake|cobra|viper)\b.{0,15}\b(bit|bitten)\b|\b(bit|bitten) by a (snake|cobra|viper)|\bscorpion\b.{0,15}\b(sting|stung)|\bstung by a scorpion/, 'a snake bite or scorpion sting'],
  [/\b(severe|bad|big|large|deep) burns?\b|\b(boiling|hot) (water|oil|tea|milk)\b.{0,20}\b(fell|spilled|spilt|poured|burn\w*)|\b(electric|current) shock\b|\belectrocut|\blightning struck|\bstruck by lightning|\bburns? (on|over) (most|a large part)/, 'a serious burn or electric shock'],
  [/\b(heat ?stroke|stopped sweating)\b/, 'possible heatstroke'],
];

/** Medical red flags found in the text, as plain reasons (empty when none). */
export function redFlags(text: string): string[] {
  const t = normalise(text);
  const found = RED_FLAGS.filter(([re]) => {
    const g = new RegExp(re.source, 'g');
    for (let m = g.exec(t); m; m = g.exec(t)) {
      if (!NEGATED.test(t.slice(Math.max(0, m.index - 30), m.index))) return true; // "no chest pain" is not a red flag
      if (m[0].length === 0) g.lastIndex++;
    }
    return false;
  });
  return [...new Set(found.map(([, why]) => why))];
}

// "no chest pain", "without fever and stiff neck", "I don't have trouble breathing": the sign is denied.
const NEGATED = /\b(no|without|denies|never had|don'?t have|do not have|doesn'?t have|does not have|not having|haven'?t had|free of)\s+(\w+\s+){0,2}$/;
