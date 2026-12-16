"""Make the synthetic prescription photos used to measure the Prescription Reader.

No openly licensed set of real (handwritten) prescriptions exists that we could use, so the test photos are drawn:
typed and handwriting-style fonts on paper-coloured backgrounds, with the kind of damage phone photos have (slight
rotation, blur, noise, uneven light, JPEG compression). Fonts are the macOS system fonts listed below; images stay in
ml/data/prescriptions/ (git-ignored). Handwriting-style FONTS are much neater than real doctors' handwriting, so
scores on them are an upper bound for real handwriting.

Each image lists 2-5 medicines: common generic names and US brand names that are in the medicine list, plus Indian
brand names that are NOT in it (to measure what happens with names the list does not know).
Split: images 0-99 val (settings chosen here), 100-299 test (its misses led to medicine-list fixes), 300-499 fresh
(drawn after the last list change and scored once).
Output: ml/data/prescriptions/<id>.jpg and ml/data/prescriptions/truth.json
Usage: ml/.venv/bin/python ml/make_prescriptions.py
"""
import json
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "ml" / "data" / "prescriptions"
SUP = "/System/Library/Fonts/Supplemental/"
FONTS = {
    "typed": [SUP + "Arial.ttf", SUP + "Times New Roman.ttf", SUP + "Courier New.ttf", SUP + "Georgia.ttf", SUP + "Verdana.ttf"],
    "handwriting-style": [SUP + "Bradley Hand Bold.ttf", "/System/Library/Fonts/Noteworthy.ttc", "/System/Library/Fonts/MarkerFelt.ttc",
                          SUP + "Comic Sans MS.ttf", SUP + "Chalkboard.ttc"],
}
GENERICS = ["amoxicillin", "azithromycin", "ciprofloxacin", "doxycycline", "cefixime", "metronidazole", "paracetamol", "ibuprofen",
            "diclofenac", "naproxen", "cetirizine", "levocetirizine", "loratadine", "montelukast", "salbutamol", "prednisolone",
            "omeprazole", "pantoprazole", "ranitidine", "famotidine", "ondansetron", "domperidone", "loperamide", "metformin",
            "glimepiride", "atorvastatin", "rosuvastatin", "amlodipine", "losartan", "telmisartan", "metoprolol", "atenolol",
            "furosemide", "hydrochlorothiazide", "clopidogrel", "aspirin", "warfarin", "levothyroxine", "insulin glargine",
            "sertraline", "fluoxetine", "escitalopram", "amitriptyline", "gabapentin", "pregabalin", "tramadol", "folic acid",
            "cyanocobalamin", "fluconazole", "albendazole", "ivermectin", "acyclovir", "oseltamivir", "nitrofurantoin",
            "tamsulosin", "sildenafil", "allopurinol", "colchicine", "methotrexate", "hydroxychloroquine", "budesonide",
            "fluticasone", "mupirocin", "clotrimazole", "ketoconazole", "permethrin", "chlorpheniramine", "dexamethasone",
            "spironolactone", "carvedilol", "enalapril", "lisinopril", "sitagliptin", "empagliflozin", "dapagliflozin"]
US_BRANDS = ["augmentin", "lipitor", "crestor", "zithromax", "synthroid", "nexium", "plavix", "lasix", "januvia", "jardiance",
             "farxiga", "eliquis", "xarelto", "singulair", "zoloft", "lexapro", "flomax", "valtrex"]
NOT_IN_LIST = ["dolo", "crocin", "combiflam", "zerodol", "ecosprin", "meftal", "sinarest", "shelcal", "becosules", "limcee",
               "monocef", "taxim", "calpol", "nise"]
FORMS = ["Tab.", "Cap.", "Syp.", "Tab", "Cap"]
STRENGTHS = ["5 mg", "10mg", "20 mg", "40mg", "250 mg", "500mg", "650 mg", "1 g", "100 mg", "75mg"]
FREQ = ["1-0-1", "1-1-1", "0-0-1", "1-0-0", "OD", "BD", "TDS", "twice daily", "once daily", "at night"]


