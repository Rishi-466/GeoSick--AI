"""Train the Area Scan head on DINOv2 features, choose settings on val, score the test split once.

Input:  ml/data/labels.csv (ml/prepare.py), ml/data/features.f32 + features.json (scripts/extract_features.ts)
Output: public/models/hazard-head.json  multinomial logistic regression, scaler folded into the weights
        ml/reports/hazard_eval.json

Chosen on val only:
  C          regularisation strength, by macro-F1
  threshold  the lowest confidence (0.30-0.90) at which answered val photos are at least 90% right; below it the app
             says it couldn't tell clearly. If none reaches 90%, the threshold with the best accuracy that still
             answers at least half the photos.
Then the test split is scored once.

--feedback FILE adds exported in-app answers (geosick-scan-feedback.json) to the training split only.
Usage: ml/.venv/bin/python ml/train.py [--feedback file.json]
"""
import argparse
import csv
import json
from datetime import date
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, confusion_matrix, f1_score, precision_recall_fscore_support
from sklearn.preprocessing import StandardScaler

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "ml" / "data"
LABELS = ["standing_water", "waste_sewage", "flooding", "mould_damp", "smoke_haze", "no_hazard"]  # = services/hazardScan.ts
GRID = [0.0001, 0.0003, 0.001, 0.003, 0.01, 0.03, 0.1, 0.3]


def fit(X, y, C):
    sc = StandardScaler().fit(X)
    clf = LogisticRegression(alpha=1 / C, max_iter=5000, class_weight="balanced").fit(sc.transform(X), y)
    W = clf.coef_ / sc.scale_
    b = clf.intercept_ - W @ sc.mean_
    return W, b


def prob(W, b, X):
    z = X @ W.T + b
    z -= z.max(axis=1, keepdims=True)
    e = np.exp(z)
    return e / e.sum(axis=1, keepdims=True)


def answered(y, P, t):
    """Accuracy on photos answered at confidence t, and the share answered."""
    ok = P.max(axis=1) >= t
    return (float((P[ok].argmax(1) == y[ok]).mean()) if ok.any() else 0.0), float(ok.mean())


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--feedback")
    args = ap.parse_args()
    rows = list(csv.DictReader(open(DATA / "labels.csv")))
    meta = json.loads((DATA / "features.json").read_text())
    X = np.fromfile(DATA / "features.f32", dtype=np.float32).reshape(meta["rows"], meta["dim"])
    assert len(rows) == len(X)
    y = np.array([LABELS.index(r["label"]) for r in rows])
    split = np.array([r["split"] for r in rows])
    tr, va, te = (split == s for s in ("train", "val", "test"))

    Xt, yt = X[tr], y[tr]
    if args.feedback:
        fb = [f for f in json.loads(Path(args.feedback).read_text()) if len(f["features"]) == X.shape[1] and f["label"] in LABELS]
        if fb:
            Xt = np.vstack([Xt, np.array([f["features"] for f in fb], dtype=np.float32)])
            yt = np.concatenate([yt, [LABELS.index(f["label"]) for f in fb]])
        print(f"feedback: {len(fb)} rows added to train")

    trials = []
    for C in GRID:
        W, b = fit(Xt, yt, C)
        P = prob(W, b, X[va])
        trials.append({"C": C, "val_macro_f1": round(f1_score(y[va], P.argmax(1), average="macro"), 4),
                       "val_accuracy": round(accuracy_score(y[va], P.argmax(1)), 4), "W": W, "b": b})
        print(C, trials[-1]["val_macro_f1"], trials[-1]["val_accuracy"])
    best = max(trials, key=lambda t: t["val_macro_f1"])
    W, b = best["W"], best["b"]

    curve = [(round(float(t), 2), *answered(y[va], prob(W, b, X[va]), t)) for t in np.arange(0.30, 0.901, 0.05)]
    good = [c for c in curve if c[1] >= 0.90]
    threshold = (min(good) if good else max((c for c in curve if c[2] >= 0.5), key=lambda c: c[1]))[0]

    # The single test evaluation.
    P = prob(W, b, X[te])
    pred = P.argmax(1)
    prec, rec, f1, n = precision_recall_fscore_support(y[te], pred, labels=range(len(LABELS)), zero_division=0)
    acc_t, cov_t = answered(y[te], P, threshold)
    ok = P.max(axis=1) >= threshold
    hazard = y[te] != LABELS.index("no_hazard")
    majority = np.bincount(y[tr], minlength=len(LABELS)).argmax()
    report = {
        "date": date.today().isoformat(), "features": "DINOv2-small int8, CLS + mean patch (768)",
        "counts": {s: {lab: int(((split == s) & (y == i)).sum()) for i, lab in enumerate(LABELS)} for s in ("train", "val", "test")},
        "uploaders": len({r["group"] for r in rows}), "feedback_rows": len(yt) - int(tr.sum()),
        "val": [{k: t[k] for k in ("C", "val_macro_f1", "val_accuracy")} for t in trials],
        "val_threshold_curve": [{"threshold": t, "accuracy_when_answered": round(a, 4), "answered": round(c, 4)} for t, a, c in curve],
        "chosen": {"C": best["C"], "threshold": threshold},
        "test": {
            "n": int(te.sum()), "accuracy": round(accuracy_score(y[te], pred), 4), "macro_f1": round(f1_score(y[te], pred, average="macro"), 4),
            "majority_class_accuracy": round(float((y[te] == majority).mean()), 4),
            "accuracy_when_answered": round(acc_t, 4), "answered": round(cov_t, 4),
            "hazard_photos_confidently_called_no_hazard": f"{int((hazard & ok & (pred == LABELS.index('no_hazard'))).sum())}/{int(hazard.sum())}",
            "per_class": {lab: {"precision": round(float(prec[i]), 3), "recall": round(float(rec[i]), 3), "f1": round(float(f1[i]), 3), "n": int(n[i])} for i, lab in enumerate(LABELS)},
            "confusion_rows_true_cols_pred": {"labels": LABELS, "matrix": confusion_matrix(y[te], pred, labels=range(len(LABELS))).tolist()},
        },
    }
    (ROOT / "ml" / "reports").mkdir(parents=True, exist_ok=True)
    (ROOT / "ml" / "reports" / "hazard_eval.json").write_text(json.dumps(report, indent=1) + "\n")
    head = {"dim": int(X.shape[1]), "labels": LABELS, "W": [[round(float(v), 6) for v in row] for row in W], "b": [round(float(v), 6) for v in b],
            "threshold": threshold, "version": f"{report['date']} C={best['C']}"}
    (ROOT / "public" / "models" / "hazard-head.json").write_text(json.dumps(head) + "\n")
    print(json.dumps({"chosen": report["chosen"], "test": report["test"]}, indent=1))


if __name__ == "__main__":
    main()
