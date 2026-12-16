# Model card: Prescription Reader

**What it is for.** Reading the medicine names on a photo of a prescription, so you can check them with a pharmacist. It shows the line it read next to each name. It never gives dosing advice.

**How it works** (on the device)

1. tesseract.js 7 reads the text (English, `4.0.0_best_int`).
2. Words are compared with a medicine list: 3,225 ingredient names and 2,182 US brand names from the US FDA National Drug Code Directory (public domain), plus 20 international names such as paracetamol and salbutamol.
3. One wrong letter is allowed from 5 letters, two from 8. When the photo's spelling differs from the list, the result says so.

## Results

Held-out score on 200 synthetic prescription photos, drawn after the last change to the list and scored once (`ml/reports/prescription_eval.json`):

| | Names on the photos | Found | Precision | Recall |
|---|---|---|---|---|
| All | 599 | 575 | **0.998** | **0.960** |
| Typed | 295 | 288 | 1.000 | 0.976 |
| Handwriting-style fonts | 304 | 287 | 0.997 | 0.944 |

105 Indian brand names that are not in the list were also on the photos. None was turned into a different medicine; they are simply not recognised. Median reading time was 0.2 seconds per photo in Node on a laptop.

An earlier set of 200 photos first scored precision 0.995 and recall 0.941 (`prescription_eval_run1.json`). Its misses led to fixes in the list, so the fresh set was drawn.

## Limits

- **These photos are drawn by a script, not real.** Handwriting-style fonts are much neater than a doctor's handwriting. Expect much worse results on real handwriting; the app says so when the text is hard to read.
- The brand list is American. Many Indian and European brands are not recognised.
- Dosages are not interpreted. You see the line as it was read, and it can be wrong.
