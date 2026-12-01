---
title: VERITAS AI
emoji: 🛡️
colorFrom: indigo
colorTo: purple
sdk: docker
app_port: 7860
pinned: false
---

# VERITAS AI — Fake News Detection

A university research prototype for binary news-text classification. It includes:
- A baseline TF-IDF + calibrated Linear SVM training pipeline.
- A Flask web interface for analyzing text.
- An optional BERT fine-tuning experiment (`train_bert.py`).

> **Research limitation:** this model learns patterns in its labelled training dataset. It does not independently verify claims, sources, dates, or events. A confidence score is not the probability that a claim is true.

## 1. Requirements
- Python 3.10 or newer
- Internet only if downloading datasets or a pretrained BERT model
- For the baseline, a CPU is enough.

## 2. Install
```bash
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS/Linux:
source .venv/bin/activate

pip install -r requirements.txt
```

## 3. Prepare your dataset
Create `data/news.csv` with exactly these columns:

```csv
text,label
"Full news article text goes here ...",real
"Another article text goes here ...",fake
```

Accepted labels:
- `fake` / `real`
- or `1` / `0` where **1=fake** and **0=real**

Use a properly licensed, documented dataset. Do not use the tiny examples above as training data. Keep the original source, publication date, language, and dataset licence documented. Remove duplicate articles and avoid having near-duplicate versions of the same article in both train and test splits.

## 4. Prepare the official ISOT dataset
1. Download the ISOT Fake News Dataset from the University of Victoria page:
   https://onlineacademiccommunity.uvic.ca/isot/2022/11/27/fake-news-detection-datasets/
2. Extract `Fake.csv` and `True.csv` into the project's `data/` folder.
3. Run:
```bash
python prepare_isot.py
```
This combines the files into `data/news.csv`, maps labels, removes exact duplicate texts and prints class counts.

## 5. Train the baseline model
```bash
python train.py --data data/news.csv
```
The script prints accuracy, precision, recall, F1-score and a confusion matrix, then saves:
`models/fake_news_pipeline.joblib`

For a different CSV column naming:
```bash
python train.py --data data/news.csv --text-column article --label-column class
```

## 6. Run the web app
```bash
python app.py
```
Open `http://127.0.0.1:5000` in your browser.

The web interface will show a clear message until a trained model exists.

## 7. Optional BERT experiment
Install the extra packages:
```bash
pip install -r requirements-bert.txt
```
Then fine-tune:
```bash
# English dataset:
python train_bert.py --data data/news.csv --model bert-base-uncased

# Arabic dataset (choose a suitable Arabic pretrained checkpoint):
python train_bert.py --data data/news.csv --model aubmindlab/bert-base-arabertv02
```
BERT training may need substantial RAM/GPU memory. The script saves the model to `models/bert_fake_news`. The Flask app currently serves the baseline model; BERT is included as a separate academic experiment and must be integrated separately before serving it.

## 8. Suggested academic methodology
1. Define the task and label policy.
2. Describe dataset origin, licence, language, class balance and limitations.
3. Clean data and remove duplicates.
4. Split by source/time where possible, not only random rows, to reduce source leakage.
5. Train TF-IDF + SVM baseline.
6. Fine-tune BERT and compare both on the same held-out test set.
7. Report accuracy, precision, recall, macro-F1 and confusion matrix.
8. Perform error analysis on false positives and false negatives.
9. Discuss bias, misinformation changes over time, satire, and domain shift.

## 9. Project structure
```text
veritas_ai/
├── app.py
├── train.py
├── prepare_isot.py
├── train_bert.py
├── requirements.txt
├── requirements-bert.txt
├── data/
├── models/
├── static/style.css
└── templates/index.html
```

## 10. Important note for Arabic
For Arabic performance, train and test on a representative Arabic dataset. Do not claim Arabic support just because the UI contains Arabic labels. Report results separately for Arabic and English. Consider dialect, spelling variation, diacritics, transliteration and code-switching.


## REST API\nSee `API_GUIDE.md`. Install `requirements-api.txt`, then run `uvicorn api:app --reload`. Swagger docs are available at `/docs`.\n