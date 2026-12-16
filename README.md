# GeoSick

GeoSick helps you spot health risks around you: what the air, sun and heat are like right now, what a photo of your surroundings shows, what to do about symptoms, and which medicines are named on a prescription. Photos, symptoms and prescriptions are read on your own device. There are no API keys, no paid services and no server.

Live site: [geosick.nikshith.cv](https://geosick.nikshith.cv)

> **Medical disclaimer.** GeoSick gives general information. It is not a medical device, it does not diagnose, and it does not replace a doctor or pharmacist. It can miss serious problems. If someone may be seriously ill, call your local emergency number (112 in India and Europe, 108 for an ambulance in most Indian states, 911 in the US and Canada, 999 in the UK) without waiting for the app. For mental health support in India, call Tele-MANAS on 14416 (free, 24/7).

![Architecture: Cloudflare Workers serves a static site. In your browser, the React app calls the analysis services. Every text goes through the safety check, which uses written patterns and then a meaning model, before the written guidance. Photos go to the photo readers. Accounts and history stay in browser storage. Only the live features contact Open-Meteo, OpenStreetMap and the WHO.](docs/architecture.svg)

## What it does

| Screen | What you get | Where it happens | Internet |
|---|---|---|---|
| **Globe** | Live air quality, UV, heat, cold, pollen and rain risks for any place, with advice; city snapshots | Open-Meteo data, rated with published EPA, WHO and NWS scales | Needed |
| **Daily Health Briefing** | The same for where you are | Open-Meteo, OpenStreetMap place names | Needed |
| **Nearby facilities** | Named hospitals, clinics and pharmacies within 5 km | OpenStreetMap | Needed |
| **City snapshot alerts** | WHO Disease Outbreak News that names the country | WHO public feed; a dated list is saved for when it can't be reached | Needed for new reports |
| **Area Scan** | Standing water, rubbish or sewage, flooding, mould or damp, smoke or haze in a photo | On your device | Not needed |
| **Symptom Checker** | Cautious next steps and when to get help | On your device | Not needed |
| **Prescription Reader** | Medicine names found in a photo, with the line they came from | On your device | Not needed |
| **Mind Check** | A short reflection and coping ideas | On your device | Not needed |
| **Assistant** | Opens screens and answers common questions | On your device | Not needed |
| **Water Log, history, profile** | Kept in this browser | On your device | Not needed |

"Not needed" means once the app and its model files have been loaded in that browser tab; GeoSick is not installed as an offline app. Voice typing uses your browser's own speech feature, which may send audio to the browser's maker. Typing avoids that.

## Measured results

| Part | Test | Result |
|---|---|---|
| Safety check, before the December 2026 update | 230 blind synthetic messages, scored once | Urgent help for 92.5% of emergencies and 88% of crisis messages; 9% false alarms |
| Safety check, after the update | 110 new, harder hand-written messages, scored once | Urgent help for 34 of 40 emergencies and 22 of 30 crisis messages; 1 of 40 everyday messages raised a full warning |
| Area Scan | 297 photos, scored once | 86.9% right overall; 90.6% when it gives a clear answer (86% of photos); 2 of 130 hazards clearly called "no hazard" |
| Prescription Reader | 200 fresh synthetic photos, scored once | Precision 0.998, recall 0.960 (neat fonts, not real handwriting) |
| Assistant | 76 messages, first run | 78.9% right, all emergencies and crises handled; a 0.5B language model got 31.6% |

Details, including what went wrong on the way: [safety check and assistant](MODEL_CARD_SAFETY.md), [Area Scan](MODEL_CARD_AREA_SCAN.md), [Prescription Reader](MODEL_CARD_PRESCRIPTION.md), [data](DATASET.md). Raw numbers are in `ml/reports/`.

## Run it

Needs Node.js 22 or newer. There is no `.env` file, key, database or Docker image to set up, and no API of its own.

```bash
npm ci
npm run dev        # http://localhost:5540
```

```bash
npm test           # 54 tests: engines, safety check, stored data
npm run typecheck
npm run build      # static site in dist/
npm run preview    # http://localhost:5541
```

`.github/workflows/ci.yml` runs the install, type check, tests and build on every push to `main` and `dev` and on pull requests. The first account created in a browser can also see the admin page for that browser.

### Deploy

The live site is a Cloudflare Workers static site. `npm run deploy` publishes it and needs the owner's Cloudflare login; pushing to GitHub does not publish anything. Details: [cloudflare/README.md](cloudflare/README.md). To look at that build locally without publishing:

```bash
npm run build && node cloudflare/prepare.mjs
npx wrangler@4 dev --config .cloudflare/wrangler.json
```

This build sends a Content-Security-Policy that only allows the site itself and the public data services listed under [Privacy](#privacy), plus HSTS, `nosniff`, `X-Frame-Options`, a referrer policy and a permissions policy. Missing files are answered with 404. `dist/` can also be served by any other static host, without those headers.

### Retrain the models (optional)

These steps were not re-run in the December 2026 check.

```bash
python3 -m venv ml/.venv && ml/.venv/bin/pip install -r ml/requirements.txt
ml/.venv/bin/python ml/download.py            # photos from Wikimedia Commons, about an hour
ml/.venv/bin/python ml/medicines.py
ml/.venv/bin/python ml/prepare.py
node scripts/extract_features.ts
ml/.venv/bin/python ml/train.py               # add --feedback geosick-scan-feedback.json to include your answers
npx tsx scripts/embed_safety.ts && ml/.venv/bin/python ml/train_safety.py
npx tsx scripts/eval_safety.ts
```

After an Area Scan, "Was this right?" saves your answer in the browser (photo features, never the photo). You can download the answers and use them for retraining.

## How it is built

What happens to a symptom description:

![Symptom check: the screen sends the full text to the service. The written rules look for red flags first. The meaning model then looks at each sentence; the app waits 1.5 seconds for it if the rules already say urgent, otherwise up to 20 seconds, and the rules decide alone if it is not available. The result names 112 or 108 for an emergency, 14416 for a crisis, or ordinary next steps. It is saved to this browser's history.](docs/symptom-check.svg)

- React 19, TypeScript, Vite, Tailwind CSS, react-globe.gl.
- `services/geoSickService.ts` is the single entry point the screens use. Behind it:
  - `environment.ts`, `geo.ts`, `alerts.ts`, `net.ts`: live data, published scales, retries and caching.
  - `safety.ts`, `safetyModel.ts`: the check that runs before every symptom or assistant answer.
  - `symptoms.ts`, `wellness.ts`, `assistant.ts`: written guidance.
  - `hazardScan.ts`, `prescription.ts`: photo models.
  - `passwords.ts`, `feedback.ts`, `accountData.ts`: local storage and deletion.

| Path | Contents |
|---|---|
| `App.tsx`, `components/` | Screens |
| `services/` | The engines above |
| `data/` | Cities, saved WHO reports and other written data |
| `public/` | Models, textures, pictures and the medicine list |
| `ml/` | Data lists, training scripts, test sets and reports |
| `scripts/` | Evaluation and feature scripts |
| `tests/` | Vitest checks |
| `cloudflare/` | Prepares and serves the live site |
| `docs/` | Diagrams |

## Privacy

- Accounts, history and check-ins stay in this browser. Passwords are stored as salted PBKDF2 hashes. This keeps casual readers out; it is not a real login, because anyone with the device can read the browser's storage.
- Each account sees only its own history. **My Profile > Delete my data** removes the account, its history and the water log from this browser. Deleting the last account clears everything GeoSick stored.
- Photos, symptoms and prescriptions are not uploaded.
- These services receive your location or search text when you use the live features: Open-Meteo (coordinates rounded to about 1 km), OpenStreetMap Nominatim and Overpass, and the OpenStreetMap map frame. WHO receives a plain request.

## Limits

- The safety check misses some emergencies, and more crisis messages. The emergency numbers are therefore always shown in the Symptom Checker and Mind Check.
- The safety check is built for English. It also knows a list of Hindi and Telugu phrases, which no native speaker or clinician has reviewed. When it can't read a message it says so and shows the emergency numbers.
- Some everyday messages still raise a warning, such as "my child has a cold".
- Answers are in English even when the menus are in another language.
- There are no case counts for cities. GeoSick shows risks that come with current conditions and real WHO reports, and says so.
- The mosquito line is an estimate from temperature, humidity and rain.
- OpenStreetMap doesn't list every clinic, and its free servers are sometimes busy. GeoSick tries three of them, then says so instead of guessing.
- Area Scan mistakes some ordinary photos for rubbish or sewage.
- The Prescription Reader knows mostly American brand names and has not been tested on real handwriting.
- The Mind Check is a reflection, not a screening test such as PHQ-9 or GAD-7.
- "Request a checkup" and the contact form don't send anything; they prepare text for you.
- The language menu lists 15 languages, but only English, Hindi and Telugu menus are translated.
- The water log is kept once per browser, not per account.

## Future work

- Review of the safety wording by a clinician and by Hindi and Telugu speakers.
- A safety model trained on more than English.
- Tests of the Prescription Reader on real handwriting and Indian brand names.

## Licence

MIT for the code. Models, data and pictures keep their own licences: see [CREDITS.md](CREDITS.md).
