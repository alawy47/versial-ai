"""Train the English VERITAS model on several sources and export it for the browser (docs/model.json).

Sources (Hugging Face, download the parquet files into data/english/):
  - WELFake (72k articles merged from Kaggle, McIntire, Reuters and BuzzFeed Political):
      davanstrien/WELFake  data/train-00000-of-00001-290868f0a36350c5.parquet  -> welfake.parquet
  - GossipCop, celebrity and entertainment news checked by fact-checkers (FakeNewsNet):
      LittleFish-Coder/Fake_News_GossipCop  data/*.parquet (columns text,label)   -> gossipcop.parquet
  - PolitiFact (FakeNewsNet): LittleFish-Coder/Fake_News_PolitiFact  data/*.parquet -> politifact.parquet
Labels in all three: 0 = real, 1 = fake.

The "(Reuters) -" datelines are removed: 61% of WELFake's real articles carry one and no fake article does,
so a model could otherwise learn "Reuters = real" instead of anything about the writing.

Usage: python train_english.py data/english docs/model.json
"""
import json, re, sys, time
import numpy as np, pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import balanced_accuracy_score
from sklearn.model_selection import train_test_split
from sklearn.svm import LinearSVC

SRC = sys.argv[1] if len(sys.argv) > 1 else "data/english"
OUT = sys.argv[2] if len(sys.argv) > 2 else "docs/model.json"
C, MAX_FEATURES = 0.25, 200000

w = pd.read_parquet(f"{SRC}/welfake.parquet").fillna("")
w["x"] = w.title + " " + w.text; w["src"] = "general news (WELFake)"
g = pd.read_parquet(f"{SRC}/gossipcop.parquet"); g["x"] = g.text; g["src"] = "celebrity news (GossipCop)"
p = pd.read_parquet(f"{SRC}/politifact.parquet"); p["x"] = p.text; p["src"] = "politics (PolitiFact)"
d = pd.concat([x[["x", "label", "src"]] for x in (w, g, p)])

DATELINE = re.compile(r"^.{0,120}?\((?:Reuters|AP|AFP)\)\s*[-–—]\s*", re.S)
def prep(t):
    t = DATELINE.sub("", t)
    t = re.sub(r"\b(?:Reuters|REUTERS)\b", "", t)
    return re.sub(r"\s+", " ", t).strip()
d["x"] = d.x.astype(str).map(prep)
d = d[d.x.str.len() >= 80]
d = d.assign(k=d.x.str.lower().str[:300]).drop_duplicates("k")
d["y"] = np.where(d.label == 1, "fake", "real")
print(d.groupby("src").y.value_counts().to_dict())
tr, te = train_test_split(d, test_size=0.15, random_state=42, stratify=d.src + d.y)

t0 = time.time()
vec = TfidfVectorizer(lowercase=True, strip_accents="unicode", ngram_range=(1, 2), min_df=3,
                      max_features=MAX_FEATURES, sublinear_tf=True, dtype=np.float32)
A = vec.fit_transform(tr.x)
clf = CalibratedClassifierCV(LinearSVC(C=C, class_weight="balanced"), cv=3, ensemble=False).fit(A, tr.y)
print("fit", round(time.time() - t0), "s")

pred = clf.predict(vec.transform(te.x))
print(f"\nall sources: accuracy {(pred == te.y.values).mean() * 100:.2f}% on {len(te):,} test articles")
for s in sorted(te.src.unique()):
    m = (te.src == s).values
    print(f"  {s}: accuracy {(pred[m] == te.y.values[m]).mean() * 100:.2f}%, "
          f"balanced {balanced_accuracy_score(te.y.values[m], pred[m]) * 100:.2f}% (n={m.sum():,})")

terms = [None] * len(vec.vocabulary_)
for k, v in vec.vocabulary_.items(): terms[v] = k
cal = clf.calibrated_classifiers_
out = {"terms": "\n".join(terms), "idf": np.round(vec.idf_, 3).tolist(),
       "w": [np.round(c.estimator.coef_[0], 3).tolist() for c in cal],
       "b": [float(c.estimator.intercept_[0]) for c in cal],
       "a": [float(c.calibrators[0].a_) for c in cal], "c": [float(c.calibrators[0].b_) for c in cal],
       "classes": list(clf.classes_)}
json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
sample = te.sample(300, random_state=1)
json.dump({"text": sample.x.tolist(), "label": sample.y.tolist(),
           "proba_real": clf.predict_proba(vec.transform(sample.x))[:, list(clf.classes_).index("real")].tolist()},
          open("data/model_en_check.json", "w", encoding="utf-8"), ensure_ascii=False)
print("wrote", OUT)
