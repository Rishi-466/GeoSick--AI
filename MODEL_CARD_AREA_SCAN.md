# Model card: Area Scan

**What it is for.** Pointing out a visible environmental hazard in a photo of your surroundings, with general health advice. It sees only what a camera sees. It can't tell whether water is safe to drink or air is safe to breathe.

**How it works** (on the device)

1. DINOv2-small (Meta, Apache-2.0, 8-bit) turns the photo into 768 numbers.
2. A small trained layer (multinomial logistic regression, 47 KB) picks one of six answers: standing water, rubbish or sewage, flooding, mould or damp, smoke or haze, no obvious hazard.
3. If the top answer is below 0.70, GeoSick says it couldn't tell and names its two best guesses.

**Training data.** 1,309 Wikimedia Commons photos by 641 uploaders, checked by hand before training. See [DATASET.md](DATASET.md). All photos by one uploader are in the same split. The regularisation and the 0.70 threshold were chosen on the validation photos.

## Results

297 test photos, scored once (`ml/reports/hazard_eval.json`).

| | Result |
|---|---|
| Accuracy | **86.9%** (always answering "no hazard" gives 56.2%) |
| Macro-F1 | **0.829** |
| Photos given a clear answer | 85.5%, of which 90.6% were right |
| When it clearly named a hazard | right 101 of 123 times (82%) |
| Ordinary photos clearly called a hazard | 13 of 167 |
| Hazard photos clearly called "no hazard" | 2 of 130 |

| Answer | Precision | Recall | F1 | Test photos |
|---|---|---|---|---|
| Standing water | 0.800 | 0.941 | 0.865 | 34 |
| Rubbish or sewage | 0.579 | 0.957 | 0.721 | 23 |
| Flooding | 0.708 | 0.708 | 0.708 | 24 |
| Mould or damp | 0.857 | 0.800 | 0.828 | 15 |
| Smoke or haze | 0.917 | 0.971 | 0.943 | 34 |
| No obvious hazard | 0.979 | 0.850 | 0.910 | 167 |

## Limits

- "Rubbish or sewage" is the weakest answer: 13 ordinary photos were mistaken for it.
- The classes are small, mould most of all (15 test photos), so the per-class figures can move by several points.
- The photos come from Wikimedia Commons. Phone photos taken in a hurry or in the dark may do worse.
- Photos that did not clearly show their label were removed by hand from all splits, including the test. Unclear photos in real use will be harder.
- Many puddle photos are artistic reflections. Water in buckets, tyres and drains is under-represented, although it matters most for mosquitoes.
- Fog and smoke can look the same.
- The app doesn't show the model's own confidence, because it runs too high.
