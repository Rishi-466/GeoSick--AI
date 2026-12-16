"""Download the photo set for the Area Scan hazard check and record SHA-256 checksums.

  Photos -> ml/data/raw/<class>/   (git-ignored, about 60 MB)
    Wikimedia Commons photos, 500 px thumbnails. Every file keeps its own free licence (CC0, CC BY, CC BY-SA or
    public domain), recorded with the uploader in ml/data_manifest.json.
    Classes and where their photos come from (Commons categories, walked 1-2 levels deep):
      standing_water  Puddles
      waste_sewage    Litter, Garbage dumps, Illegal dumping, Waste in India, Open sewers
      flooding        Floods
      mould_damp      Mold on buildings, Damp, Efflorescence, Water damage
      smoke_haze      the hand-checked smog and haze photos of the sister project GeoTrace (ml/commons_seed.json)
      no_hazard       Quality images of streams, street furniture, streets and parks, rooms of all kinds, walls, villages,
                      plus the hand-checked blue-sky photos of GeoTrace (ml/commons_seed.json)
    The first run walks the categories and writes the file list into the manifest; later runs download exactly
    the files listed there, so the set does not change when Commons categories change.
  Models -> public/models/  (committed; this re-creates them), int8 ONNX, Apache-2.0
    dinov2-small/  onnx-community/dinov2-small (facebook/dinov2-small): photo features
    minilm/        Xenova/all-MiniLM-L6-v2 (sentence-transformers): sentence meaning for the safety check

Be gentle: Commons rate-limits fast anonymous clients, so every API call waits 2 s. Resumable.
Usage (from the repo root): ml/.venv/bin/python ml/download.py
"""
import hashlib
import json
import random
import re
import time
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "ml" / "data" / "raw"
MANIFEST = ROOT / "ml" / "data_manifest.json"
UA = {"User-Agent": "geosick-ml/1.0 (dataset build script)"}
API = "https://commons.wikimedia.org/w/api.php"
PAUSE = 2.0
FREE = ("cc0", "cc by", "cc-by", "public domain", "pd")
MODELS = {
    "dinov2-small": ("onnx-community/dinov2-small", "8b1f705a3a7f6f062f6bdd21986c1583d3ef105d",
                     ["config.json", "preprocessor_config.json", "onnx/model_quantized.onnx"]),
    "minilm": ("Xenova/all-MiniLM-L6-v2", "751bff37182d3f1213fa05d7196b954e230abad9",
               ["config.json", "tokenizer.json", "tokenizer_config.json", "special_tokens_map.json", "onnx/model_quantized.onnx"]),
}

ROOTS = {
    "standing_water": (["Puddles"], 2, 260),
    "waste_sewage": (["Litter", "Garbage dumps", "Illegal dumping", "Waste in India", "Open sewers"], 2, 300),
    "flooding": (["Floods"], 2, 260),
    "mould_damp": (["Mold on buildings", "Damp"], 2, 200),
    "no_hazard": (["Quality images of streams", "Quality images of street furniture in North Rhine-Westphalia"], 1, 200),
}
# Added after the first review: few usable mould photos (the category "Damp" turned out to hold a seaside town of that
# name), and no ordinary rooms or streets among the photos without a hazard. (category, how many), files directly in it.
EXTRA = {
    "mould_damp": [("Efflorescence", 34), ("Water damage", 10)],
    "no_hazard": [("Living rooms", 35), ("Bathrooms", 35), ("Kitchens", 35), ("Bedrooms", 35), ("Empty rooms", 30),
                  ("Walls", 25), ("Quality images of streets", 40), ("Quality images of parks", 30), ("Villages in India", 40)],
}
SKIP_CATS = ("art", "painting", "map", "chart", "diagram", "video", "logo", "drawing", "illustration", "poster", "stamp",
             "postcard", "aerial", "satellite", "microscop", "culture", "fossil", "museum", "people", "portrait", "sign")


def get_json(url: str):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=60) as r:
        return json.load(r)


def api(**params):
    params.update(format="json", action="query", maxlag=5)
    url = API + "?" + urllib.parse.urlencode(params)
    for attempt in range(8):
        time.sleep(PAUSE)
        try:
            r = get_json(url)
            if "error" not in r:
                return r
        except Exception:
            pass
        time.sleep(20 * (attempt + 1))
    raise SystemExit("Commons API failed: " + url)


