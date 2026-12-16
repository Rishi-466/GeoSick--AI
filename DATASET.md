# Data

Raw photos are not in this repository. `ml/download.py` fetches exactly the files listed in `ml/data_manifest.json` and stops if a SHA-256 checksum differs.

## Area Scan photos

Wikimedia Commons, 500 px wide, each under its own free licence (CC0, CC BY, CC BY-SA or public domain). The manifest lists the title, uploader, licence, page and checksum of every photo.

| Label | Commons categories | Downloaded | Kept |
|---|---|---|---|
| Standing water | Puddles | 260 | 174 |
| Rubbish or sewage | Litter, Garbage dumps, Illegal dumping, Waste in India, Open sewers | 300 | 117 |
| Flooding | Floods | 260 | 122 |
| Mould or damp | Mold on buildings, Damp, Efflorescence, Water damage | 212 | 79 |
| Smoke or haze | Smog and haze photos already collected for the sister project GeoTrace | 227 | 171 |
| No obvious hazard | Streams, street furniture, streets, parks, living rooms, bathrooms, kitchens, bedrooms, empty rooms, walls, villages in India, clear skies | 638 | 646 |
| Total | | 1,897 | 1,309 |

**Hand review.** Commons categories are noisy, so every photo was looked at before any training. `ml/commons_review.json` lists what was left out (paintings, close-ups, unrelated or unclear photos). "Damp" turned out to hold photos of a seaside town with that name; 33 of those were moved to "no obvious hazard".

**Splits.** Five stratified folds grouped by uploader (seed 42), so near-copies by one person never sit on both sides.

| Label | Train | Validation | Test |
|---|---|---|---|
| Standing water | 105 | 35 | 34 |
| Rubbish or sewage | 70 | 24 | 23 |
| Flooding | 73 | 25 | 24 |
| Mould or damp | 48 | 16 | 15 |
| Smoke or haze | 103 | 34 | 34 |
| No obvious hazard | 359 | 120 | 167 |
| Total | 758 | 254 | 297 |

## Medicine names

US FDA National Drug Code Directory, public domain. `ml/medicines.py` builds `public/data/medicines.json`: 3,225 ingredient names and 2,182 brand names.

## Prescription photos (test only)

Drawn by `ml/make_prescriptions.py`, with typed and handwriting-style fonts, rotation, blur and noise. They contain no real prescriptions or people. The photos used for the score are re-created by the script.

## Safety messages

All synthetic. None come from real people.

| File in `ml/eval/` | Messages | Used for |
|---|---|---|
| `safety_train.json`, `safety_test.json`, `safety_fresh.json`, `crisis_dev.json` | 921 in all | Training the meaning check and fixing patterns. The last three were unseen when first scored, and those first scores are kept |
| `safety_blind.json` | 230 | One blind test |
| `assistant_test.json` | 76 | Comparing ways to run the assistant |

## Your answers

"Was this right?" after an Area Scan saves 768 numbers and your answer in the browser, never the photo. Nothing is sent. The downloaded file can be added to the training split with `ml/train.py --feedback`.

## Live data

Air quality, weather, places and outbreak reports are fetched when you use them and are not used for training. Sources and licences are in [CREDITS.md](CREDITS.md).