def render(i: int, rng: random.Random):
    style = "typed" if i % 2 == 0 else "handwriting-style"
    font_path = rng.choice(FONTS[style])
    n = rng.randint(2, 5)
    meds = []
    for _ in range(n):
        r = rng.random()
        pool = GENERICS if r < 0.7 else US_BRANDS if r < 0.85 else NOT_IN_LIST
        meds.append({"name": rng.choice(pool), "in_list": pool is not NOT_IN_LIST})
    W, H = 1200, 1600
    img = Image.new("RGB", (W, H), tuple(rng.randint(235, 252) for _ in range(3)))
    d = ImageDraw.Draw(img)
    head = ImageFont.truetype(SUP + "Arial Bold.ttf", 46)
    small = ImageFont.truetype(SUP + "Arial.ttf", 30)
    body = ImageFont.truetype(font_path, rng.randint(40, 52))
    d.text((80, 70), rng.choice(["City Health Clinic", "Sunrise Family Clinic", "Community Health Centre", "Green Valley Hospital"]), font=head, fill=(20, 40, 90))
    d.text((80, 140), f"Dr. A. {rng.choice(['Rao', 'Sharma', 'Khan', 'Smith', 'Reddy'])}, MBBS   Reg. No. {rng.randint(10000, 99999)}", font=small, fill=(40, 40, 40))
    d.line((80, 200, W - 80, 200), fill=(60, 60, 60), width=3)
    d.text((80, 230), f"Patient: {rng.choice(['R. Kumar', 'S. Devi', 'J. Patel', 'M. Ali', 'A. Thomas'])}   Age: {rng.randint(5, 80)}   Date: {rng.randint(1, 28)}/{rng.randint(1, 12)}/2026", font=small, fill=(40, 40, 40))
    d.text((80, 320), "Rx", font=ImageFont.truetype(SUP + "Times New Roman.ttf", 80), fill=(30, 30, 30))
    y = 440
    ink = rng.choice([(20, 20, 120), (15, 15, 15), (30, 30, 60)])
    for m in meds:
        line = f"{rng.choice(FORMS)} {m['name'].capitalize() if rng.random() < 0.6 else m['name'].upper()} {rng.choice(STRENGTHS)}   {rng.choice(FREQ)} x {rng.randint(3, 14)} days"
        m["line"] = line
        d.text((110 + rng.randint(-10, 10), y), line, font=body, fill=ink)
        y += rng.randint(110, 150)
    d.text((W - 420, H - 220), "Signature", font=small, fill=(60, 60, 60))
    # Phone-photo damage
    img = img.rotate(rng.uniform(-4, 4), expand=True, fillcolor=(200, 200, 200), resample=Image.Resampling.BICUBIC)
    shade = Image.linear_gradient("L").resize(img.size).point(lambda v: 255 - int(v * rng.uniform(0.05, 0.25)))
    img = Image.composite(img, Image.new("RGB", img.size, (90, 90, 90)), shade)
    img = img.filter(ImageFilter.GaussianBlur(rng.uniform(0, 1.6)))
    img = img.resize((int(img.width * 0.7), int(img.height * 0.7)), Image.Resampling.BILINEAR)
    px = img.load()
    for _ in range(img.width * img.height // 60):
        x, yy = rng.randrange(img.width), rng.randrange(img.height)
        v = rng.randint(-40, 40)
        r, g, b = px[x, yy]
        px[x, yy] = (max(0, min(255, r + v)), max(0, min(255, g + v)), max(0, min(255, b + v)))
    return img, {"id": i, "split": "val" if i < 100 else "test" if i < 300 else "fresh", "style": style, "font": Path(font_path).stem, "medicines": meds}


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    truth = []
    for i in range(500):
        rng = random.Random(1000 + i)
        img, t = render(i, rng)
        img.save(OUT / f"{i:03d}.jpg", quality=rng.randint(45, 85))
        truth.append(t)
    (OUT / "truth.json").write_text(json.dumps(truth, indent=1))
    print("wrote", len(truth), "images")


if __name__ == "__main__":
    main()
