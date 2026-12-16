"""Prepare the Area Scan photo set: hand-checked labels, groups, train/val/test splits and resized copies.

Labels come from the Wikimedia Commons category a photo was found in (see ml/download.py). Categories are noisy
(paintings, close-ups, unrelated photos), so every photo was looked at on contact sheets: titles in
ml/commons_review.json "drop" are left out, titles in "relabel" are ordinary scenes moved to no_hazard.

Groups: the Commons uploader, because one person often uploads near-copies of the same scene. A whole group goes to
one split. Splits: StratifiedGroupKFold(5, seed 42), stratified by label -> fold 0 test, fold 1 val, folds 2-4 train.

Output: ml/data/images/<label>/*.jpg (shortest side 256 px, EXIF rotation applied) and ml/data/labels.csv.
Usage: ml/.venv/bin/python ml/prepare.py
"""
import csv
import json
from collections import Counter
from pathlib import Path

import numpy as np
from PIL import Image, ImageOps
from sklearn.model_selection import StratifiedGroupKFold

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "ml" / "data" / "raw"
OUT = ROOT / "ml" / "data" / "images"


def main():
    manifest = json.loads((ROOT / "ml" / "data_manifest.json").read_text())
    review = json.loads((ROOT / "ml" / "commons_review.json").read_text())
    rows = []
    for label, items in manifest["photos"]["files"].items():
        dropped, moved = set(review["drop"].get(label, [])), set(review["relabel"].get(label, []))
        rows += [{"label": "no_hazard" if f["title"] in moved else label, "group": f["user"], "raw": RAW / f["file"]}
                 for f in items if f["title"] not in dropped]
    y = np.array([r["label"] for r in rows])
    groups = np.array([r["group"] for r in rows])
    split = np.empty(len(rows), dtype=object)
    for fold, (_, idx) in enumerate(StratifiedGroupKFold(5, shuffle=True, random_state=42).split(np.zeros(len(rows)), y, groups)):
        split[idx] = "test" if fold == 0 else "val" if fold == 1 else "train"

    with open(ROOT / "ml" / "data" / "labels.csv", "w", newline="") as fh:
        w = csv.writer(fh)
        w.writerow(["label", "group", "split", "path"])
        for r, s in zip(rows, split):
            dest = OUT / r["label"] / (r["raw"].stem + ".jpg")
            if not dest.exists():
                dest.parent.mkdir(parents=True, exist_ok=True)
                im = ImageOps.exif_transpose(Image.open(r["raw"])).convert("RGB")
                k = 256 / min(im.size)
                im.resize((round(im.width * k), round(im.height * k)), Image.Resampling.LANCZOS).save(dest, quality=92)
            w.writerow([r["label"], r["group"], s, dest.relative_to(ROOT)])
    for k, n in sorted(Counter((r["label"], s) for r, s in zip(rows, split)).items()):
        print(*k, n)
    print("photos:", len(rows), "uploaders:", len(set(groups)))


if __name__ == "__main__":
    main()
