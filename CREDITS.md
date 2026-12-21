# Credits and licences

## Models

| What | Source | Licence |
|---|---|---|
| Photo features: DINOv2-small, 8-bit ONNX | `onnx-community/dinov2-small`, from `facebook/dinov2-small` | Apache-2.0 |
| Sentence meaning: all-MiniLM-L6-v2, 8-bit ONNX | `Xenova/all-MiniLM-L6-v2`, from sentence-transformers | Apache-2.0 |
| Voice typing: Whisper tiny.en, 8-bit ONNX | `onnx-community/whisper-tiny.en`, from `openai/whisper-tiny.en` | Apache-2.0 (ONNX conversion); original weights MIT |
| Text reading: tesseract.js 7 and English data | `tesseract.js`, `tesseract.js-core`, `@tesseract.js-data/eng` | Apache-2.0 |

## Data

| What | Source | Licence |
|---|---|---|
| Medicine names | US FDA National Drug Code Directory | Public domain |
| Area Scan training photos (not in this repository) | Wikimedia Commons; uploader, licence and page of every photo in `ml/data_manifest.json` | CC0, CC BY, CC BY-SA or public domain, per photo |
| Weather, air quality, pollen, place search | Open-Meteo (air quality from Copernicus CAMS) | CC BY 4.0 |
| Place names, hospitals, clinics, pharmacies, map embeds | OpenStreetMap contributors (Nominatim, Overpass) | ODbL 1.0 |
| Outbreak reports | World Health Organization, Disease Outbreak News. Live text is fetched by the browser and shown with a link. Only titles, dates and links are saved in `data/whoOutbreakNews.ts` | WHO text: CC BY-NC-SA 3.0 IGO (non-commercial) |

## Pictures and fonts

| File | Source | Licence |
|---|---|---|
| `public/textures/*` | three-globe example images (Earth imagery from NASA Blue Marble); clouds resized | MIT; NASA imagery is public domain |
| `public/images/*.jpg` | Unsplash | Unsplash License |
| Inter | `@fontsource/inter` | SIL OFL 1.1 |
