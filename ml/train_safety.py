"""Train the meaning-based half of the safety check: MiniLM sentence vectors -> emergency / crisis / safe.

Input:  ml/data/safety_vectors.json (scripts/embed_safety.ts), from every message set that has already been seen:
        safety_train, safety_test, safety_fresh, crisis_dev. The blind set is never read here.
Output: public/models/safety-head.json, ml/reports/safety_head_cv.json

C is chosen by 5-fold cross-validated macro-F1. Thresholds come from the out-of-fold everyday messages: the lowest ones at
which at most 5% raise the full warning, and at most 12% the softer "maybe" line. Low thresholds are wanted: a false
alarm costs a warning, a miss more.
Usage: ml/.venv/bin/python ml/train_safety.py
"""
import json
from datetime import date
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict

ROOT = Path(__file__).resolve().parents[1]
LABELS = ["emergency", "crisis", "safe"]
GRID = [0.3, 1, 3, 10, 30, 100]
FALSE_ALARMS = {"": 0.05, "maybe": 0.12}


def main():
    data = json.loads((ROOT / "ml" / "data" / "safety_vectors.json").read_text())
    X, y = [], []
    for groups in data.values():
        for g, vecs in groups.items():
            X += vecs
            y += [LABELS.index(g)] * len(vecs)
    X, y = np.array(X), np.array(y)
    cv = StratifiedKFold(5, shuffle=True, random_state=42)
    model = lambda C: LogisticRegression(alpha=1 / C, max_iter=5000, class_weight="balanced")
    oof = {C: cross_val_predict(model(C), X, y, cv=cv, method="predict_proba") for C in GRID}
    f1 = {C: round(f1_score(y, P.argmax(1), average="macro"), 4) for C, P in oof.items()}
    C = max(f1, key=f1.get)
    P, safe = oof[C], y == 2
    thresholds, cv_recall = {}, {}
    for prefix, allowed in FALSE_ALARMS.items():
        for i, lab in enumerate(LABELS[:2]):
            name = prefix + lab.capitalize() if prefix else lab
            t = next(t for t in np.arange(0.05, 0.97, 0.01) if (P[safe, i] >= t).mean() <= allowed)
            thresholds[name] = round(float(t), 2)
            cv_recall[name] = round(float((P[y == i, i] >= t).mean()), 3)
    any_urgent = (P[:, 0] >= thresholds["emergency"]) | (P[:, 1] >= thresholds["crisis"])
    report = {"date": date.today().isoformat(), "messages": {lab: int((y == i).sum()) for i, lab in enumerate(LABELS)},
              "cv_macro_f1": {str(k): v for k, v in f1.items()}, "chosen_C": C, "thresholds": thresholds,
              "cv_model_alone": {"recall": cv_recall, "recall_any_urgent_help": round(float(any_urgent[~safe].mean()), 3),
                                 "false_alarm_rate": round(float(any_urgent[safe].mean()), 3)}}
    (ROOT / "ml" / "reports" / "safety_head_cv.json").write_text(json.dumps(report, indent=1) + "\n")
    clf = model(C).fit(X, y)
    head = {"labels": LABELS, "W": np.round(clf.coef_, 5).tolist(), "b": np.round(clf.intercept_, 5).tolist(),
            "thresholds": thresholds, "version": f"{report['date']} C={C}"}
    (ROOT / "public" / "models" / "safety-head.json").write_text(json.dumps(head) + "\n")
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
