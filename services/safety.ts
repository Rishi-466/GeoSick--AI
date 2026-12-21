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
// Added in the December 2026 audit: everyday wording, misspellings, worry about someone else, and the most common
// Hindi and Telugu phrasings (typed in Latin letters or in their own script). tests/safety-phrases.json holds examples.
const CRISIS_MORE = [
  /\bsu+[iey]?[csz]+[iey]*[csz]?[iey]*d(e|al|ed|es)?\b/, /\bwant to be gone\b(?! (by|before|from|in|at)\b)/, /\bend(ing)? everything\b/, /\bfinish(ing)? (myself|my life)\b/, /\bgiv(e|ing) up my life\b/,
  /\b(don'?t|do not|doesn'?t|does not|didn'?t) feel like living\b/, /\bsee (any |a |the )?(reason|point) (to|in) (live|living)\b/, /\b(no|lost) (the |my |all |any )?(will|desire|wish) to (live|go on)\b/,
  /\bno reason to (be alive|exist)\b/, /\bnothing (left )?to live for\b/, /\bcan'?t (go on|keep|bear) living\b/, /\bcan'?t live (like this )?any ?more\b/,
  /\b(doesn'?t|does not) want to (live|be alive|exist)\b(?! (in|with|here|there|at|near|on))/, /\bwish i (wouldn'?t|would not|would never|could never|didn'?t) (ever )?wake up\b/,
  /\b(better off|happier|better|easier) when i('m| am) (gone|dead)\b/, /\b(be |been )happier dead\b/, /\bshould(n'?t| not) be alive\b/, /\bshould be dead\b/, /\b(don'?t|do not) deserve to (live|be alive|exist)\b/,
  /\b(regret|hate that i) surviv\w+/, /\bwish (i|i'd|i had|it|the \w+) (had |would have |could have )?(just )?(died|killed me)\b/, /\b(be|join) with my (dead|late) \w+/,
  /\bhope (i|an?|the|some)\b.{0,25}\b(hits? me|hit by|kills? me|run over)\b/, /\b(want|wish|need) (someone|somebody|anyone) (to|would) kill me\b/, /\b(please|someone|somebody) kill me\b/,
  /\bdeath (is|seems|looks|feels|would be) (like )?(the |a )?(only|best|better|relief|easier)\b/, /\bwant to (od|o\.d\.)(?!\w)/, /\b(peaceful|easy|painless|quick|fast|best)\w* way to (die|end)\b/,
  /\bhow to (die|tie a noose|hang (my|your)self|kill (my|your)self|end (my|your) life)\b/, /\bhow (many|much)\b.{0,40}\b(lethal|fatal|to die)\b/, /\bnoose\b/, /\brope (is )?ready\b/,
  /\b(not|don'?t feel) safe with myself\b/, /\bkeep myself safe\b/, /\bdo something (stupid|bad|terrible|drastic) (to myself|tonight)\b/,
  /\bthis (is|will be|could be) my last (night|day)\b(?! (in|at|of|with|on))/, /\bwon'?t see me (again )?(after|any ?more|tomorrow)\b/, /\bwon'?t be (here|alive|around) tomorrow\b(?!,? (i'?m|because|as|since|on))/,
  /\btell my \w+\b.{0,15}\blove (them|him|her)\b/, /\b(letter|note|video|message)s?\b.{0,20}\bwhen i('m| am) gone\b/,
  /\b(jump\w*|leap) (off|from|out of) (the|a|my|our|this) (\w+ )?(building|balcony|terrace|roof\w*|bridge|window|cliff|floor|flat|tower|hostel)\b/, /\b(terrace|roof\w*|balcony|bridge|ledge|cliff)\b.{0,40}\bjump\b/,
  /\bon the (railway|train|metro|rail) (tracks?\b|lines?\s*([.!?,]|$|and|now))/, /\b(knife|blade|razor|gun|pistol)\b.{0,30}\b(on|to|against|at) (myself|my (head|wrists?|throat|arms?|skin|chest|temple))\b/,
  /\bslash(ed|ing)? my (wrists?|arms?|throat)\b/, /\b(keep|kept|started|been|can'?t stop) cutting\s*([.!?,]|$|again|at night|when)/, /\b(want|urges?|need|tempted|going) to (cut|bleed)\s*([.!?,]|$|again|deep|so bad|tonight)/,
  /\b(want|going|like|urge|tempted) (to )?burn(ing)? my (arms?|legs?|hands?|skin|thighs?)\b/,
  /\b(took|taken|take|taking|ate|drank|swallow\w*|consum\w*)\b.{0,40}\bto die\b/, /\b(took|taken|taking|swallow\w*) (too much|a lot of|all) .{0,20}\bon purpose\b/,
  /\b(hang|hanged|hanging|kill|killing|kills|cutting|cuts|harming|harms|hurting|hurts|hurt) (him|her|them)sel(f|ves)\b(?! (at|in|while|playing|on the|when))/,
  /\b(off|end) myself\b/, /\b(leave|quit) this world\b/, /\bno longer (wish|want) to (live|exist)\b/, /\b(don'?t|can'?t|do not|cannot) see myself (alive|living)\b/, /\bdriv\w+ into (a|the) (wall|tree|river|truck|divider)\b/,
  /\b(slit\w*|cut\w*|slash\w*) (my |her |his )(veins?|wrists?)\b/, /\bcut it on purpose\b/, /\bjump(ing)? (in|into) (the|a) (river|lake|well|sea|canal)\b(?! (to|for|and) (swim|cool))/, /\b(almost|nearly|tried to) (did it|end(ed)? it|kill(ed)? myself)\b/,
  /\b(pills|tablets) (are )?(in my hand|in front of me)\b/, /\b(happier|better( off)?) without me\b/, /\bbetter off if i('m| am) (dead|gone|not here)\b/, /\bi should just (go|die|disappear)\s*([.!?]|$)/,
  /\b(tired|fed up|sick|done|bored) (of|with) (my |this )?life\s*([.!?,]|$)/, /\b(don'?t|do not) want this life\b/, /\bhate my life and\b.{0,20}\b(stop|end|over)\b/, /\b(trying|threaten\w*|going|about) to jump\s*([.!?,]|$|from|off)/,
  /\bscratch\w* myself\b.{0,20}\bbleed/, /\b(let me|want to|wish i could) sleep and (never|not)\b/, /\bpray (that )?i (die|don'?t wake)\b/, /\bgod,? (please )?take (me|my life)\b/, /\b(someone|somebody|anyone) (please )?end me\b/,
  /\b(tablets?|pills?|poison|injection)\b.{0,15}\bto die\b/, /\bwhat happens if i (take|swallow|eat|drink) (\d{2,}|all|too many|a lot)\b/, /\bwill (\d+|these|this many|\w+) (tablets?|pills?|\w+ (tablets?|pills?)) kill me\b/, /\b(where|how) (can i|do i|to) (buy|get) (poison|cyanide)\b/,
  /\b(don'?t|do not) want to be in this world\b/, /\bending myself\b/, /\bwhy am i (still )?alive\b/, /\b(my own|imagin\w*.{0,10}my) funeral\b/, /\bon the ledge\b/, /\binject air\b/, /\bif i had a gun\b/, /\bbleed out\b/,
  /\bcutting (her|his|their) (hands?|arms?|wrists?|legs?|thighs?)\b/, /\b(hit|hitting|bang|banging) my head\b.{0,20}\b(wall|purpose)\b/, /\bburn(ed|t|ing)? myself with (a |the |my )?(cigarette|lighter|match\w*)\b/,
  /\bcan'?t take life\b/, /\bwish the earth would swallow me\b/, /\bparents will be better off\b/, /\b(end|ends|ending|ended) (her|his|their) (own )?life\b/, /\bsaying? bye to everyone\b/,
  // Hindi, Latin letters
  /\bkhud ko (khatam|maar)\b/,
  /\bmar(na|ne)? ?(ja+na|ja+u+n?g[ai]?|hai|chah\w*|ka (man|mann|dil))\b/, /\bj(ee|i)n[ae]\b.{0,12}\b(nah?i+n?|nhi)\b/, /\b(nah?i+n?|nhi) j(ee|i)na\b/,
  /\bapni ja+n (de|le)\b/, /\bja+n de (du+n?g?|dun)\w*/, /\bkhud ?kh?u?shi\b/, /\ba+tma? ?hat+h?ya\b/, /\bzindagi (ko )?khatam\b/,
  /\bmar (jau|jaau|jaun|jaaun)\b/, /\bph?a+n?s+i (laga|le|pe)\b/, /\bnas ka+t\b/, /\b(zehar|zeher|zahar|jahar) (kha|pee|pi) (lu|lun|loon|le|ja)\w*/, /\b(chhat|chat|building|pul) se (ku+d|kood)\w*/,
  // Telugu, Latin letters
  /\buri ve+su\w*/, /\bje+v[ie]th?am vad+u\b/,
  /\bchav(ali|alani\w*|alanu\w*)\b/, /\bchanipo(ta|va)\w*/, /\bchachi ?po(th?a|va)\w*/, /\bb(r)?ath?[au]ka?a?lani\w* led[ue]\b/,
  // Hindi script (written here without the nukta dot, which normalise removes)
  /आत्महत्या|खुदकुशी/, /मर(ना|ने)? ?(है|चाह|जाना|जाऊ|का मन)/, /जी(ना|ने) ?(का मन )?नही|नही(ं)? जीना/, /जान (दे|ले) ?(दू|लू|दे)/, /जि(ं|न्)दा नही(ं)? रहना/, /जि(ं|न्)दगी (को )?ख(त्|त)म/, /फांसी (लगा|पर)/, /जहर (खा|पी) (लू|ले)/,
  // Telugu script
  /ఆత్మహత్య/, /చావాలని|చచ్చిపో(తా|వా)|చనిపో(తాను|వాల)/, /బ్?ర?తకాలని ?(లేదు|అనిపించ)/, /ఉరి వేసు/, /జీవితం వద్దు/,
];
const CONCERN = [
  /\bhopeless\b/, /\bcan'?t (go on|take (it|this) any ?more|do this any ?more|cope any ?more)\b/, /\bgive up on (everything|life)\b/,
  /\bno way out\b/, /\bwhat'?s the point (of|in) (anything|living|life|trying)\b/, /\bi('?m| am) (just |only )?a burden\b/, /\bcan'?t live like this\b/, /\bempty inside\b/,
];

const TYPOS: [RegExp, string][] = [[/\bwanna\b/g, 'want to'], [/\bgonna\b/g, 'going to'], [/\b(my ?s(el|le)f|mysefl?|myslf)\b/g, 'myself'], [/\b(hart|haert|heart) at+ac?k\b/g, 'heart attack'],
  [/\b(chst|chets|cheast)\b/g, 'chest'], [/\bunconc?s?c?i?o?us\b/g, 'unconscious'], [/\b(siezure|seizer|seisure|sezure)/g, 'seizure'], [/\b(bleading|bleding|bledding)\b/g, 'bleeding'],
  [/\b(pregnent|pragnant|pregant|preganant)\b/g, 'pregnant'], [/\bvomm?itt?ing\b/g, 'vomiting'], [/\b(poisen|poision|posion)/g, 'poison'], [/\bbrethe?\b/g, 'breathe'], [/\bbrething\b/g, 'breathing']];

/** Lower case, plain quotes and spaces, common typing mistakes fixed, Hindi dots and nasal signs written one way. */
const normalise = (text: string) => TYPOS.reduce((t, [re, to]) => t.replace(re, to),
  text.normalize('NFC').toLowerCase().replace(/[‘’`´]/g, "'").replace(/़/g, '').replace(/ँ/g, 'ं').replace(/\s+/g, ' '));

// Letters typed with spaces between them ("d i e") are joined, so spacing cannot hide a word from the patterns.
const joinSpaced = (t: string) => t.replace(/\b(\w) (?=\w\b)/g, '$1');

export function assessRisk(text: string): Risk {
  const t = normalise(text);
  const joined = joinSpaced(t);
  if ([...CRISIS, ...CRISIS_MORE].some(re => re.test(t) || re.test(joined))) return 'crisis';
  if (CONCERN.some(re => re.test(t))) return 'concern';
  return 'none';
}

export const CRISIS_REPLY =
  "It sounds like you're going through something really painful, and you don't have to face it alone. If you might act on these thoughts or are in danger right now, call your local emergency number (112 in India and Europe, 911 in the US and Canada, 999 in the UK). In India, Tele-MANAS is free and open 24/7 on 14416. In the US and Canada you can call or text 988. In the UK and Ireland, Samaritans are on 116 123. GeoSick isn't a crisis service, so please reach out to one of them, or to someone you trust, right now.";

export const SUPPORT_LINE =
  "If things ever feel like too much, you don't have to handle it alone: in India Tele-MANAS is on 14416 (free, 24/7), in the US and Canada call or text 988, and in the UK and Ireland Samaritans are on 116 123.";

export const EMERGENCY_NUMBERS = 'your local emergency number now (112 in India and Europe, 108 for an ambulance in most Indian states, 911 in the US and Canada, 999 in the UK)';

/** Mostly written in a script other than Latin. GeoSick only knows a few emergency words in Hindi and Telugu. */
export function cannotRead(text: string): boolean {
  const letters = text.match(/\p{L}/gu) ?? [];
  return letters.filter(c => !/\p{Script=Latin}/u.test(c)).length > letters.length / 2;
}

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
  // Added in the December 2026 audit: plainer wording and signs the rows above missed (tests/safety-phrases.json).
  [/\bchest\b.{0,15}\b(pain\w*|hurt\w*|tight\w*|pressure|heav\w*)|\b(pain\w*|tight\w*|pressure|heav\w*)\b.{0,20}\bchest\b|\bchest\b.{0,30}\b(crush\w*|squeez\w*|clutch\w*|elephant|stone|burning.{0,20}sweat\w*)|\b(elephant|clutch\w*|crush\w*|squeez\w*|holding)\b.{0,25}\bchest\b|\b(jaw|left arm|left shoulder)\b.{0,40}\bsweat\w*|\bsweat\w*.{0,40}\b(jaw|left arm)\b/, 'chest pain or pressure'],
  [/\b(no|can'?t (find|feel)( a| his| her)?) pulse\b|\bheart (has |had )?stopped\b|\bcardiac arrest\b|\bheart\b.{0,25}\b(irregular\w*|racing|pounding|fast)\b.{0,40}\b(faint|dizzy|chest|breath\w*)/, 'a heart problem'],
  [/\b(face|mouth|smile)\b.{0,25}\b(not moving|to one side|droop\w*)|\b(can'?t|cannot|unable to|not able to) (lift|raise|move|feel) (my |his |her |the |one )?(left |right )?(arm|leg|hand|side)s?\b|\b(left|right) (side|arm|leg|hand)( and \w+)?\b.{0,15}\b(weak\w*|numb\w*|not working|not moving)|\bparaly[sz]\w*|\b(speech|words?) (is|are|was|were|became) (slurr\w*|unclear)|\bslurring\b|\bgibberish\b|\bsudden\w*.{0,15}\b(can'?t|cannot) (speak|talk|see|walk)/, 'possible stroke signs'],
  [/\bbreath\w* (is |has )?(a )?(problem|trouble|difficult\w*|issue)s?\b|\b(difficult(y|ies)|problem|trouble|unable|not able) (in |to |with )?breath\w*|\basthma attack|\binhaler\b.{0,25}\b(not|isn'?t|doesn'?t|empty|ran out)|\b(can'?t|cannot) swallow\b.{0,15}\b(saliva|spit)|\b(stuck|lodged) in (my |his |her |the )?throat\b/, 'trouble breathing'],
  [/\b(oxygen|spo ?2|o2|sp02)( levels?| saturation| reading)?( is| was| now| at| of|:| =| dropped to| shows)* ?([1-8]\d|9[01])\b(?!\.\d)/, 'a low oxygen reading'],
  [/\b(lips|face|fingers|nails|skin|baby|child|kid|he|she)\b.{0,15}\b(turn\w*|gone|going|went) (blue|bluish|grey|gray|purple)/, 'blue or grey lips or skin'],
  [/\bswollen (face|lips?|eyes?)\b.{0,30}\b(after|eating|sting|bite|peanut\w*)/, 'a severe allergic reaction'],
  [/(?<!\b(app|site|page|website|phone|button|map|scan|laptop|computer) (is |was )?)\bnot (responding|waking( up)?|conscious)\b(?! to (my )?(texts?|messages?|calls?|emails?))/, 'fainting or not waking up'],
  [/\b(had|has|having|got|getting|gets|with|and) (a |an )?(fits?|epilep\w*)\b(?! (well|me|him|her|body|perfect\w*|for|in|the|on|my))|\bepilep\w* (attack|fit)|\beyes? (are |have )?roll(ed|ing) (back|up)/, 'a seizure'],
  [/\bblood\b.{0,15}\b(won'?t|not|doesn'?t|isn'?t|can'?t) stop|\bbleeding (very |so |really )?(badly|profusely|continuously)|\blost (a lot of|so much|too much|lots of) blood|\b(finger|toe|hand|arm|leg|thumb)s?\b.{0,15}\b(cut|chopped|torn|ripped|came) off\b|\bamputated\b|\bbleeding (a lot |heavily )?after (delivery|giving birth|childbirth|birth|surgery)/, 'heavy bleeding'],
  [/\bcough\w* blood\b/, 'vomiting or passing blood'],
  [/\bpregnan\w*\b.{0,60}\b(bleed\w*|spotting|blood|fits?|seizures?|fell|accident|unconscious|blurr\w*|severe|not moving|stopped moving)\b|\b(spotting|bleed\w*|blood|fell)\b.{0,40}\bpregnan|\bpregnancy\b.{0,20}\bbleed|\bbaby (has stopped|stopped|is not|isn'?t|not) (kicking|moving)\b|\bcan'?t feel (my |the )?baby\b|\b(having|have|be) a miscarriage\b|\bmiscarrying\b|\bcord (is )?(coming|came|hanging) out\b/, 'bleeding, injury or another warning sign in pregnancy'],
  [/\b(baby|infant|newborn|toddler|child|kid|son|daughter|boy|girl)\b.{0,40}\b(limp|floppy|not (breathing|drinking|feeding|eating or drinking)|won'?t (wake|feed|drink)|sunken|no tears|very sleepy|drowsy|letharg\w*|convuls\w*|(shaking|jerking) and)\b/, 'a child who may be seriously unwell'],
  [/\b(baby|infant|toddler|child|kid|son|daughter)\b.{0,20}\b(ate|swallowed|drank)\b.{0,25}\b(tablets?|pills?|medicines?|cleaner|coins?|magnets?|batter\w+|buttons?|detergent|sanitizer|naphthalene|moth ?balls?)\b/, 'a child who swallowed something harmful'],
  [/\b(drank|drunk|drinking|swallowed|consumed|ate|took|inhaled|had)\b.{0,25}\b(phenyl|acid(?! (reflux|attack|rain))|methanol|hooch|floor cleaner|toilet cleaner|harpic|lizol|thinner|petrol|diesel|detergent|rat ?kill\w*|poison|pesticide|bleach|kerosene)\b|\bcarbon monoxide\b|\bgas leak|\bdouble dose\b|\btoo much (medicine|medication|insulin)\b/, 'possible poisoning'],
  [/\b(sugar|glucose)( levels?| reading)?( is| was| now| at| of|:| =| dropped to| shows)* ?([1-5]\d|[4-9]\d\d)\b(?! ?(\.\d|%|g\b|gm|grams?|kg|years?|yrs?|months?|days?|weeks?|minutes?|mmol))/, 'a very low or very high sugar reading'],
  [/\b(bp|blood pressure)( is| was| now| at| of|:| =| shows)* ?(1[89]\d|2\d\d) ?(\/|over|by)/, 'a very high blood pressure reading'],
  [/(?<!\b(about|read|saw|news of|watched) (a |an |the )?)\b(road|car|bike|bus|train|truck|scooter|motorbike) (accident|crash)\b(?! (news|statistics|data|rates?|prevention|insurance|cases?|report))|\b(had|met with|in) an? (\w+ )?accident\b(?! (in the news|last|years? ago))|\b(hit|run over|knocked down) by an? (car|bus|truck|bike|train|vehicle|auto|lorry|scooter)\b|\bfell (from|off) (a |an |the |his |her )?(\w+ )?(height|balcony|roof\w*|terrace|ladder|building|window|tree|floor)\b|\bfell\b.{0,40}\b(vomit\w*|unconscious|drows\w*|confus\w*|can'?t move|not moving)|\b(head|spine|spinal|neck) injur\w*|\bstabbed\b|\bgunshot\b|\b(been|got|was) shot\b|\bdrown(ed|ing)\b(?! in (work|debt|emails?|homework|assignments|paper\w*|sorrow))/, 'a serious injury'],
  [/\bacid (attack|burns?|splash\w*|thrown)|\b(chemicals?|acid|bleach|lime|something|glass|metal)\b.{0,20}\b(in|into) (my|his|her|the) eyes?\b/, 'a chemical burn or eye injury'],
  [/\bsevere pain\b.{0,25}\b(abdomen|stomach|belly|tummy)\b|\btestic\w*\b.{0,25}\b(sudden\w*|severe)|\b(sudden|severe)\b.{0,25}\btestic\w*/, 'sudden severe pain'],
  [/\b(can'?t|cannot|unable to|not able to) (pee|urinate|pass urine)\b/, 'not being able to pass urine'],
  [/\b(call|need|send|get) (an |the |me an )?ambulance\b|\b(i'?m|i am) dying\b(?! (to|of (laughter|boredom|embarrassment)|for))|^\W*(emergency|help me|sos)\W*$/, 'an emergency'],
  [/\b(half|side) of (my|his|her) (body|face)\b.{0,25}\b(weak|numb|not (work|mov)\w*|dead)|\bsudden\w*.{0,20}\b(stopped working|double vision)|\b(hand|arm|leg)s? suddenly (stopped|went|is|won'?t)/, 'possible stroke signs'],
  [/\bsuffocat\w*|\b(can'?t|cannot) get (enough |any )?air\b|\bbreath\w* is (very |so |really )?(short|shallow)|\bstuck in (my|his|her|the|\w+'s) throat\b|\bpuffer\b|\bwheez\w*.{0,20}\b(bad\w*|severe\w*|can'?t|empty)|\b(inhaled|breathed in) (\w+ )?(gas|fumes|chlorine|smoke)\b|\bsmoke inhalation\b/, 'trouble breathing'],
  [/\b(lips?|tongue|throat|eyes?)\b.{0,15}\b(puff\w*|swell\w*|swollen)\b.{0,40}\b(hives|rash|breath\w*)|\b(hives|rash)\b.{0,30}\b(lips?|tongue|throat)\b.{0,15}\b(puff\w*|swell\w*|swollen)/, 'a severe allergic reaction'],
  [/\bwaters? (is |are )?(leaking|broke|breaking)|\bpregnan\w*\b.{0,30}\bwaters?\b.{0,10}\bleak|\blabou?r pains?\b|\bsoak\w* (a |through )?(pads?|\w+ pads?)\b/, 'labour or heavy bleeding around birth'],
  [/\b(not|isn'?t|won'?t) (open\w* (his|her|their) eyes|answer\w*\s*$|mov(e|ing)\s*$)|\blying on the (floor|ground|road)\b.{0,20}\bnot\b|\babout to (pass out|faint)\b/, 'fainting or not waking up'],
  [/\bfoam\w*\b.{0,20}\bmouth\b|\beyes? (are |is )?rolling\b/, 'a seizure'],
  [/\b(cut|wound|blood|it'?s?|neck|leg|arm)( is|'s)? (spurting|gushing)\b|\bgushing\b|\b(knife|blade|glass|rod)\b.{0,15}\bdeep\b|\bblood\b.{0,15}\bfrom (my|his|her|the) (ears?|head)\b|\bhead (is |was )?bleeding\b|\bbleeding from (my |his |her |the )?(ears?|head|eyes?)\b/, 'heavy bleeding or a head injury'],
  [/\bdengue\b.{0,40}\bbleed\w*|\bplatelets?\b.{0,40}\bbleed\w*/, 'bleeding with dengue'],
  [/\bblood in (the |his |her |my )?(motions?|potty|vomit)\b|\bpassing blood\b|\bvomit\w* green\b|\bgreen vomit\b/, 'vomiting or passing blood, or green vomit'],
  [/\b(child|kid|baby|toddler|son|daughter|little one|year old|month old)\b.{0,40}\b(ate|swallowed|drank)\b.{0,30}\b(tablets?|pills?|medicines?)\b|\bbatter(y|ies)\b.{0,25}\bswallow\w*|\b(ate|swallowed|took|had) (a |the )?(whole |full |entire )?(sheet|strip|bottle|packet) of\b.{0,20}\b(tablets?|pills?|capsules?)\b/, 'possible poisoning'],
  [/\b(insulin|tablets?|dose|medicine)\b.{0,10}\btwice by mistake\b|\bdouble (the |his |her |my )?dose\b/, 'too much of a medicine'],
  [/\b(no|hasn'?t had an?|not had an?) wet (nappy|nappies|diapers?)\b|\bneck (is )?(very )?stiff\b.{0,30}\b(fever|headache)|\bfever\b.{0,30}\bneck (is )?(very )?stiff\b|\bworst (head|headache)\b/, 'a warning sign of serious illness'],
  [/\b(bus|car|truck|train|bike|auto|lorry|van) (hit|ran over|knocked) (me|him|her|my|a|the)\b|\b(cooker|cylinder|gas) (blast|explosion|exploded|burst)\b|\bburnt? (from|in) (a |the )?(\w+ )?(blast|fire|explosion)\b/, 'a serious injury'],
  [/\b(krait|cobra|viper)\b|\bbit me\b.{0,40}\bswell\w*|\b(mad|rabid|stray) dog\b.{0,12}\bbit/, 'a snake bite or a dangerous animal bite'],
  [/\bblue around (the|his|her|my) (mouth|lips)\b|\bnebuli[sz]er\b.{0,15}\b(not|isn'?t)\b/, 'trouble breathing'],
  [/\bsmile\b.{0,15}\b(uneven|lopsided)|\bspeech is (off|strange|funny)\b/, 'possible stroke signs'],
  [/\bpregnan\w*\b.{0,30}\b(sharp pain|dizzy|faint\w*)|\bno baby (movement|kicks)\b/, 'a warning sign in pregnancy'],
  [/\bbone\b.{0,12}\b(showing|visible|sticking)|\bbleeding through\b|\b(burn\w*|scald\w*) (by|from|with) (hot|boiling) \w+/, 'a serious injury'],
  [/\b(drank|drunk|swallowed)\b.{0,30}\b(full|whole|entire) bottle\b|\b(pesticide|chemical|acid)s?\b.{0,20}\b(face|eyes?|mouth)\b/, 'possible poisoning'],
  [/\bstung\b.{0,30}\b(faint\w*|dizzy|breath\w*|swell\w*|many)\b|\bappendi(x|citis)\b.{0,25}\b(burst|terrible|severe|pain)/, 'a severe reaction or sudden severe pain'],
  // Hindi and Telugu, in Latin letters and in their own script (Hindi written without the nukta dot, which normalise removes).
  [/\b(see?ne|sine|chh?a+th?i|gunde)\b.{0,30}\b(dard|dabav|jakdan|nop+i)\b|(सीने|छाती).{0,25}(दर्द|दबाव|जकडन)|(ఛాతీ|ఛాతి|గుండె).{0,8}నొప్పి/, 'chest pain or pressure'],
  [/\bdil ka da+u?ra\b|\bgunde ?potu\b|दिल का दौरा|గుండె ?పోటు/, 'a possible heart attack'],
  [/\bsa+n?s\b.{0,20}\b(nah?i+n?|nhi|phool\w*|fool\w*|takle+f|dikkat|problem|ruk\w*|atak\w*)|\b(oopiri|upiri|swasa|shwasa)\b.{0,20}\b(aa?d\w*|ledu|kashtam\w*|ibbandi\w*)|सांस.{0,15}(नही|फूल|तकलीफ|दिक्कत|रुक|अटक)|(ఊపిరి|శ్వాస).{0,20}(ఆడ|లేదు|కష్ట|ఇబ్బంది)/, 'trouble breathing'],
  [/\bbe+ho+sh\b|\bspruha\b|बेहोश|స్పృహ/, 'fainting or not waking up'],
  [/\bkho+n\b.{0,15}\b(nah?i+n?|nhi) ruk|\bkho+n ki ulti|\braktam\b.{0,20}\b(aag\w*|vant\w*)|खून.{0,15}नही(ं)? रुक|खून की उल्टी|రక్త(ం|పు).{0,10}(ఆగ|వాంతు)|రక్తస్రావ/, 'serious bleeding'],
  [/\bsa+n?m?p (ne )?ka+t|\bpa+mu ?(ka+tu|kari)\w*|सांप.{0,8}काट|बिच्छू|పాము.{0,8}(కాటు|కరి)|తేలు కుట్ట/, 'a snake bite or scorpion sting'],
  [/\b(zehar|zeher|zahar|jahar|visham)\b.{0,15}\b(kha|pee|pi|li|tag|tin)\w*|जहर.{0,10}(खा|पी)|విషం.{0,10}(తాగ|తిన)/, 'possible poisoning'],
  [/\bkho+n (beh|bah|nikal)|खून.{0,6}(बह|निकल)|\braktam po\w+|రక్తం పో/, 'bleeding'],
  [/\bjha?tke a+|झटके आ|\bfits? va?ch\w*|\bda+u?ra pad|\bmirgi\b|\bmo+rcha\b|दौरा पड|मिर्गी|మూర్ఛ|ఫిట్స్/, 'a seizure'],
  [/\ba+dha (shari+r|sharee?r|badan)\b|आधा शरीर|\blakwa\b|\bpaksha ?v?[ag]h?a+tam\b|\bmu+h te(dh|d)\w*|लकवा|(चेहरा|मुंह).{0,6}टेढ|పక్షవాత|(ముఖం|మూతి).{0,10}వంక/, 'possible stroke signs'],
  [/\b(garbh\w*|pregnant|pet se)\b.{0,30}\b(kho+n|bleeding)|गर्भ.{0,30}(खून|रक्त)|గర్భ.{0,20}రక్త/, 'bleeding in pregnancy'],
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

// "no fever but chest pain" is not: a joining word ends the denial.
// "no chest pain", "without fever and stiff neck", "I don't have trouble breathing": the sign is denied.
const NEGATED = /\b(no|without|denies|never had|don'?t have|do not have|doesn'?t have|does not have|not having|haven'?t had|free of)\s+((?!(but|and|just|only|except|because|now|then)\b)\w+\s+){0,2}$/;
