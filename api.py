"""VERITAS AI REST API. Run: uvicorn api:app --reload"""
from pathlib import Path
import os
import joblib
from fastapi import FastAPI, HTTPException, Header
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "fake_news_pipeline.joblib"
API_KEY = os.getenv("VERITAS_API_KEY", "").strip()
_model, _mtime = None, None

app = FastAPI(
    title="VERITAS AI API",
    description="Dataset-trained fake-news text classifier. It does not independently fact-check claims.",
    version="1.0.0"
)
app.mount("/static", StaticFiles(directory=BASE_DIR / "static"), name="static")
origins = os.getenv("VERITAS_ALLOWED_ORIGINS", "*").split(",")
app.add_middleware(
    CORSMiddleware, allow_origins=[x.strip() for x in origins],
    allow_credentials=False, allow_methods=["GET", "POST"],
    allow_headers=["Content-Type", "Authorization"]
)

class AnalyzeRequest(BaseModel):
    text: str = Field(..., min_length=30, max_length=30000)

class AnalyzeResponse(BaseModel):
    label: str
    prediction: str
    confidence: float | None
    disclaimer: str

def get_model():
    global _model, _mtime
    if not MODEL_PATH.exists():
        return None
    current_mtime = MODEL_PATH.stat().st_mtime
    if _model is None or _mtime != current_mtime:
        _model = joblib.load(MODEL_PATH)
        _mtime = current_mtime
    return _model

def authorize(authorization):
    if API_KEY and authorization != f"Bearer {API_KEY}":
        raise HTTPException(status_code=401, detail="Missing or invalid API key.")

@app.get("/", response_class=HTMLResponse, include_in_schema=False)
def frontend():
    return (BASE_DIR / "templates" / "index.html").read_text(encoding="utf-8")

@app.get("/api")
def root():
    return {"name": "VERITAS AI API", "version": "1.0.0", "docs": "/docs",
            "health": "/health", "prediction_endpoint": "POST /api/v1/predict"}

@app.get("/health")
def health():
    return {"status": "ok", "model_loaded": MODEL_PATH.exists()}

@app.post("/api/v1/predict", response_model=AnalyzeResponse)
def predict(payload: AnalyzeRequest, authorization: str | None = Header(default=None)):
    authorize(authorization)
    model = get_model()
    if model is None:
        raise HTTPException(
            status_code=503,
            detail="Trained model missing. Prepare data and run: python train.py --data data/news.csv"
        )
    label = str(model.predict([payload.text])[0]).lower()
    confidence = None
    if hasattr(model, "predict_proba"):
        confidence = round(float(max(model.predict_proba([payload.text])[0])) * 100, 2)
    if label in {"fake", "1"}:
        label, prediction = "fake", "FAKE NEWS"
    elif label in {"real", "0"}:
        label, prediction = "real", "REAL NEWS"
    else:
        prediction = label.upper()
    return AnalyzeResponse(
        label=label, prediction=prediction, confidence=confidence,
        disclaimer="Automated dataset-based classification only; this result does not prove whether a claim is true or false."
    )