def crawl(label: str, roots: list, max_depth: int, cap: int):
    seen, titles, queue = set(), [], [(c, 0) for c in roots]
    while queue and len(titles) < cap * 4:
        cat, depth = queue.pop(0)
        if cat in seen or (depth > 0 and any(w in cat.lower() for w in SKIP_CATS)):
            continue
        seen.add(cat)
        cont = {}
        while True:
            r = api(list="categorymembers", cmtitle="Category:" + cat, cmtype="file|subcat", cmlimit=500, **cont)
            for m in r["query"]["categorymembers"]:
                if m["ns"] == 14 and depth < max_depth:
                    queue.append((m["title"][9:], depth + 1))
                elif m["ns"] == 6 and m["title"].lower().endswith((".jpg", ".jpeg")):
                    titles.append(m["title"])
            if "continue" not in r:
                break
            cont = {"cmcontinue": r["continue"]["cmcontinue"]}
        print(f"{label}: {len(titles)} files after {cat}", flush=True)
    titles = list(dict.fromkeys(titles))
    out = []
    for i in range(0, len(titles), 50):
        r = api(prop="imageinfo", titles="|".join(titles[i:i + 50]), iiprop="url|user|extmetadata|size", iiurlwidth=500)
        for page in r["query"]["pages"].values():
            ii = (page.get("imageinfo") or [None])[0]
            if not ii or ii["width"] < 500 or "thumburl" not in ii:
                continue
            lic = ii.get("extmetadata", {}).get("LicenseShortName", {}).get("value", "")
            if not lic.lower().startswith(FREE):
                continue
            out.append({"title": page["title"], "user": ii["user"], "licence": lic, "url": ii["thumburl"], "page": ii["descriptionurl"]})
    out.sort(key=lambda f: f["title"])
    random.Random(42).shuffle(out)
    return sorted(out[:cap], key=lambda f: f["title"])


def sha256(path: Path) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        while chunk := f.read(1 << 20):
            h.update(chunk)
    return h.hexdigest()


def fetch(url: str, dest: Path):
    if dest.exists():
        return
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r, open(tmp, "wb") as f:
        while chunk := r.read(1 << 20):
            f.write(chunk)
    tmp.rename(dest)


def file_name(title: str, used: set) -> str:
    name = re.sub(r"[^A-Za-z0-9._-]+", "_", title[5:])[:120]
    if name.lower() in used:  # non-Latin titles can clean up to the same name; case-insensitive file systems too
        name = hashlib.sha1(title.encode()).hexdigest()[:8] + "_" + name
    used.add(name.lower())
    return name


def main():
    old = json.loads(MANIFEST.read_text()) if MANIFEST.exists() else {}
    lists = old.get("photos", {}).get("files")
    crawl_cache = ROOT / "ml" / "data" / "commons_list.json"
    if not lists and crawl_cache.exists():
        lists = json.loads(crawl_cache.read_text())
    if not lists:
        seed = json.loads((ROOT / "ml" / "commons_seed.json").read_text())
        lists = {label: crawl(label, *root) for label, root in ROOTS.items()}
        for label, cats in EXTRA.items():
            for cat, n in cats:
                have = {f["title"] for items in lists.values() for f in items}
                lists[label] += [f for f in crawl(label, [cat], 0, n) if f["title"] not in have]
        lists["smoke_haze"] = seed["smoke_haze"]
        lists["no_hazard"] = lists["no_hazard"] + seed["sky_clear"][::2]  # half the blue-sky set, so sky does not dominate
        crawl_cache.parent.mkdir(parents=True, exist_ok=True)
        crawl_cache.write_text(json.dumps(lists))
    for label, items in lists.items():
        used = set()
        for f in items:
            dest = RAW / label / file_name(f["title"], used)
            for attempt in range(5):
                try:
                    if not dest.exists():
                        fetch(f["url"], dest)
                        time.sleep(1.0)
                    break
                except Exception:
                    time.sleep(20 * (attempt + 1))
            if not dest.exists():
                print("skipped (could not download)", f["title"], flush=True)
                continue
            digest = sha256(dest)
            if f.get("sha256") and f["sha256"] != digest:
                raise SystemExit(f"checksum mismatch: {dest}")
            f["file"], f["sha256"] = f"{label}/{dest.name}", digest
        print(label, sum("file" in f for f in items), "photos", flush=True)
    lists = {label: [f for f in items if "file" in f] for label, items in lists.items()}
    manifest = {**old, "photos": {"source": "Wikimedia Commons", "roots": {k: v[0] + [c for c, _ in EXTRA.get(k, [])] for k, v in ROOTS.items()}, "files": lists}, "models": {}}
    for name, (repo, rev, paths) in MODELS.items():
        for p in paths:
            dest = ROOT / "public" / "models" / name / p
            fetch(f"https://huggingface.co/{repo}/resolve/{rev}/{p}", dest)
            manifest["models"][f"{name}/{p}"] = {"repo": repo, "revision": rev, "licence": "Apache-2.0", "sha256": sha256(dest)}
    MANIFEST.write_text(json.dumps(manifest, indent=1) + "\n")
    print("wrote ml/data_manifest.json:", {k: len(v) for k, v in lists.items()})


if __name__ == "__main__":
    main()
