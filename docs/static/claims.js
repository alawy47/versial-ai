// In-browser claim lookup: matches a claim against fact-checked claims (AraFacts) using character n-gram TF-IDF.
const ClaimCheck = (() => {
  let DB = null, inv = null, idf = null, ready = null;
  const norm = (t) => t.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ـ/g, "").replace(/\s+/g, " ").trim();
  function grams(t) {
    const out = [];
    for (const word of norm(t).split(" ")) {
      const w = " " + word + " ", L = w.length;
      for (let n = 3; n <= 5; n++) {
        let off = 0; out.push(w.slice(0, n));
        while (off + n < L) { off++; out.push(w.slice(off, off + n)); }
        if (off === 0) break;
      }
    }
    return out;
  }
  const counts = (arr) => { const m = new Map(); for (const g of arr) m.set(g, (m.get(g) || 0) + 1); return m; };
  function load(url) {
    if (ready) return ready;
    ready = fetch(url).then((r) => { if (!r.ok) throw new Error("claims db load failed"); return r.json(); }).then((db) => {
      DB = db; const N = db.length, df = new Map(), docs = db.map((x) => counts(grams(x.t)));
      for (const d of docs) for (const g of d.keys()) df.set(g, (df.get(g) || 0) + 1);
      idf = new Map(); for (const [g, c] of df) idf.set(g, Math.log((1 + N) / (1 + c)) + 1);
      inv = new Map();
      docs.forEach((d, i) => {
        let norm2 = 0; const tmp = [];
        for (const [g, c] of d) { const w = (1 + Math.log(c)) * idf.get(g); tmp.push([g, w]); norm2 += w * w; }
        const nn = Math.sqrt(norm2) || 1;
        for (const [g, w] of tmp) { let a = inv.get(g); if (!a) inv.set(g, (a = [])); a.push(i, w / nn); }
      });
      return db.length;
    });
    ready.catch(() => { ready = null; });
    return ready;
  }
  function search(q, k = 3) {
    const qc = counts(grams(q)), qv = []; let n2 = 0;
    for (const [g, c] of qc) { const i = idf.get(g); if (i === undefined) continue; const w = (1 + Math.log(c)) * i; qv.push([g, w]); n2 += w * w; }
    const qn = Math.sqrt(n2) || 1, score = new Map();
    for (const [g, w] of qv) { const a = inv.get(g); for (let j = 0; j < a.length; j += 2) score.set(a[j], (score.get(a[j]) || 0) + (w / qn) * a[j + 1]); }
    return [...score].sort((x, y) => y[1] - x[1]).slice(0, k).map(([i, s]) => Object.assign({ sim: s }, DB[i]));
  }
  const band = (s) => (s >= 0.6 ? "match" : s >= 0.5 ? "similar" : "none");
  return { load, search, band, grams, size: () => (DB ? DB.length : 0) };
})();
if (typeof module !== "undefined") module.exports = ClaimCheck;
