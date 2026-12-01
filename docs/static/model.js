// In-browser VERITAS classifier: TF-IDF (1-2 grams) + 3 calibrated linear SVMs, exported from scikit-learn.
const VeritasModel = (() => {
  let M = null, index = null;
  async function load(url) {
    const r = await fetch(url); if (!r.ok) throw new Error("model load failed");
    M = await r.json();
    const terms = M.terms.split("\n"); index = new Map();
    for (let i = 0; i < terms.length; i++) index.set(terms[i], i);
    M.terms = null;
  }
  function tokens(text) {
    const s = text.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "");
    return s.match(/[\p{L}\p{N}_]{2,}/gu) || [];
  }
  function predict(text) {
    const tk = tokens(text), counts = new Map();
    const add = (g) => { const i = index.get(g); if (i !== undefined) counts.set(i, (counts.get(i) || 0) + 1); };
    for (let i = 0; i < tk.length; i++) { add(tk[i]); if (i + 1 < tk.length) add(tk[i] + " " + tk[i + 1]); }
    const letters = (text.match(/\p{L}/gu) || []).length;
    const latin = (text.match(/\p{Script=Latin}/gu) || []).length;
    const known = counts.size;
    if (letters > 0 && latin / letters < 0.6) return { unsupported: "language" };
    if (known < 30) return { unsupported: "short" };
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
    return { label, prediction: label === "real" ? "REAL NEWS" : "FAKE NEWS",
             confidence: Math.round(Math.max(real, 1 - real) * 10000) / 100,
             disclaimer: "Automated dataset-based classification only; this result does not prove whether a claim is true or false." };
  }
  return { load, predict };
})();
if (typeof module !== "undefined") module.exports = VeritasModel;
