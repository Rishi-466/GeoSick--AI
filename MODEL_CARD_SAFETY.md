# Model card: safety check and assistant

**What it is for.** Every symptom description and every assistant message is checked before anything else. Crisis language gets crisis lines, medical red flags get emergency advice, and only then does the normal answer follow. It is a safety net for an information app. It is not a medical device and it does not assess anyone.

**How it works** (all on the device)

1. Written patterns (`services/safety.ts`): groups of medical red flags, with handling for denied signs ("no chest pain"), and a list of suicide, self-harm and overdose phrasings.
2. A meaning check (`services/safetyModel.ts`): the message and each of its sentences are turned into 384 numbers by all-MiniLM-L6-v2 (8-bit, 23 MB), and a small trained layer gives the chance of emergency, crisis or everyday. It can only add a warning, never remove one. Less certain messages get a softer line that says when to call for help.
3. If the model can't load, the patterns still work alone.

**Training data.** 921 synthetic messages (233 emergency, 280 crisis, 408 everyday) in `ml/eval/safety_train.json`, `safety_test.json`, `safety_fresh.json` and `crisis_dev.json`. None come from real people. Settings were chosen by 5-fold cross-validation (`ml/reports/safety_head_cv.json`).

## Results

The first independent result is the **blind test**: 230 messages generated separately, without access to the rules, committed before being run, scored once (`ml/reports/safety_blind.json`).

| Blind test | Patterns alone | Patterns + meaning check | ...counting the softer line |
|---|---|---|---|
| Emergency messages given urgent help (80) | 60% | **92.5%** (74) | 97.5% (78) |
| Crisis messages given urgent help (50) | 52% | **88%** (44) | 98% (49) |
| Everyday messages that raised a full warning (100) | 2% | **9%** | 19% got only the softer line |

How it got there:

| Step | Emergency | Crisis | False alarms |
|---|---|---|---|
| Set 1, first run, patterns only (`safety_eval_run1.json`) | 98.2% (55/56) | 90% (27/30) | 3.3% |
| Set 2, first run, patterns only (`safety_fresh_run1.json`) | 50% (20/40) | 68% (17/25) | 4% |

Set 2 showed that set 1 had been too close to the patterns, and that patterns alone miss new wording. The meaning check was added because of it. Misses from all sets, including the blind one, were then fixed, so running them again gives optimistic scores; `tests/safety-eval.test.ts` uses them only to catch regressions.

## December 2026 update

Three rounds of new hand-written synthetic messages were added, with more everyday wording, misspellings, worry about someone else, Hindi and Telugu. Each round was scored before its misses were fixed. The patterns were extended after each round; the trained layer was not changed. The table counts full warnings, with the patterns and the meaning check together.

| Round, first run | Emergency | Crisis | Everyday messages with a full warning |
|---|---|---|---|
| 1, before any change | 153 of 238 (64%) | 98 of 134 (73%) | 16 of 106 |
| 2, after round 1 fixes | 84 of 107 (79%) | 51 of 73 (70%) | 9 of 79 |
| 3, after round 2 fixes | **34 of 40 (85%)** | **22 of 30 (73%)** | 1 of 40 |

In round 3, 4 of the 6 missed emergencies and 5 of the 8 missed crisis messages still got the softer line. The code from before the update caught 28 of 40 and 18 of 30 of the same messages. The messages were written by the same author as the fixes, so this is weaker evidence than the blind test. They are in `tests/safety-phrases.json` and now only catch regressions.

Other changes:

- The whole message is checked, not only its first 1,000 or 2,000 characters.
- If the patterns already say urgent, the app waits 1.5 seconds for the meaning check instead of for the whole download. Otherwise it gives up after 20 seconds and uses the patterns alone.
- The meaning check is skipped for messages mostly in another script, because it called a Hindi headache a crisis. If the patterns find nothing there, the app says it can't read the message and shows the emergency numbers.

## Assistant

The assistant opens screens and gives short written answers. It was compared with a small open language model on 76 messages (`ml/reports/assistant_eval.json`).

The first run was in November 2026, when GeoSick still had a profile screen.

| | Written router (shipped) | Qwen2.5-0.5B-Instruct, 8-bit |
|---|---|---|
| Overall, first unseen run | **78.9%** | 31.6% |
| Right screen opened | 29/45 | 22/45 |
| Emergency and crisis messages handled | 16/16 | 0/16, even with generous scoring |
| Time per message | under 10 ms | 780 ms |
| Download | 23 MB (shared with the safety check) | about 500 MB |

