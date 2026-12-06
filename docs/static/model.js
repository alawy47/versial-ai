// In-browser VERITAS classifiers: TF-IDF (1-2 grams) + calibrated linear SVMs, exported from scikit-learn.
// Optional model fields: "stop" (words removed before featurizing, as in training).
const VeritasModel = (() => {
  const models = {};
  const pending = {};
  function loadOne(lang, url) {
    if (models[lang]) return Promise.resolve();
    if (pending[lang]) return pending[lang];
    pending[lang] = fetch(url).then((r) => {
      if (!r.ok) throw new Error("model load failed: " + lang);
      return r.json();
    }).then((M) => {
      const terms = M.terms.split("\n"), index = new Map();
      for (let i = 0; i < terms.length; i++) index.set(terms[i], i);
      M.termList = terms; M.terms = null; M.index = index;
      M.stopSet = new Set((M.stop || []).map((w) => normalize(w, M)));
      models[lang] = M;
    }).finally(() => { delete pending[lang]; });
    return pending[lang];
  }
  const load = (url) => loadOne("en", url);
  const loadArabic = (url) => loadOne("ar", url);
  const isLoaded = (lang) => !!models[lang];
  // Must match training: NFKD, drop marks; optional Arabic letter folding (أإآٱ→ا، ى→ي، ة→ه، no tatweel).
  function normalize(s, M) {
    s = s.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
    if (M && M.arnorm) s = s.replace(/[أإآٱ]/g, "ا").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ـ/g, "");
    return s;
  }
  function tokens(text, M) {
    const tk = normalize(text, M).match(/[\p{L}\p{N}]{2,}/gu) || [];
    return M && M.stopSet.size ? tk.filter((t) => !M.stopSet.has(t)) : tk;
  }
  function detectLanguage(text) {
    const letters = (text.match(/\p{L}/gu) || []).length;
    if (!letters) return "unknown";
    const lat = (text.match(/\p{Script=Latin}/gu) || []).length / letters;
    const ar = (text.match(/\p{Script=Arabic}/gu) || []).length / letters;
    // Persian, Urdu, Kurdish… use the Arabic script plus their own letters.
    const nonArabic = (text.match(/[پچژگکیےۀٹڈڑںھۆێ]/gu) || []).length;
    if (ar >= 0.6) return nonArabic / letters > 0.01 ? "other" : "ar";
    if (lat >= 0.6) return "en";
    return "other";
  }
  function predict(text, lang) {
    lang = lang || detectLanguage(text);
    if (lang !== "en" && lang !== "ar") return { unsupported: "language" };
    const M = models[lang]; if (!M) return { unsupported: "loading" };
    const tk = tokens(text, M), counts = new Map();
    // Text in another language written in the same script (French, Spanish, Persian, Urdu…) shares few words with the vocabulary.
    const minKnown = lang === "ar" ? 0.35 : 0.6;
    if (tk.length >= 5 && tk.filter((t) => M.index.has(t)).length / tk.length < minKnown) return { unsupported: "language" };
    const add = (g) => { const i = M.index.get(g); if (i !== undefined) counts.set(i, (counts.get(i) || 0) + 1); };
    for (let i = 0; i < tk.length; i++) { add(tk[i]); if (i + 1 < tk.length) add(tk[i] + " " + tk[i + 1]); }
    if (counts.size === 0) return { unsupported: "empty" };
    const shortText = counts.size < 30;
    let norm = 0; const vals = [];
    for (const [i, c] of counts) { const v = (1 + Math.log(c)) * M.idf[i]; vals.push([i, v]); norm += v * v; }
    norm = Math.sqrt(norm) || 1;
    const K = M.w.length, contrib = new Map();
    let pPos = 0;
    for (let k = 0; k < K; k++) {
      let f = M.b[k];
      for (const [i, v] of vals) { const c = (v / norm) * M.w[k][i]; f += c; contrib.set(i, (contrib.get(i) || 0) + c / K); }
      pPos += 1 / (1 + Math.exp(M.a[k] * f + M.c[k]));
    }
    pPos /= K;
    const posIsReal = M.classes.indexOf("real") === 1;
    const real = posIsReal ? pPos : 1 - pPos;
    const label = real >= 0.5 ? "real" : "fake";
    const conf = Math.max(real, 1 - real);
    // Words that pushed the decision each way (positive weight = towards the positive class).
    const ranked = [...contrib].map(([i, c]) => [M.termList[i], posIsReal ? c : -c]).filter(([, c]) => Math.abs(c) > 1e-4);
    const towardsReal = ranked.filter(([, c]) => c > 0).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([t]) => t);
    const towardsFake = ranked.filter(([, c]) => c < 0).sort((x, y) => x[1] - y[1]).slice(0, 6).map(([t]) => t);
    return { lang, label, shortText, lowConfidence: conf < 0.75,
             confidence: Math.round(conf * 10000) / 100, towardsReal, towardsFake };
  }
  return { load, loadArabic, isLoaded, predict, detectLanguage };
})();
if (typeof module !== "undefined") module.exports = VeritasModel;
