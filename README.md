# GeoSick

GeoSick helps you spot health risks around you: what the air, sun and heat are like right now, what a photo of your surroundings shows, what to do about symptoms, and which medicines are named on a prescription. Photos, symptoms and prescriptions are read on your own device. There are no API keys, no paid services and no server.

Live site: [geosick.nikshith.cv](https://geosick.nikshith.cv). No sign-up: everything GeoSick keeps stays in your browser.

GeoSick began at a hackathon in March 2026: [demo video](https://drive.google.com/file/d/148WkEs5q4xNxiGtGiPqv5eBKiaxINeaY/view?usp=sharing) · [pitch video](https://drive.google.com/file/d/1diBm7q2Tng0WmBi7MyqA4i59zLHtFKEr/view?usp=sharing) · [slide deck](https://docs.google.com/presentation/d/1awHopDbwPQem9vXrC6NDtS9IPT9znbVL/edit?usp=sharing&ouid=110699750221044459184&rtpof=true&sd=true). That version used paid AI services; this one replaces them with models trained for it (see Measured results). The Local Issue Log and the privacy page come from the hackathon version.

> **Medical disclaimer.** GeoSick gives general information. It is not a medical device, it does not diagnose, and it does not replace a doctor or pharmacist. It can miss serious problems. If someone may be seriously ill, call your local emergency number (112 in India and Europe, 108 for an ambulance in most Indian states, 911 in the US and Canada, 999 in the UK) without waiting for the app. For mental health support in India, call Tele-MANAS on 14416 (free, 24/7).

![Architecture: Cloudflare Workers serves a static site. In your browser, the React app calls the analysis services. Every text goes through the safety check, which uses written patterns and then a meaning model, before the written guidance. Photos go to the photo readers. History, the issue log and the water log stay in browser storage. Only the live features contact Open-Meteo, OpenStreetMap and the WHO.](docs/architecture.svg)

## What it does

| Screen | What you get | Where it happens | Internet |
|---|---|---|---|
| **Globe** | Live air quality, UV, heat, cold, pollen and rain risks for any place, with advice; city snapshots | Open-Meteo data, rated with published EPA, WHO and NWS scales | Needed |
| **Daily Health Briefing** | The same for where you are | Open-Meteo, OpenStreetMap place names | Needed |
| **Nearby facilities** | Named hospitals, clinics and pharmacies within 5 km | OpenStreetMap | Needed |
| **City snapshot alerts** | WHO Disease Outbreak News that names the country | WHO public feed; a dated list is saved for when it can't be reached | Needed for new reports |
| **Area Scan** | Standing water, rubbish or sewage, flooding, mould or damp, smoke or haze in a photo | On your device | Not needed |
| **Symptom Checker** | Cautious next steps and when to get help | On your device | Not needed |
| **Prescription Reader** | Medicine names found in a photo, with the line they came from. **Tested on synthetic data only** | On your device | Not needed |
| **Mind Check** | A short reflection and coping ideas | On your device | Not needed |
| **Assistant** | Opens screens (MiniLM intent layer) and answers common questions | On your device | Not needed |
| **Local Issue Log** | Your notes about hazards near you, to print and report yourself; nothing is sent | On your device | Not needed |
| **Water Log, history, Your data** | Kept in this browser, with one button to delete it all | On your device | Not needed |

"Not needed" means once the app and its model files have been loaded in that browser tab; GeoSick is not installed as an offline app. Voice typing uses your browser's own speech feature, which may send audio to the browser's maker. Typing avoids that.

## Measured results

| Part | Test | Result |
|---|---|---|
| Safety check, before the December 2026 update | 230 blind synthetic messages, scored once | Urgent help for 92.5% of emergencies and 88% of crisis messages; 9% false alarms |
| Safety check, after the update | 110 new, harder hand-written messages, scored once | Urgent help for 34 of 40 emergencies and 22 of 30 crisis messages; 1 of 40 everyday messages raised a full warning |
| Area Scan | 297 photos, scored once | 86.9% right overall; 90.6% when it gives a clear answer (86% of photos); 2 of 130 hazards clearly called "no hazard" |
| Prescription Reader | 200 fresh synthetic photos, scored once | Precision 0.998, recall 0.960 (neat fonts, not real handwriting) |
| Assistant | 76 messages, first run | 78.9% right, all emergencies and crises handled; a 0.5B language model got 31.6%. Re-run 20 Dec 2026 on the current build: 96.1%, then 98.7% after a fix (not unseen). 15 unseen messages: 46.7%, then 73.3% after tuning on a separate DEV set; **18 brand-new unseen messages: 66.7%**; every crisis and emergency handled. Since 20 Dec 2026 a MiniLM intent layer picks the screen (5-fold CV 76.3% on 156 training messages, majority baseline 12.2%): on **40 fresh messages scored once, 72.5% vs 27.5% for the written router**; on 36 messages from an independent writer, 77.8% vs 52.8% (one Hinglish chest-pain emergency missed, since fixed) |

Details, including what went wrong on the way: [safety check and assistant](MODEL_CARD_SAFETY.md), [Area Scan](MODEL_CARD_AREA_SCAN.md), [Prescription Reader](MODEL_CARD_PRESCRIPTION.md), [data](DATASET.md). Raw numbers are in `ml/reports/`.

## Run it

Needs Node.js 22 or newer. There is no `.env` file, key, database or Docker image to set up, and no API of its own.

```bash
npm ci
npm run dev        # http://localhost:5540
```

```bash
npm test           # 69 tests: engines, safety check, stored data, routes, colour contrast
npm run e2e        # 38 browser checks (desktop and phone): every address, issue log, deleting data
npm run typecheck
npm run build      # static site in dist/
npm run preview    # http://localhost:5541
```

`.github/workflows/ci.yml` runs the install, type check, tests and build on every push to `main` and `dev` and on pull requests.

Every screen has its own address (`/dashboard`, `/area-scan`, `/prescription`, `/symptoms`, `/mind-check`, `/briefing`, `/history`, `/water-log`, `/issues`, `/explore`, `/about`, `/privacy`, `/contact`, `/your-data`). The Worker answers any other address with a 404 status; the list is in `cloudflare/routes.js` and a test keeps it in step with `services/pages.ts`.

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
- Design: the Ledger theme shared by Nikshith's projects, with an olive accent (`#6B6A12` light, `#CBC922` dark), IBM Plex Sans and Plex Mono, light and dark mode (follows the device; the menu has Auto, Light and Dark). The palette lives in `tailwind.config.js`; `tests/contrast.test.ts` checks every text and fill pair the screens use against WCAG AA in both modes (lowest: 4.85:1). Errors always show a warning icon with their words, never colour alone.
- `services/geoSickService.ts` is the single entry point the screens use. Behind it:
  - `environment.ts`, `geo.ts`, `alerts.ts`, `net.ts`: live data, published scales, retries and caching.
  - `safety.ts`, `safetyModel.ts`: the check that runs before every symptom or assistant answer.
  - `symptoms.ts`, `wellness.ts`, `assistant.ts`: written guidance; the assistant's screen choice comes from `public/models/intent-head.json` (`ml/train_intent.py`), with the written phrases as fallback.
  - `hazardScan.ts`, `prescription.ts`: photo models.
  - `issues.ts`, `feedback.ts`, `accountData.ts`: local storage and deletion.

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

- There are no accounts. History, the water log, the issue log and check-ins stay in this browser, unencrypted: anyone who uses the same browser profile can read them.
- **Your data** (`/your-data`) deletes everything GeoSick stored in this browser.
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
- The Prescription Reader was tested on synthetic photos only (599 names, made by `ml/make_prescriptions.py`). It knows mostly American brand names and has not been measured on real prescription photos or handwriting.
- The Mind Check is a reflection, not a screening test such as PHQ-9 or GAD-7.
- "Request a checkup" and the Local Issue Log don't send anything; they prepare text for you. Questions go to GitHub issues.
- The language menu lists 15 languages, but only English, Hindi and Telugu menus are translated.

## Future work

- Review of the safety wording by a clinician and by Hindi and Telugu speakers.
- A safety model trained on more than English.
- Tests of the Prescription Reader on real handwriting and Indian brand names.

## Licence

MIT for the code. Models, data and pictures keep their own licences: see [CREDITS.md](CREDITS.md).