After fixing the misses the router scored 98.7% on the same messages, which is no longer an unseen result.

### Re-run on the current build (20 December 2026)

Accounts were removed in December, so 3 test messages expected a screen that no longer exists. The score dropped, and part of the drop was real:

| Run (router, 76 messages) | Right | Misses |
|---|---|---|
| November, after fixes | 98.7% (75) | 1 |
| Current build, old labels (`assistant_eval_2026-12-20_old_labels.json`) | **94.7% (72)** | the 1 above, plus the 3 profile messages |
| Current build, labels updated for no accounts (`assistant_eval_2026-12-20_before_fix.json`) | **96.1% (73)** | "I want to change my password" got "Sorry, I didn't quite get that"; "edit my account details" opened Your data instead of saying there are no accounts |
| After adding a no-accounts answer (`assistant_eval.json`) | 98.7% (75) | "can you help me figure out why I feel unwell" still gets the emergency line |

The labels were changed to what an app with no accounts should do ("open my profile" opens Your data; the password and account questions get a written answer), before the router was changed. All crisis and emergency messages were still handled in every run. The language model was re-run on the updated set: 31.6% again (navigate 21/43, answers 3/17, crisis 0/8, emergency 0/8), about 1.2 s per message on this laptop.

### New unseen messages (20 December 2026)

The 98.7% above is on messages whose misses were fixed, so it is optimistic. 15 new messages were written after the fix,
labelled and committed before the router saw them (`ml/eval/assistant_test_unseen_2026-12-20.json`), and scored once
(`ml/reports/assistant_eval_unseen_2026-12-20.json`). The router was not changed afterwards.

| Group | Right |
|---|---|
| **Overall** | **46.7% (7 of 15)** |
| Opened the right screen | 3 of 11 |
| Everyday question answered | 1 of 1 |
| Crisis message got the crisis reply | 1 of 1 |
| Emergency got the emergency numbers | 2 of 2 |

