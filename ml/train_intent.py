"""Train the assistant's intent head: MiniLM sentence vector -> one of 12 screens or "answer".

Input:  ml/data/intent_vectors.json (scripts/embed_intent.ts): the DEV set minus crisis/emergency items, plus the
        hand-written paraphrases. Crisis and emergency are not classes: the safety check runs first and always wins.
Output: public/models/intent-head.json, ml/reports/intent_head_cv.json
C is chosen by seeded 5-fold cross-validated accuracy; a majority-class baseline is reported next to it.
Usage: ml/.venv/bin/python ml/train_intent.py
"""
import json
from collections import Counter
from datetime import date
from pathlib import Path

import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import accuracy_score, f1_score
from sklearn.model_selection import StratifiedKFold, cross_val_predict

ROOT = Path(__file__).resolve().parents[1]
GRID = [0.3, 1, 3, 10, 30, 100]


def main():
    data = json.loads((ROOT / "ml" / "data" / "intent_vectors.json").read_text())
    labels = sorted(set(data["labels"]))
    X, y = np.array(data["vectors"]), np.array([labels.index(l) for l in data["labels"]])
    cv = StratifiedKFold(5, shuffle=True, random_state=42)
    model = lambda C: LogisticRegression(alpha=1 / C, max_iter=5000, class_weight="balanced")
    oof = {C: cross_val_predict(model(C), X, y, cv=cv) for C in GRID}
    acc = {C: round(accuracy_score(y, p), 4) for C, p in oof.items()}
    C = max(acc, key=acc.get)
    majority = Counter(y.tolist()).most_common(1)[0]
    report = {"date": date.today().isoformat(), "messages": dict(Counter(data["labels"])), "n": len(y), "seed": 42,
              "cv_accuracy_by_C": {str(k): v for k, v in acc.items()}, "chosen_C": C,
              "cv_accuracy": acc[C], "cv_macro_f1": round(f1_score(y, oof[C], average="macro"), 4),
              "majority_baseline": {"label": labels[majority[0]], "accuracy": round(majority[1] / len(y), 4)}}
    (ROOT / "ml" / "reports" / "intent_head_cv.json").write_text(json.dumps(report, indent=1) + "\n")
    clf = model(C).fit(X, y)
    head = {"labels": labels, "W": np.round(clf.coef_, 5).tolist(), "b": np.round(clf.intercept_, 5).tolist(),
            "version": f"{report['date']} C={C}"}
    (ROOT / "public" / "models" / "intent-head.json").write_text(json.dumps(head) + "\n")
    print(json.dumps(report, indent=1))


if __name__ == "__main__":
    main()
