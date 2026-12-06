// In-browser claim lookup: matches a claim against published fact-checks with TF-IDF cosine similarity.
// Arabic uses character 3–5 grams (handles prefixes and spelling variants); English uses words and word pairs.
const ClaimCheck = (() => {
  const DBS = {};
  const EN_STOP = new Set("a an the and or but if of to in on at by for with from as is are was were be been being it its this that these those there their they them he she his her we our you your i me my not no do does did has have had will would can could should may might than then so such into over about after before also just very more most other some any all says said claim claims video photo image shows show".split(" "));
  const normAr = (t) => t.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/ى/g, "ي").replace(/ة/g, "ه").replace(/ـ/g, "").replace(/\s+/g, " ").trim();
  function gramsAr(t) {
    const out = [];
    for (const word of normAr(t).split(" ")) {
      const w = " " + word + " ", L = w.length;
      for (let n = 3; n <= 5; n++) {
        let off = 0; out.push(w.slice(0, n));
        while (off + n < L) { off++; out.push(w.slice(off, off + n)); }
        if (off === 0) break;
      }
    }
    return out;
  }
  const SYN = { coronavirus: "covid", covid19: "covid", corona: "covid", sars: "covid", jab: "vaccine", jabs: "vaccine", vax: "vaccine", vaccination: "vaccine", vaccinated: "vaccine", america: "usa", american: "usa", uk: "britain", british: "britain" };
  const stem = (w) => { w = SYN[w] || w; return w.length > 4 ? w.replace(/(ing|ed|es|s)$/, "") : w; };
  function gramsEn(t) {
    const words = (t.toLowerCase().normalize("NFKD").replace(/\p{M}/gu, "").replace(/covid[\s-]*19/g, "covid").match(/[\p{L}\p{N}]+/gu) || [])
      .filter((w) => !EN_STOP.has(w) && (w.length > 1 || /\d/.test(w))).map(stem);
    const out = words.slice();
    for (let i = 0; i + 1 < words.length; i++) out.push(words[i] + " " + words[i + 1]);
    return out;
  }
  const counts = (arr) => { const m = new Map(); for (const g of arr) m.set(g, (m.get(g) || 0) + 1); return m; };
  const gramsFor = (lang) => (lang === "en" ? gramsEn : gramsAr);

  // Builds the TF-IDF index for one language from the claim rows. Shared by the browser and the server function.
  function build(lang, rows) {
    const grams = gramsFor(lang), N = rows.length, df = new Map(), docs = rows.map((x) => counts(grams(x.t)));
    for (const d of docs) for (const g of d.keys()) df.set(g, (df.get(g) || 0) + 1);
    const idf = new Map(); for (const [g, c] of df) idf.set(g, Math.log((1 + N) / (1 + c)) + 1);
    const inv = new Map();
    docs.forEach((d, i) => {
      let n2 = 0; const tmp = [];
      for (const [g, c] of d) { const w = (1 + Math.log(c)) * idf.get(g); tmp.push([g, w]); n2 += w * w; }
      const nn = Math.sqrt(n2) || 1;
      for (const [g, w] of tmp) { let a = inv.get(g); if (!a) inv.set(g, (a = [])); a.push(i, w / nn); }
    });
    DBS[lang] = { ready: Promise.resolve(N), rows, idf, inv };
    return N;
  }
  function load(lang, url) {
    if (DBS[lang]) return DBS[lang].ready;
    const db = { ready: null };
    DBS[lang] = db;
    db.ready = fetch(url).then((r) => { if (!r.ok) throw new Error("claims db load failed"); return r.json(); })
      .then((rows) => { const N = build(lang, rows); DBS[lang].ready = db.ready; return N; });
    db.ready.catch(() => { delete DBS[lang]; });
    return db.ready;
  }
  const isLoaded = (lang) => !!(DBS[lang] && DBS[lang].inv);
  function search(lang, q, k = 3) {
    const db = DBS[lang]; if (!db || !db.inv) return [];
    const qc = counts(gramsFor(lang)(q)), qv = []; let n2 = 0;
    for (const [g, c] of qc) { const i = db.idf.get(g); if (i === undefined) continue; const w = (1 + Math.log(c)) * i; qv.push([g, w]); n2 += w * w; }
    const qn = Math.sqrt(n2) || 1, score = new Map();
    for (const [g, w] of qv) { const a = db.inv.get(g); for (let j = 0; j < a.length; j += 2) score.set(a[j], (score.get(a[j]) || 0) + (w / qn) * a[j + 1]); }
    return [...score].sort((x, y) => y[1] - x[1]).slice(0, k).map(([i, s]) => Object.assign({ sim: s }, db.rows[i]));
  }
  // "same": near-identical wording. "related": shares the topic; the verdict belongs to the checked claim as written.
  // Text similarity cannot prove two claims are the same, so only near-identical wording is called a match.
  const band = (s, lang) => {
    const [same, rel] = lang === "en" ? [0.8, 0.4] : [0.8, 0.5];
    return s >= same ? "same" : s >= rel ? "related" : "none";
  };
  return { load, build, isLoaded, search, band };
})();
if (typeof module !== "undefined") module.exports = ClaimCheck;
