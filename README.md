# GeoSick

GeoSick helps you spot health risks around you: what the air, sun and heat are like right now, what a photo of your surroundings shows, what to do about symptoms, and which medicines are named on a prescription. Photos, symptoms and prescriptions are read on your own device. There are no API keys, no paid services and no server.

> **Medical disclaimer.** GeoSick gives general information. It is not a medical device, it does not diagnose, and it does not replace a doctor or pharmacist. It can miss serious problems. If someone may be seriously ill, call your local emergency number (112 in India and Europe, 108 for an ambulance in most Indian states, 911 in the US and Canada, 999 in the UK) without waiting for the app.

![How GeoSick works](docs/architecture.svg)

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
| Safety check | 230 blind synthetic messages, scored once | Urgent help for 92.5% of emergencies and 88% of crisis messages; 9% false alarms |
| Area Scan | 297 photos, scored once | 86.9% right overall; 90.6% when it gives a clear answer (86% of photos); 2 of 130 hazards clearly called "no hazard" |
| Prescription Reader | 200 fresh synthetic photos, scored once | Precision 0.998, recall 0.960 (neat fonts, not real handwriting) |
| Assistant | 76 messages, first run | 78.9% right, all emergencies and crises handled; a 0.5B language model got 31.6% |

Details, including what went wrong on the way: [safety check and assistant](MODEL_CARD_SAFETY.md), [Area Scan](MODEL_CARD_AREA_SCAN.md), [Prescription Reader](MODEL_CARD_PRESCRIPTION.md), [data](DATASET.md). Raw numbers are in `ml/reports/`.

## Run it

Needs Node.js 22 or newer.

```bash
npm install
npm run dev        # http://localhost:5540
```

```bash
npm test           # engines and safety check
npm run typecheck
npm run build      # static site in dist/
npm run preview    # http://localhost:5541
```

`dist/` is a static site and can be hosted anywhere. The first account created in a browser can also see the admin page for that browser.

### Retrain the models (optional)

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

- React 19, TypeScript, Vite, Tailwind CSS, react-globe.gl.
- `services/geoSickService.ts` is the single entry point the screens use. Behind it:
  - `environment.ts`, `geo.ts`, `alerts.ts`, `net.ts`: live data, published scales, retries and caching.
  - `safety.ts`, `safetyModel.ts`: the check that runs before every symptom or assistant answer.
  - `symptoms.ts`, `wellness.ts`, `assistant.ts`: written guidance.
  - `hazardScan.ts`, `prescription.ts`: photo models.
  - `passwords.ts`, `feedback.ts`: local storage.
- `ml/` holds the data, training and evaluation scripts; `tests/` the checks.

## Privacy

- Accounts, history and check-ins stay in this browser. Passwords are stored as salted PBKDF2 hashes. This keeps casual readers out; it is not a real login, because anyone with the device can read the browser's storage.
- Photos, symptoms and prescriptions are not uploaded.
- These services receive your location or search text when you use the live features: Open-Meteo (coordinates rounded to about 1 km), OpenStreetMap Nominatim and Overpass, and the OpenStreetMap map frame. WHO receives a plain request.

## Limits

- The safety check misses some emergencies and works in English only.
- Answers are in English even when the menus are in another language.
- There are no case counts for cities. GeoSick shows risks that come with current conditions and real WHO reports, and says so.
- The mosquito line is an estimate from temperature, humidity and rain.
- OpenStreetMap doesn't list every clinic, and its free servers are sometimes busy. GeoSick tries three of them, then says so instead of guessing.
- Area Scan mistakes some ordinary photos for rubbish or sewage.
- The Prescription Reader knows mostly American brand names and has not been tested on real handwriting.
- The Mind Check is a reflection, not a screening test such as PHQ-9 or GAD-7.
- "Request a checkup" and the contact form don't send anything; they prepare text for you.

## Licence

MIT for the code. Models, data and pictures keep their own licences: see [CREDITS.md](CREDITS.md).