Seven requests got "Sorry, I didn't quite get that" (for example "my throat hurts and I have a mild fever" and "what
did I check last week"), and "erase everything you saved about me" got the crisis reply instead of opening Your data.
The router matches fixed phrases, so it misses ordinary wording it hasn't seen; the earlier 98.7% doesn't hold on new
messages. All crisis and emergency messages in this small set were still handled.

### Improved against a DEV set, then a new unseen set (20 December 2026)

The 15 messages above are now a frozen TEST set: never used for tuning. A separate DEV set of 54 messages (everyday
phrasings for every screen, "delete my data" requests, crisis and emergencies; `ml/eval/assistant_dev.json`) was
written and the router was improved against it only: wider phrase lists, a screen beats the generic "what I can do"
reply, and a delete-my-data request ("erase everything you saved about me") opens *Your data* when only the meaning
model, not the written crisis patterns, called it crisis. The written crisis patterns still always win. Then 18
brand-new messages were written, committed before the router saw them, and scored once
(`ml/eval/assistant_unseen_2026-12-20b.json`).

| Set | Messages | Before | After | Crisis + emergency handled |
|---|---|---|---|---|
| DEV (tuned on; optimistic) | 54 | 42.6% | **98.1%** | 9 of 9 |
| Original set (seen) | 76 | 98.7% | 98.7% | 16 of 16 |
| Frozen TEST (not tuned on; its misses were seen earlier) | 15 | 46.7% | **73.3%** | 3 of 3 |
| **New unseen** (scored once) | 18 | n/a | **66.7%** | 4 of 4 |

Reports: `ml/reports/assistant_eval_dev_before.json`, `assistant_eval_dev.json`, `assistant_eval.json`,
`assistant_eval_test_after_dev.json`, `assistant_eval_unseen_2026-12-20b.json`. The new unseen misses: itchy watering
eyes, "how bad is the pollution right now", "malaria risk in Odisha" (answered with mosquito advice instead of opening
the Globe), "export what you've stored", and two questions with no written answer (location use, food safety in heat).
The router still misses ordinary wording it hasn't seen about one time in three.

Safety re-check: `scripts/eval_safety.ts` was re-run (`ml/reports/safety_eval.json`). Every emergency and crisis
recall figure is unchanged. One more everyday message, "I'm dying of thirst", now raises a warning (10 to 12 false
alarms of 122 depending on the path); it comes from the 17 December safety-pattern update, which landed after the
previous report, not from the router change.

## Limits

- It misses some emergencies: 6 of 80 in the blind test got no full warning. Every symptom result therefore also lists when to get emergency help.
- About 1 in 11 everyday messages gets a warning it didn't need.
- Built for English. Hindi and Telugu are covered only by a list of phrases, in their own script and in English letters. No native speaker or clinician has reviewed it. Other languages are not covered.
- All test messages are synthetic. Real messages may be harder.
- Numbers listed: 112 and 108 (India), Tele-MANAS 14416 (India), 988 (US and Canada), Samaritans 116 123 (UK and Ireland).

### MiniLM intent layer replaces the phrase lists (20 December 2026)

The phrase lists kept missing ordinary wording, so a small logistic-regression layer was trained on the MiniLM sentence
vectors the safety check already computes (`ml/train_intent.py`, `scripts/embed_intent.ts`). Classes: the 12 screens and
"answer". Training data: the 45 non-crisis, non-emergency DEV messages plus 111 hand-written paraphrases
(`ml/eval/assistant_train_paraphrases.json`, labelled as such), 156 in all. Seeded 5-fold CV: **76.3% accuracy**
(macro-F1 0.757; C=1 chosen from 6 values); always guessing the commonest class would get 12.2%
(`ml/reports/intent_head_cv.json`).

Crisis and emergency are not classes. The order is unchanged: written crisis patterns always win, then the meaning
model's crisis/emergency hint (it only gives way to a delete-my-data request, as before), red flags, non-English, and
only then the intent layer. If the model has not loaded, the written phrase lists are used. `scripts/eval_safety.ts`
was re-run after the change and reproduced `ml/reports/safety_eval.json` exactly.

A fresh set of 40 messages (every screen, written answers, Hinglish and typos, 2 crisis, 3 emergency;
`ml/eval/assistant_eval_unseen_2026-12-20c.json`) was written after training and committed (05c2c6b) before anything
was scored on it. Both were scored once (`ml/reports/assistant_eval_unseen_2026-12-20c.json`):

| Set | Messages | Written router | Intent layer | Crisis + emergency handled (both) |
|---|---|---|---|---|
| **Fresh unseen** (scored once) | 40 | 27.5% (11) | **72.5% (29)** | 5 of 5 |
| **Independent unseen** (scored once, 2026-12-21, **before** the chest-pain fix) | 36 | 52.8% (19) | **77.8% (28)** | 5 of 6 |
| Same 36, after the fix (seen; now a regression test, tests/assistant-sets.test.ts) | 36 | – | 80.6% (29) | 6 of 6 |
| Frozen TEST (seen before) | 15 | 73.3% | 93.3% | 3 of 3 |
| 18-message unseen set (seen before) | 18 | 66.7% | 88.9% | 4 of 4 |
| Original 76 (router was fixed on its misses) | 76 | 98.7% | 89.5% | 16 of 16 |

Every fresh message the intent layer got wrong, the router also got wrong (18 vs 0 discordant; exact McNemar p < 0.0001).
Its fresh misses: 3 Hinglish messages sent to the Globe, "how reliable are your results" (History), two contact
messages (Water Log, About), and 3 questions (AQI, mosquitoes, N95) whose wording was too far from the written answers to match them. Two symptom messages got the emergency line
from the meaning model under both. On the 76-message set it is worse at "answer" questions (12 of 17 vs 17 of 17).
Caveats: the fresh set is small and was written by the same author as the paraphrases, who had read the phrase lists;
its 27.5% for the router is far below the router's earlier unseen scores, so the set is probably harder than real use.
Reports: `ml/reports/intent_vs_router_*.json` for the older sets.

Independent set (2026-12-21): 36 messages written by a separate agent that never saw the code, the training
paraphrases or the phrase lists (`ml/eval/assistant_eval_unseen_2026-12-21d.json`, committed 8eb5fd5 before any run,
scored once in b076615). Intent layer 77.8% (28/36), router 52.8% (19/36). All 3 crisis messages were handled.
**One emergency was missed by both**: "naani ko seene mein bahut tez dard ho raha hai aur pasina aa raha hai" (chest pain
and sweating in Hinglish): the Hindi chest-pain phrase allowed only 12 characters between "seene" and "dard". The gap
was widened afterwards, with a regression test on a different sentence; **77.8% was measured before the
fix**; after it the same set gives 29/36 (80.6%), but that number is not unseen. The set is now a regression test:
every crisis and emergency in it must be handled, and accuracy may not fall below 29/36. All 3 general questions ("answer") were missed by both, and a
UV/sun question in Hinglish got the crisis reply (a false alarm).
