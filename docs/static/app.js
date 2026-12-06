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
  if (article.length < 1) {
    showError("Paste some text first.");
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
        : "No recognizable words in this text for the model. Try a longer text in English or Arabic.");
      return;
    }
    renderResult(data);
  } catch (error) {
    showError(error instanceof TypeError || /load failed/.test(error && error.message)
      ? "Could not download the model. Check your connection and try again."
      : "Could not analyze this article.");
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
  const sym = document.getElementById("result-symbol");
  if (data.shortText) {
    // Too little text for a reliable verdict: show UNCERTAIN, keep the raw lean as a small hint only.
    document.getElementById("prediction").textContent = "غير متأكد · UNCERTAIN";
    const lean = isFake ? "FAKE" : "REAL", lp = pct === null ? "—" : pct.toFixed(0) + "%";
    const lt = document.getElementById("label-text");
    lt.replaceChildren();
    const l1 = document.createElement("div"); l1.dir = "rtl"; l1.textContent = "النص قصير. الموديل يميل إلى " + lean + " (" + lp + ") لكن هذا غير موثوق.";
    const l2 = document.createElement("div"); l2.textContent = "Short text: the model leans " + lean + ", unreliable.";
    lt.append(l1, l2);
    document.getElementById("confidence").textContent = "—";
    document.getElementById("confidence-bar").style.width = "0%";
    sym.textContent = "?"; sym.style.background = "#3a3020"; sym.style.color = "#ffc872";
  } else {
    document.getElementById("prediction").textContent = data.lowConfidence ? `${title} ?` : title;
    document.getElementById("label-text").replaceChildren(document.createTextNode(data.lowConfidence
      ? `Low confidence: the model only slightly leans ${label}. Treat this as inconclusive.`
      : `Model label: ${label}`));
    document.getElementById("confidence").textContent = pct === null ? "Not provided" : `${pct.toFixed(2)}%`;
    document.getElementById("confidence-bar").style.width = pct === null ? "0%" : `${Math.max(0, Math.min(100, pct))}%`;
    sym.textContent = data.lowConfidence ? "?" : isFake ? "!" : "✓";
    sym.style.background = data.lowConfidence ? "#3a3020" : isFake ? "#3b2630" : "#18372f";
    sym.style.color = data.lowConfidence ? "#ffc872" : isFake ? "#ff9eaf" : "#65dfb4";
  }
  document.getElementById("disclaimer").textContent = (data.shortText ? "تنبيه: النص قصير جداً فلا يمكن الحكم عليه. الموديل يقرأ الأسلوب ويحتاج نصاً أطول (فقرة على الأقل). Short text: no verdict. " : "") + (data.disclaimer || "This is a dataset-trained text classifier. It does not independently fact-check claims.");
  const tag = document.getElementById("result-tag"); tag.textContent = data.shortText ? "NO VERDICT" : data.lowConfidence ? "LOW CONFIDENCE" : "COMPLETE";
  resultCard.hidden = false;
  resultCard.scrollIntoView({behavior:"smooth", block:"nearest"});
}

function showError(message) {
  errorBox.textContent = message;
  errorBox.hidden = false;
}
checkHealth();

// ---- Claim check (fact-check lookup) ----
const claimText = document.getElementById("claim-text");
const claimBtn = document.getElementById("claim-btn");
const claimMsg = document.getElementById("claim-msg");
const claimOut = document.getElementById("claim-results");
claimText.addEventListener("input", () => {
  document.getElementById("claim-count").textContent = `${claimText.value.length.toLocaleString()} characters`;
});
claimText.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") claimBtn.click(); });
const VERDICT = {
  F: ["false", "مفنَّد · False"], P: ["partly", "مضلِّل جزئياً · Partly false"], T: ["true", "صحيح · True"],
  S: ["other", "ساخر · Sarcasm"], U: ["other", "غير قابل للتحقق · Unverifiable"] };
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; if (cls === "claim-note") e.dir = "rtl"; return e; }
function renderClaims(results) {
  claimOut.replaceChildren();
  const best = results[0] || { sim: 0 }, b = ClaimCheck.band(best.sim);
  if (b === "none") {
    claimOut.append(el("div", "claim-note", "ما لقيت تدقيقاً لهذا الادعاء في القاعدة (أقرب نتيجة تشابهها " + Math.round(best.sim * 100) + "٪ فقط). هذا لا يعني أن الادعاء صحيح أو مزيف: القاعدة تغطي ادعاءات 2016–2021 فقط، وقد لا يكون الادعاء مدقَّقاً."));
    return;
  }
  if (b === "similar") claimOut.append(el("div", "claim-note", "أقرب نتيجة مشابهة وليست مطابقة مؤكدة. تأكد من النص قبل الاعتماد عليها."));
  results.filter((r) => ClaimCheck.band(r.sim) !== "none").forEach((r) => {
    const v = VERDICT[r.l] || VERDICT.U, item = el("article", "claim-item"), top = el("div", "claim-top");
    top.append(el("span", "claim-badge " + v[0], v[1]));
    const sim = el("span", "claim-sim"); sim.append("SIMILARITY ", el("b", "", Math.round(r.sim * 100) + "%")); top.append(sim);
    const text = el("p", "claim-text", r.t); text.dir = "auto";
    const meta = el("div", "claim-meta"); meta.append(el("span", "", r.s), el("span", "", r.d));
    const link = el("a", "", "Read the fact-check ↗"); link.href = r.u; link.target = "_blank"; link.rel = "noopener noreferrer"; meta.append(link);
    item.append(top, text, meta); claimOut.append(item);
  });
}
claimBtn.addEventListener("click", async () => {
  const q = claimText.value.trim(); claimMsg.hidden = true; claimMsg.dir = "auto"; claimOut.replaceChildren();
  const letters = (q.match(/\p{L}/gu) || []).length, ar = (q.match(/\p{Script=Arabic}/gu) || []).length;
  if (q.length < 15) { claimMsg.textContent = "اكتب ادعاءً من 15 حرفاً على الأقل."; claimMsg.dir = "rtl"; claimMsg.hidden = false; return; }
  if (!letters || ar / letters < 0.6) { claimMsg.textContent = "قاعدة الادعاءات عربية فقط. اكتب الادعاء بالعربية."; claimMsg.dir = "rtl"; claimMsg.hidden = false; return; }
  claimBtn.disabled = true; claimBtn.querySelector("span").textContent = "Searching…";
  try { await ClaimCheck.load("claims_db.json"); renderClaims(ClaimCheck.search(q, 3)); }
  catch { claimMsg.textContent = "تعذر تحميل قاعدة الادعاءات. أعد تحميل الصفحة."; claimMsg.dir = "rtl"; claimMsg.hidden = false; }
  finally { claimBtn.disabled = false; claimBtn.querySelector("span").textContent = "Search fact-checks"; }
});
