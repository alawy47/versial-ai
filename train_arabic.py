"""Train the Arabic VERITAS model and export it for the browser (docs/model_ar.json).

Data: Nahla-yasmine/arabic_fake_news on Hugging Face (final_data.csv: title,text,label).
  curl -L -o data/arabic_fake_news.csv \
    https://huggingface.co/datasets/Nahla-yasmine/arabic_fake_news/resolve/main/final_data.csv

Why the cleaning matters: in this dataset the article bodies were published with stopwords,
month names and number words already removed, while the titles kept them. Real articles pasted
by users are full of those words, so the old model met word pairs it had never seen. We derive
the removed-word list from the data (words common in titles that never occur in bodies), strip it
from titles and from user input alike (the list ships inside the model JSON), and also train on
titles and short excerpts so that a single paragraph gets a sensible prediction.

Usage: python train_arabic.py data/arabic_fake_news.csv docs/model_ar.json
"""
import collections, json, re, sys, time, unicodedata
import numpy as np, pandas as pd
from sklearn.calibration import CalibratedClassifierCV
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics import classification_report, confusion_matrix
from sklearn.model_selection import train_test_split
from sklearn.svm import LinearSVC

SRC = sys.argv[1] if len(sys.argv) > 1 else "data/arabic_fake_news.csv"
OUT = sys.argv[2] if len(sys.argv) > 2 else "docs/model_ar.json"
ARNORM = False         # folding أإآ→ا, ى→ي, ة→ه tested slightly worse; the browser supports it if enabled
C, MAX_FEATURES, EXCERPT_WEIGHT = 0.25, 200000, 0.4

d = pd.read_csv(SRC).fillna("")[["title", "text", "label"]]
d = d[d.label.isin(["fake", "real"])]

# 1) Words removed from the bodies: frequent in titles, absent from bodies.
body = collections.Counter(w for t in d.text for w in t.split())
head = collections.Counter(w for t in d.title for w in re.findall(r"[ء-ي]+", t))
STOP = [w for w, n in head.most_common() if n >= 20 and body[w] == 0 and len(w) >= 2]
print(len(STOP), "removed words, e.g.", " ".join(STOP[:25]))

AR = str.maketrans({"أ": "ا", "إ": "ا", "آ": "ا", "ٱ": "ا", "ى": "ي", "ة": "ه", "ـ": ""})
TOK = re.compile(r"[^\W_]{2,}")
def norm(t):
    t = unicodedata.normalize("NFKD", t.lower())
    t = "".join(c for c in t if not unicodedata.combining(c))
    return t.translate(AR) if ARNORM else t
STOPN = {norm(w) for w in STOP}
def clean(t):
    return " ".join(w for w in TOK.findall(norm(t)) if w not in STOPN)

d["full"] = (d.title + " " + d.text).map(clean)
d = d[d.full.str.len() >= 60].drop_duplicates("full").drop_duplicates("text")
print(d.label.value_counts().to_dict())
tr, te = train_test_split(d, test_size=0.15, random_state=42, stratify=d.label)

rng = np.random.default_rng(0)
def excerpt(c, n=35):
    w = c.split()
    if len(w) <= n: return c
    i = rng.integers(0, len(w) - n); return " ".join(w[i:i + n])

# 2) Training set: full articles + titles + short excerpts (same labels).
tt = tr.title.map(clean); has_t = tt.str.len() > 0
X = pd.concat([tr.full, tt[has_t], tr.text.map(clean).map(excerpt)])
y = np.concatenate([tr.label.values, tr.label.values[has_t.values], tr.label.values])
# Down-weight titles/excerpts so full-article accuracy is kept while short-text accuracy rises.
sw = np.concatenate([np.ones(len(tr)), np.full(int(has_t.sum()) + len(tr), EXCERPT_WEIGHT)])

t0 = time.time()
vec = TfidfVectorizer(lowercase=False, token_pattern=r"\S+", ngram_range=(1, 2), min_df=3,
                      max_features=MAX_FEATURES, sublinear_tf=True, dtype=np.float32)
vec.fit(tr.full.sample(min(len(tr), 120000), random_state=0))  # vocabulary from a sample (memory)
# ensemble=False: one SVM on all data + sigmoid fitted on cross-validated scores (one weight vector, smaller file).
clf = CalibratedClassifierCV(LinearSVC(C=C), cv=3, ensemble=False).fit(vec.transform(X), y, sample_weight=sw)
print("fit", round(time.time() - t0), "s")

tests = {"full article": te.full, "title only": te.title.map(clean), "35-word excerpt": te.text.map(clean).map(excerpt)}
for name, x in tests.items():
    p = clf.predict(vec.transform(x))
    print(f"\n== {name}: accuracy {(p == te.label.values).mean() * 100:.2f}%")
    if name == "full article":
        print(classification_report(te.label, p, digits=4)); print(confusion_matrix(te.label, p, labels=["fake", "real"]))

terms = [None] * len(vec.vocabulary_)
for k, v in vec.vocabulary_.items(): terms[v] = k
cal = clf.calibrated_classifiers_
out = {"terms": "\n".join(terms), "idf": np.round(vec.idf_, 3).tolist(),
       "w": [np.round(c.estimator.coef_[0], 3).tolist() for c in cal],
       "b": [float(c.estimator.intercept_[0]) for c in cal],
       "a": [float(c.calibrators[0].a_) for c in cal], "c": [float(c.calibrators[0].b_) for c in cal],
       "classes": list(clf.classes_), "stop": STOP, "arnorm": ARNORM}
json.dump(out, open(OUT, "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
# Reference probabilities so the browser port can be checked against scikit-learn.
sample = te.sample(300, random_state=1)
json.dump({"text": (sample.title + " " + sample.text).tolist(), "label": sample.label.tolist(),
           "proba_real": clf.predict_proba(vec.transform(sample.full))[:, list(clf.classes_).index("real")].tolist()},
          open("data/model_ar_check.json", "w", encoding="utf-8"), ensure_ascii=False)
print("wrote", OUT)
