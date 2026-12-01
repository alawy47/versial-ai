from pathlib import Path
import joblib
import pandas as pd
from flask import Flask, render_template, request, jsonify

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "models" / "fake_news_pipeline.joblib"
app = Flask(__name__)

def load_model():
    if not MODEL_PATH.exists():
        return None
    return joblib.load(MODEL_PATH)

@app.route("/", methods=["GET"])
def home():
    return render_template("index.html", ready=MODEL_PATH.exists())

@app.route("/api/analyze", methods=["POST"])
def analyze():
    payload = request.get_json(silent=True) or {}
    text = (payload.get("text") or "").strip()
    if len(text) < 30:
        return jsonify({"error": "أدخل نصاً أطول (30 حرفاً على الأقل) حتى يكون التحليل مفيداً."}), 400

    model = load_model()
    if model is None:
        return jsonify({
            "error": "الموديل غير مدرّب بعد. أضف Dataset بصيغة CSV ثم شغّل train.py. راجع README."
        }), 503

    prediction = str(model.predict([text])[0])
    probabilities = None
    confidence = None
    if hasattr(model, "predict_proba"):
        probabilities = model.predict_proba([text])[0]
        confidence = float(max(probabilities)) * 100

    label_map = {
        "fake": ("FAKE NEWS", "خبر مصنّف كمزيّف"),
        "real": ("REAL NEWS", "خبر مصنّف كحقيقي"),
        "1": ("FAKE NEWS", "خبر مصنّف كمزيّف"),
        "0": ("REAL NEWS", "خبر مصنّف كحقيقي"),
    }
    title, arabic = label_map.get(prediction.lower(), (prediction.upper(), prediction))
    return jsonify({
        "prediction": prediction,
        "title": title,
        "arabic": arabic,
        "confidence": round(confidence, 1) if confidence is not None else None,
        "disclaimer": "هذه نتيجة تصنيف آلي مبنية على بيانات التدريب، وليست إثباتاً مستقلاً لصحة الخبر."
    })

@app.route("/api/status")
def status():
    return jsonify({"model_trained": MODEL_PATH.exists()})

if __name__ == "__main__":
    app.run(debug=True)
