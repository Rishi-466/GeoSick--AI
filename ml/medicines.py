"""Build the medicine-name list the Prescription Reader matches against.

Source: US FDA National Drug Code (NDC) Directory, product file (https://www.accessdata.fda.gov/cder/ndctext.zip).
FDA data is in the public domain (US government work). Raw file -> ml/data/raw/fda_ndc/ (git-ignored); its SHA-256
is recorded under "medicines" in ml/data_manifest.json.

Output: public/data/medicines.json  { "generics": [...], "brands": { "brand name": "generic name(s)" } }
  generics: active-ingredient names (NONPROPRIETARYNAME, split on commas and "and") of FDA-approved (NDA, ANDA,
            BLA) prescription and OTC medicines, lower case. Homeopathic and unapproved products are left out.
  brands:   brand names (PROPRIETARYNAME) of approved (NDA, BLA) prescription medicines, mapped to their ingredients.
Names shorter than 4 letters are dropped (too easy to match by accident). Only names, no doses or directions.

Limits: this is a US list. Many Indian and other brand names (for example Dolo or Crocin) are not in it; their
generic names usually are (paracetamol is listed as acetaminophen, so a small list of international names is added).
Usage: ml/.venv/bin/python ml/medicines.py
"""
import csv
import hashlib
import io
import json
import re
import urllib.request
import zipfile
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "ml" / "data" / "raw" / "fda_ndc" / "ndctext.zip"
URL = "https://www.accessdata.fda.gov/cder/ndctext.zip"
OUT = ROOT / "public" / "data" / "medicines.json"

SALTS = re.compile(r"\s+(dihydrochloride|hydrochloride|hcl|hyclate|hydrobromide|sodium|potassium|calcium|magnesium|acetate|sulfate|sulphate|phosphate|"
                   r"maleate|besylate|besilate|citrate|tartrate|bitartrate|succinate|mesylate|fumarate|bromide|chloride|"
                   r"dihydrate|monohydrate|trihydrate|anhydrous|disodium|dipropionate|propionate|valerate|furoate|"
                   r"for injection|injection|extended-release|delayed-release|tablets?|capsules?|oral|topical)\b.*$")
# Single words that are also everyday English or basic substances; matching them on a prescription would mislead.
COMMON_WORDS = {"water", "oxygen", "sodium", "calcium", "potassium", "magnesium", "iron", "zinc", "alcohol", "glucose", "dextrose",
                "sugar", "salt", "nitrogen", "helium", "carbon", "sulfur", "honey", "air", "medical air", "carbon dioxide",
                "nitrous oxide", "lactose", "sucrose", "glycerin", "petrolatum", "lanolin", "talc", "starch", "gelatin", "ethanol"}
APPROVED = {"NDA", "ANDA", "BLA", "NDA AUTHORIZED GENERIC"}

# International (INN / British) names for ingredients the US list names differently.
INTERNATIONAL = {"paracetamol": "acetaminophen", "salbutamol": "albuterol", "adrenaline": "epinephrine",
                 "noradrenaline": "norepinephrine", "frusemide": "furosemide", "glibenclamide": "glyburide",
                 "lignocaine": "lidocaine", "pethidine": "meperidine", "rifampicin": "rifampin", "ciclosporin": "cyclosporine",
                 "levothyroxine sodium": "levothyroxine", "co-amoxiclav": "amoxicillin and clavulanate", "aceclofenac": "aceclofenac",
                 "domperidone": "domperidone", "nimesulide": "nimesulide", "serratiopeptidase": "serratiopeptidase",
                 "drotaverine": "drotaverine", "metamizole": "metamizole", "ofloxacin": "ofloxacin", "racecadotril": "racecadotril"}


def clean(s: str) -> str:
    s = re.sub(r"\s+", " ", s.lower()).strip()
    return re.sub(r"[^a-z0-9 \-/]", "", s)


def main():
    RAW.parent.mkdir(parents=True, exist_ok=True)
    if not RAW.exists():
        with urllib.request.urlopen(urllib.request.Request(URL, headers={"User-Agent": "geosick-ml/1.0"}), timeout=120) as r:
            RAW.write_bytes(r.read())
    digest = hashlib.sha256(RAW.read_bytes()).hexdigest()
    z = zipfile.ZipFile(RAW)
    rows = csv.DictReader(io.TextIOWrapper(z.open("product.txt"), encoding="latin-1"), delimiter="\t")
    generics, brands = set(), {}
    n = 0
    for r in rows:
        if r.get("PRODUCTTYPENAME") not in ("HUMAN PRESCRIPTION DRUG", "HUMAN OTC DRUG"):
            continue
        if r.get("MARKETINGCATEGORYNAME") not in APPROVED:  # drops homeopathic, unapproved and cosmetic-like products
            continue
        n += 1
        ingredients = [clean(x) for x in re.split(r",| and ", (r.get("NONPROPRIETARYNAME") or "").lower()) if clean(x)]
        ingredients = [re.sub(r"^and |\s+and$", "", g).strip() for g in ingredients]
        ingredients = [g for g in ingredients if len(g) >= 4 and len(g) <= 40 and not re.search(r"\d", g)]
        generics.update(ingredients)
        brand = clean(r.get("PROPRIETARYNAME") or "")
        if r["PRODUCTTYPENAME"] == "HUMAN PRESCRIPTION DRUG" and r["MARKETINGCATEGORYNAME"] in ("NDA", "BLA") \
                and 4 <= len(brand) <= 30 and ingredients and not re.search(r"\d", brand) and brand not in generics:
            brands.setdefault(brand, ", ".join(sorted(set(ingredients)))[:80])
    for intl, us in INTERNATIONAL.items():
        generics.add(intl)
    # Prescriptions usually name the base ingredient ("metformin"), the list often the salt ("metformin hydrochloride").
    generics |= {b for g in list(generics) if (b := re.sub(r"\s+(and|with)$", "", SALTS.sub("", g)).strip()) and len(b) >= 4}
    generics -= COMMON_WORDS
    brands = {b: g for b, g in brands.items() if b not in generics}
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps({"source": "US FDA NDC Directory (public domain) + international names", "built": date.today().isoformat(),
                               "international": INTERNATIONAL, "generics": sorted(generics), "brands": dict(sorted(brands.items()))}, separators=(",", ":")))
    mpath = ROOT / "ml" / "data_manifest.json"
    manifest = json.loads(mpath.read_text()) if mpath.exists() else {}
    manifest["medicines"] = {"source": URL, "licence": "Public domain (US government work)", "file": "fda_ndc/ndctext.zip",
                             "sha256": digest, "products_used": n, "generics": len(generics), "brands": len(brands)}
    mpath.write_text(json.dumps(manifest, indent=1) + "\n")
    print(f"{n} products -> {len(generics)} generic names, {len(brands)} brand names; {OUT.stat().st_size // 1024} KB")


if __name__ == "__main__":
    main()
