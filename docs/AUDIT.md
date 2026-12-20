# GeoSick audit (December 2026)

Status labels: ✅ verified · ⚠️ partial · ❌ broken or missing · ❓ not verified.
This repository (GeoSick--AI) is the base for the merged GeoSick. GeoSick-AI (the March 2026 hackathon version) was
compared with it first; see "Merge" at the end.

## Claimed vs actual

| Claim (README, model cards) | Status | Evidence |
|---|---|---|
| Area Scan: 86.9 % on 297 held-out photos, macro-F1 0.829, majority class 56.2 % | ✅ | `ml/reports/hazard_eval.json` (`test.accuracy` 0.8687, `macro_f1` 0.8292, `majority_class_accuracy` 0.5623) |
| Prescription Reader: precision 0.998, recall 0.960 | ⚠️ | `ml/reports/prescription_eval.json` `fresh_test`. True, but on **synthetic photos only** (typed and handwriting-style fonts drawn by `ml/make_prescriptions.py`). The app screens did not say so. No real-photo evaluation exists |
| Safety check blind test: urgent help for 92.5 % of emergencies, 88 % of crisis messages, 9 % false alarms | ✅ | `ml/reports/safety_blind.json` (230 synthetic messages, scored once) |
| Safety check, December rounds: 34 of 40 emergencies, 22 of 30 crisis | ⚠️ | Stated in `MODEL_CARD_SAFETY.md` and the README, but no raw results file for the three rounds is in `ml/reports/` or `ml/eval/`, so it can't be rechecked |
| Assistant: 78.9 % on 76 messages | ✅ | `ml/reports/assistant_eval.json` (first run 60/76; later score optimistic, as the report says) |
| Assistant intent layer: 72.5 % vs router 27.5 % on 40 fresh messages (20 Dec 2026) | ✅ | `ml/reports/assistant_eval_unseen_2026-12-20c.json` (set committed in 05c2c6b before any run, scored once); CV `ml/reports/intent_head_cv.json`. Same author wrote the training paraphrases and the fresh set |
| 54 tests | ✅ | `npm test`: 54 passed (12 files) |
| "The first account created in a browser can also see the admin page" | ❌ | Accounts are plain records in localStorage; any visitor can clear storage and become "first". It is not access control |
| Live site at geosick.nikshith.cv | ✅ | 200 on `/` |

## AI path

Everything runs in the browser; there is no API of its own and no key.

- **Area Scan:** DINOv2-small (int8 ONNX, Transformers.js) → 768 features → a logistic-regression head trained here (`public/models/hazard-head.json`, 47 KB), "couldn't tell" below 0.70.
- **Safety check** (symptoms, mind check, assistant): written patterns, then a MiniLM meaning model with a small trained layer (`ml/train_safety.py`).
- **Prescription Reader:** Tesseract OCR (English) → fuzzy match against a medicine list (`public/data/medicines.json`).
- **Symptom Checker, Mind Check, Assistant:** written rules. Since 20 Dec 2026 the Assistant's screen choice is a logistic-regression layer on the same MiniLM vectors (`ml/train_intent.py`, `public/models/intent-head.json`); the safety check runs first and always wins, and the written phrases are used until the model loads.
- **Globe, briefing, facilities, alerts:** Open-Meteo, OpenStreetMap, WHO Disease Outbreak News, rated with published EPA/WHO/NWS scales.

## Stack

React 19, Vite 6, Tailwind 3 (Inter), Transformers.js, Tesseract.js, react-globe.gl; Vitest; Cloudflare Workers static
site (`cloudflare/worker.js` joins files over 25 MiB from parts). CI: install, typecheck, tests, build.

## Routes

| | Status |
|---|---|
| URLs | ❌ One page in React state: every screen is at `/`; reload or a shared link always lands on the home page |
| 404 | ❌ `https://geosick.nikshith.cv/no-such-page` answers **200** with the app |
| `/admin` | ❌ answers 200 (the app); the admin screen exists for the "first account" |
| `/about` | ⚠️ 200, but only because every path is the app; the page is a mission statement with no sources, numbers or limits |
| sitemap.xml | ❌ 404 |

## Bugs and risks

1. ❌ Every tool needs a "sign-up" that only lives in this browser (name, phone, password in localStorage). It protects nothing and collects personal details for no use.
2. ❌ The admin page lists every account and activity stored in the browser; "first account wins".
3. ❌ No deep links and no real 404 (above).
4. ⚠️ Prescription accuracy shown without saying it is synthetic-only.
5. ⚠️ `text-slate-400` (Tailwind `#94A3B8`) is used 33 times for text: 2.6:1 on white, below WCAG AA.
6. ⚠️ No dark mode.

## Security

- ✅ No keys or secrets in the code or the history (the only `AIza` match in GeoSick-AI's history is inside base64 image data).
- ❌ Passwords for the browser-only accounts are stored in localStorage (hashed, `services/passwords.ts`, but the whole account system is client-side and pointless as protection). Removed in the fix.
- ✅ Third-party calls are keyless public APIs (Open-Meteo, OpenStreetMap, WHO).

## Deployment

✅ Cloudflare Worker `geosick` serves the static build; `npm run deploy`. ❌ Unknown paths are not 404.

## Fix plan

1. Guest-only: remove sign-up, log-in, profile and the admin page; every tool open to everyone; history and water log stay in this browser, with one "delete everything GeoSick keeps here" button.
2. Real routes (React Router) for every screen; the Worker answers 404 for any other path; `/admin` is 404; sitemap and robots.
3. `/about` in the same pattern as the other apps: what answers each screen, numbers read from `ml/reports`, data and licences, limits. Prescription Reader labelled "tested on synthetic data only" on its screen and on /about.
4. From GeoSick-AI: the Local Issue Log (kept in this browser, print or save as PDF), a privacy page (rewritten for this version), and the hackathon demo, pitch and slides in the README.
5. Ledger theme with GeoSick's olive accent, light and dark, AA contrast checked.
6. End-to-end tests for routes, deep links, 404 and `/admin`; verify live.

## Merge (GeoSick-AI → here)

Brought over: Local Issue Log, privacy page, hackathon links. Left out, with the reason:

| GeoSick-AI part | Why not |
|---|---|
| EnvNet (65 classes) | 7.0 % top-1 |
| ClinicalNet (200 skin conditions) | 17.3 % top-1, scored on images that were mostly in its training set; a skin "diagnosis" at that level is unsafe |
| BioMistral-7B scripts | Training is simulated and writes fixed numbers |
| AI flywheel dashboard | Shows the simulated pipeline |
| Supabase accounts | The portfolio uses no Supabase; GeoSick needs no accounts |
| Python inference server | Not needed: everything runs in the browser |
