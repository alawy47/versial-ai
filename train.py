"""
Train the baseline TF-IDF + LinearSVC fake-news classifier.

Expected CSV columns:
    text,label
Labels should be: fake / real (case-insensitive), or 1 / 0.
For labels 1/0, this project treats 1=fake and 0=real.

Example:
    python train.py --data data/news.csv
"""
from pathlib import Path
import argparse
import re
import joblib
import pandas as pd
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from sklearn.metrics import classification_report, confusion_matrix, accuracy_score
from sklearn.calibration import CalibratedClassifierCV

BASE_DIR = Path(__file__).resolve().parent
MODEL_DIR = BASE_DIR / "models"

def normalize_label(value):
    s = str(value).strip().lower()
    if s in {"fake", "false", "1", "misleading"}:
        return "fake"
    if s in {"real", "true", "0", "genuine"}:
        return "real"
    raise ValueError(f"Unknown label: {value!r}. Use fake/real or 1/0.")

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--data", default="data/news.csv")
    parser.add_argument("--text-column", default="text")
    parser.add_argument("--label-column", default="label")
    args = parser.parse_args()

    data_path = Path(args.data)
    if not data_path.is_absolute():
        data_path = BASE_DIR / data_path
    if not data_path.exists():
        raise SystemExit(f"Dataset not found: {data_path}")

    df = pd.read_csv(data_path)
    if args.text_column not in df.columns or args.label_column not in df.columns:
        raise SystemExit(
            f"CSV must contain columns '{args.text_column}' and '{args.label_column}'. "
            f"Found: {list(df.columns)}"
        )
    df = df[[args.text_column, args.label_column]].dropna()
    df[args.text_column] = df[args.text_column].astype(str).str.strip()
    df = df[df[args.text_column].str.len() >= 30]
    df["target"] = df[args.label_column].map(normalize_label)

    if df["target"].nunique() != 2 or df["target"].value_counts().min() < 2:
        raise SystemExit("Need at least two examples for each class (fake and real).")

    X_train, X_test, y_train, y_test = train_test_split(
        df[args.text_column], df["target"], test_size=0.2,
        random_state=42, stratify=df["target"]
    )

    # Character n-grams help with spelling variations; word n-grams capture context.
    pipeline = Pipeline([
        ("tfidf", TfidfVectorizer(
            lowercase=True,
            strip_accents="unicode",
            ngram_range=(1, 2),
            min_df=2,
            max_features=150000,
            sublinear_tf=True
        )),
        ("classifier", CalibratedClassifierCV(LinearSVC(), cv=3))
    ])
    pipeline.fit(X_train, y_train)
    predictions = pipeline.predict(X_test)

    print("\n=== Evaluation on held-out test split ===")
    print("Accuracy:", round(accuracy_score(y_test, predictions), 4))
    print(classification_report(y_test, predictions, digits=4))
    print("Confusion matrix [fake, real]:")
    print(confusion_matrix(y_test, predictions, labels=["fake", "real"]))

    MODEL_DIR.mkdir(exist_ok=True)
    output = MODEL_DIR / "fake_news_pipeline.joblib"
    joblib.dump(pipeline, output)
    print(f"\nSaved trained model to: {output}")
    print("Important: check for duplicate articles and source leakage in your dataset.")

if __name__ == "__main__":
    main()
