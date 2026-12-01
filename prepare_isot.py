"""Prepare the official ISOT archive (Fake.csv + True.csv) into data/news.csv."""
from pathlib import Path
import pandas as pd

BASE = Path(__file__).resolve().parent
DATA = BASE / "data"

def main():
    fake_path = DATA / "Fake.csv"
    real_path = DATA / "True.csv"
    if not fake_path.exists() or not real_path.exists():
        raise SystemExit(
            "Put the extracted ISOT files Fake.csv and True.csv inside the data/ folder, then rerun."
        )

    fake = pd.read_csv(fake_path)
    real = pd.read_csv(real_path)

    def combine(df, label):
        title = df["title"].fillna("").astype(str) if "title" in df else ""
        body = df["text"].fillna("").astype(str) if "text" in df else ""
        if isinstance(title, str):
            text = body
        else:
            text = (title + ". " + body).str.strip()
        out = pd.DataFrame({"text": text, "label": label})
        out["text"] = out["text"].str.replace(r"\s+", " ", regex=True).str.strip()
        return out[out["text"].str.len() >= 30]

    merged = pd.concat([combine(fake, "fake"), combine(real, "real")], ignore_index=True)
    merged = merged.drop_duplicates(subset=["text"]).sample(frac=1, random_state=42).reset_index(drop=True)
    output = DATA / "news.csv"
    merged.to_csv(output, index=False, encoding="utf-8")
    print("Prepared:", output)
    print("Total articles:", len(merged))
    print("Class counts:")
    print(merged["label"].value_counts().to_string())
    print("\nNext run: python train.py --data data/news.csv")

if __name__ == "__main__":
    main()
