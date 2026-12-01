const textArea = document.getElementById("news-text");
const count = document.getElementById("char-count");
const button = document.getElementById("analyze-btn");
const errorBox = document.getElementById("error-box");
const resultCard = document.getElementById("result-card");
button.disabled = true; // enabled once the model has loaded

textArea.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === "Enter") button.click();
});

textArea.addEventListener("input", () => {
  count.textContent = `${textArea.value.length.toLocaleString()} characters`;
});

async function checkHealth() {
  const status = document.getElementById("engine-status");
  const caption = document.getElementById("model-caption");
  try {
    await VeritasModel.load("model.json");
    status.textContent = "Model loaded in your browser";
    caption.textContent = "Runs locally · nothing is uploaded";
    setModelStatus("READY", "ready");
    button.disabled = false;
  } catch {
    status.textContent = "Model failed to load";
    caption.textContent = "Reload the page";
    setModelStatus("OFFLINE", "offline");
  }
}

function setModelStatus(text, cls) {
  const el = document.getElementById("model-status");
  el.textContent = text;
  el.className = cls;
}

button.addEventListener("click", async () => {
  const article = textArea.value.trim();
  errorBox.hidden = true;
  resultCard.hidden = true;
  if (article.length < 30) {
    showError("Please enter at least 30 characters of article text.");
    return;
  }
  button.disabled = true;
  button.querySelector("span").textContent = "Analyzing…";
  try {
    await new Promise((r) => setTimeout(r, 50));
    const lang = VeritasModel.detectLanguage(article);
    if (lang === "ar") await VeritasModel.loadArabic("model_ar.json");
    const data = VeritasModel.predict(article, lang);
    if (data.unsupported) {
      showError(data.unsupported === "language"
        ? "Supported languages: English and Arabic. Paste a news article in one of them."
        : "Text is too short for a reliable result. Paste a full news article (at least 2-3 sentences). This tool detects writing style, it cannot verify facts or answer questions.");
      return;
    }
    renderResult(data);
  } catch (error) {
    const offline = error instanceof TypeError; // network failure / server asleep
    showError(offline ? "Could not reach the server. If it was idle, it may be waking up — wait 30–60 seconds and try again." : (error.message || "Could not analyze this article."));
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = "Analyze article";
  }
});

function renderResult(data) {
  const label = String(data.label ?? data.prediction ?? "Unknown");
  const normalized = label.toLowerCase();
  const isFake = normalized.includes("fake");
  const title = isFake ? "FAKE NEWS" : normalized.includes("real") ? "REAL NEWS" : label.toUpperCase();
  const rawConfidence = Number(data.confidence);
  const pct = Number.isFinite(rawConfidence) ? (rawConfidence <= 1 ? rawConfidence * 100 : rawConfidence) : null;
  document.getElementById("prediction").textContent = title;
  document.getElementById("label-text").textContent = `Model label: ${label}`;
  document.getElementById("confidence").textContent = pct === null ? "Not provided" : `${pct.toFixed(2)}%`;
  document.getElementById("confidence-bar").style.width = pct === null ? "0%" : `${Math.max(0, Math.min(100, pct))}%`;
  document.getElementById("result-symbol").textContent = isFake ? "!" : "✓";
  document.getElementById("result-symbol").style.background = isFake ? "#3b2630" : "#18372f";
  document.getElementById("result-symbol").style.color = isFake ? "#ff9eaf" : "#65dfb4";
  document.getElementById("disclaimer").textContent = data.disclaimer || "This is a dataset-trained text classifier. It does not independently fact-check claims.";
  resultCard.hidden = false;
  resultCard.scrollIntoView({behavior:"smooth", block:"nearest"});
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}
checkHealth();