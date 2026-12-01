# VERITAS AI REST API

## Start the API
```bash
pip install -r requirements-api.txt
uvicorn api:app --reload
```
Local base URL: `http://127.0.0.1:8000`

Interactive Swagger interface: `http://127.0.0.1:8000/docs`

## Endpoints
- `GET /` — API information.
- `GET /health` — checks whether the trained model file exists.
- `POST /api/v1/predict` — classifies a news article.

## Request
```json
{
  "text": "Paste the complete news article here. At least 30 characters."
}
```

## Example response
```json
{
  "label": "fake",
  "prediction": "FAKE NEWS",
  "confidence": 87.42,
  "disclaimer": "Automated dataset-based classification only; this result does not prove whether a claim is true or false."
}
```

## cURL
```bash
curl -X POST "http://127.0.0.1:8000/api/v1/predict" \
  -H "Content-Type: application/json" \
  -d "{\"text\":\"Paste a sufficiently long news article here for model classification.\"}"
```

## Optional API key
PowerShell:
```powershell
$env:VERITAS_API_KEY="replace-with-a-long-random-secret"
uvicorn api:app --reload
```
Send header: `Authorization: Bearer replace-with-a-long-random-secret`.
If no key is configured, local development runs without authentication. Do not expose an unauthenticated development server publicly.

## Model requirement
The API expects `models/fake_news_pipeline.joblib`. Prepare a labelled dataset and train it first:
```bash
python prepare_isot.py
python train.py --data data/news.csv
```
Confidence is the model's classification confidence, not the probability that the claim is true.
