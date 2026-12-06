// In-browser VERITAS classifiers: TF-IDF (1-2 grams) + 3 calibrated linear SVMs per language, exported from scikit-learn.
const VeritasModel = (() => {
  const models = {};
  async function loadOne(lang, url) {
    const r = await fetch(url); if (!r.ok) throw new Error("model load failed: " + lang);
    const M = await r.json();
    const terms = M.terms.split("\n"), index = new Map();
    for (let i = 0; i < terms.length; i++) index.set(terms[i], i);
    M.terms = null; M.index = index; models[lang] = M;
  }
  const load = (url) => loadOne("en", url);
  const loadArabic = (url) => models.ar ? Promise.resolve() : loadOne("ar", url);
  function tokens(text) {
    const s = text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
    return s.match(/[\p{L}\p{N}_]{2,}/gu) || [];
  }
  function detectLanguage(text) {
    const letters = (text.match(/\p{L}/gu) || []).length;
    if (!letters) return "unknown";
    const lat = (text.match(/\p{Script=Latin}/gu) || []).length / letters;
    const ar = (text.match(/\p{Script=Arabic}/gu) || []).length / letters;
    if (ar >= 0.6) return "ar";
    if (lat >= 0.6) return "en";
    return "other";
  }
  function predict(text, lang) {
    lang = lang || detectLanguage(text);
    if (lang !== "en" && lang !== "ar") return { unsupported: "language" };
    const M = models[lang]; if (!M) return { unsupported: "loading" };
    const tk = tokens(text), counts = new Map();
    // Text in another language written in the same script (French, Spanish, Persian, Urdu…) shares few words with the vocabulary.
    if (tk.length >= 5 && tk.filter((t) => M.index.has(t)).length / tk.length < 0.6) return { unsupported: "language" };
    const add = (g) => { const i = M.index.get(g); if (i !== undefined) counts.set(i, (counts.get(i) || 0) + 1); };
    for (let i = 0; i < tk.length; i++) { add(tk[i]); if (i + 1 < tk.length) add(tk[i] + " " + tk[i + 1]); }
    if (counts.size === 0) return { unsupported: "empty" };
    const shortText = counts.size < 30;
    let norm = 0; const vals = [];
    for (const [i, c] of counts) { const v = (1 + Math.log(c)) * M.idf[i]; vals.push([i, v]); norm += v * v; }
    norm = Math.sqrt(norm) || 1;
    let pReal = 0;
    for (let k = 0; k < M.w.length; k++) {
      let f = M.b[k];
      for (const [i, v] of vals) f += (v / norm) * M.w[k][i];
      pReal += 1 / (1 + Math.exp(M.a[k] * f + M.c[k]));
    }
    pReal /= M.w.length;
    const real = M.classes.indexOf("real") === 1 ? pReal : 1 - pReal;
    const label = real >= 0.5 ? "real" : "fake";
    const conf = Math.max(real, 1 - real);
    return { lang, label, shortText, lowConfidence: conf < 0.75, prediction: label === "real" ? "REAL NEWS" : "FAKE NEWS",
             confidence: Math.round(conf * 10000) / 100,
             disclaimer: lang === "ar"
               ? "Arabic model: trained on articles labelled by the credibility of their source website, not by fact-checking each claim. Treat the result as a style/source signal only (about 82% accuracy on its test set)."
               : "Automated dataset-based classification only; this result does not prove whether a claim is true or false." };
  }
  return { load, loadArabic, predict, detectLanguage };
})();
if (typeof module !== "undefined") module.exports = VeritasModel;
