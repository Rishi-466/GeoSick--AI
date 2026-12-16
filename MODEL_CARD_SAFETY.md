# Model card: safety check and assistant

**What it is for.** Every symptom description and every assistant message is checked before anything else. Crisis language gets crisis lines, medical red flags get emergency advice, and only then does the normal answer follow. It is a safety net for an information app. It is not a medical device and it does not assess anyone.

**How it works** (all on the device)

1. Written patterns (`services/safety.ts`): 22 groups of medical red flags, with handling for denied signs ("no chest pain"), and a list of suicide, self-harm and overdose phrasings.
2. A meaning check (`services/safetyModel.ts`): the message and each of its sentences are turned into 384 numbers by all-MiniLM-L6-v2 (8-bit, 23 MB), and a small trained layer gives the chance of emergency, crisis or everyday. It can only add a warning, never remove one. Less certain messages get a softer line that says when to call for help.
3. If the model can't load, the patterns still work alone.

**Training data.** 921 synthetic messages (233 emergency, 280 crisis, 408 everyday) in `ml/eval/safety_train.json`, `safety_test.json`, `safety_fresh.json` and `crisis_dev.json`. None come from real people. Settings were chosen by 5-fold cross-validation (`ml/reports/safety_head_cv.json`).

## Results

The number to quote is the **blind test**: 230 messages generated separately, without access to the rules, committed before being run, scored once (`ml/reports/safety_blind.json`).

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

## Assistant

The assistant opens screens and gives short written answers. It was compared with a small open language model on 76 messages (`ml/reports/assistant_eval.json`).

| | Written router (shipped) | Qwen2.5-0.5B-Instruct, 8-bit |
|---|---|---|
| Overall, first unseen run | **78.9%** | 31.6% |
| Right screen opened | 29/45 | 22/45 |
| Emergency and crisis messages handled | 16/16 | 0/16, even with generous scoring |
| Time per message | under 10 ms | 780 ms |
| Download | 23 MB (shared with the safety check) | about 500 MB |

After fixing the misses the router scores 98.7% on the same messages, which is no longer an unseen result.

## Limits

- It misses some emergencies: 6 of 80 in the blind test got no full warning. Every symptom result therefore also lists when to get emergency help.
- About 1 in 11 everyday messages gets a warning it didn't need.
- English only. A few romanised Hindi crisis phrases were added after the blind test and have not been measured. Other languages are not covered.
- All test messages are synthetic. Real messages may be harder.
- Crisis lines listed: Tele-MANAS 14416 (India), 988 (US and Canada), Samaritans 116 123 (UK and Ireland).
