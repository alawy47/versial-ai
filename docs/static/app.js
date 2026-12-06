const $ = (id) => document.getElementById(id);
const { t } = I18N;

const SAMPLES = {
  ar: {
    formal: "أعلنت وزارة الصحة اليوم الثلاثاء تسجيل 412 إصابة جديدة بفيروس كورونا خلال الساعات الأربع والعشرين الماضية، مقابل 389 إصابة أمس، فيما تعافى 530 مصاباً. وقال المتحدث باسم الوزارة في مؤتمر صحفي إن نسبة إشغال أسرّة العناية المركزة بلغت 38 في المئة، داعياً المواطنين إلى الالتزام بالإجراءات الوقائية واستكمال جرعات اللقاح في المراكز المعتمدة. وأضاف أن الوزارة ستراجع الإجراءات المعمول بها نهاية الشهر الجاري في ضوء تطور المؤشرات الوبائية.",
    viral: "عاجل وخطير جداً!! شاهد قبل الحذف 😱 فضيحة كبرى تهز البلاد بعد أن كشف مصدر سري أن الحكومة تخفي الحقيقة عن الشعب منذ سنوات، والإعلام صامت تماماً! انشر الخبر قبل أن يحذفوه، فالجميع يجب أن يعرف ما يحدث خلف الأبواب المغلقة. لن تصدق ما سيحدث بعد ذلك، والتفاصيل الكاملة صادمة وستقلب كل شيء رأساً على عقب."
  },
  en: {
    formal: "WASHINGTON (Reuters) - The U.S. Senate on Tuesday approved a bill to fund the government through December, averting a shutdown. The measure passed 72-25 and now goes to the House of Representatives, where lawmakers are expected to take it up later this week, according to congressional aides. The package also includes disaster relief funding for states hit by recent hurricanes, a spokesman for the Senate Appropriations Committee said.",
    viral: "BREAKING: You won't BELIEVE what was just exposed!!! The mainstream media is hiding this from you and everyone knows it. A secret insider just leaked the truth and the elites are FURIOUS. Share this before they delete it! This changes EVERYTHING and the liberal media will never report it. WATCH the shocking video now before it disappears forever."
  }
};

// ---------- Language ----------
function refreshDynamic() {
  setCount($("news-text"), $("char-count"));
  setCount($("claim-text"), $("claim-count"));
  renderEngine(engineState);
  if (lastResult) renderResult(lastResult);
  if (lastError) showError(lastError);
  if (lastClaims) renderClaims(...lastClaims);
  if (lastClaimMsg) showClaimMsg(lastClaimMsg);
  if (typeof renderNews === "function") renderNews();
}
$("lang-toggle").addEventListener("click", () => { I18N.set(I18N.lang === "ar" ? "en" : "ar"); refreshDynamic(); });

// ---------- Tabs ----------
const tabs = [...document.querySelectorAll('[role="tab"]')];
function selectTab(tab) {
  tabs.forEach((b) => {
    const on = b === tab;
    b.setAttribute("aria-selected", on); b.tabIndex = on ? 0 : -1;
    $(b.getAttribute("aria-controls")).hidden = !on;
  });
}
tabs.forEach((b, i) => {
  b.addEventListener("click", () => selectTab(b));
  b.addEventListener("keydown", (e) => {
    const dir = (e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0) * (document.dir === "rtl" ? -1 : 1);
    if (!dir) return;
    const next = tabs[(i + dir + tabs.length) % tabs.length]; selectTab(next); next.focus();
    if (next.id === "tab-news" && !newsData) loadNews();
  });
});

// ---------- Article analysis ----------
const textArea = $("news-text"), button = $("analyze-btn");
let engineState = "loading", lastResult = null, lastError = null;

function setCount(area, out) { out.textContent = area.value.length ? t("chars", area.value.length) : ""; }
textArea.addEventListener("input", () => setCount(textArea, $("char-count")));
textArea.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") button.click(); });
document.querySelectorAll("[data-sample]").forEach((b) => b.addEventListener("click", () => {
  textArea.value = SAMPLES[I18N.lang][b.dataset.sample]; setCount(textArea, $("char-count")); button.click();
}));
$("clear-btn").addEventListener("click", () => {
  textArea.value = ""; setCount(textArea, $("char-count")); resetVerdict(); textArea.focus();
});

function renderEngine(state) {
  engineState = state;
  $("engine-status").dataset.state = state;
  $("engine-text").textContent = t(state === "ready" ? "ready" : state === "failed" ? "loadFail" : "loading");
}
function resetVerdict() {
  lastResult = null; lastError = null;
  $("result").hidden = true; $("error-box").hidden = true; $("verdict-empty").hidden = false;
  $("verdict").dataset.tone = "";
}

async function init() {
  try {
    await VeritasModel.load("model.json");
    renderEngine("ready"); button.disabled = false;
    VeritasModel.loadArabic("model_ar.json").catch(() => {}); // warm up in the background
  } catch { renderEngine("failed"); }
}

button.addEventListener("click", () => analyzeNow());
const MIN_ARTICLE = 15;
async function analyzeNow() {
  const article = textArea.value.trim();
  resetVerdict();
  if (!article) { showError("errEmpty"); return; }
  if (article.length < MIN_ARTICLE) { showError("errShort"); return; }
  button.disabled = true;
  const label = button.querySelector("span"); label.textContent = t("analyzing");
  try {
    const lang = VeritasModel.detectLanguage(article);
    if (lang === "ar") await VeritasModel.loadArabic("model_ar.json");
    await new Promise((r) => setTimeout(r, 30));
    const data = VeritasModel.predict(article, lang);
    if (data.unsupported) { showError(data.unsupported === "language" ? "errLang" : "errWords"); return; }
    renderResult(data);
  } catch (error) {
    showError(error instanceof TypeError || /load failed/.test(error && error.message) ? "errDownload" : "errGeneric");
  } finally {
    button.disabled = false; label.textContent = t("analyze");
  }
}

function showError(key) {
  lastError = key;
  $("verdict-empty").hidden = true; $("result").hidden = true;
  const box = $("error-box"); box.textContent = t(key); box.hidden = false;
}

function chips(ul, words) {
  ul.replaceChildren();
  if (!words.length) { const li = document.createElement("li"); li.className = "none"; li.textContent = t("sigNone"); ul.append(li); return; }
  for (const w of words) { const li = document.createElement("li"); li.textContent = w; li.dir = "auto"; ul.append(li); }
}

function renderResult(data) {
  lastResult = data; lastError = null;
  const isFake = data.label === "fake", pct = data.confidence;
  const realPct = isFake ? 100 - pct : pct; // position on the misleading → reliable scale
  const tone = data.lowConfidence ? "low" : isFake ? "fake" : "real";
  $("verdict").dataset.tone = tone;
  $("stamp-text").textContent = t({ short: "vShort", low: "vLow", fake: "vFake", real: "vReal" }[tone]);
  const lean = t(isFake ? "leanFake" : "leanReal"), p = Math.round(pct);
  $("verdict-sub").textContent = (tone === "low" ? t("subLow", lean, p) : t("subConf", pct.toFixed(1))) + (data.shortText ? " " + t("subShort") : "");
  $("gauge").hidden = false;
  $("gauge-fill").style.inlineSize = realPct + "%";
  $("gauge-mark").style.insetInlineStart = `calc(${realPct}% - 1px)`;
  $("signals").hidden = false;
  chips($("sig-fake"), data.towardsFake.slice(0, 5));
  chips($("sig-real"), data.towardsReal.slice(0, 5));
  $("model-note").textContent = t(data.lang === "ar" ? "noteAr" : "noteEn");
  $("verdict-empty").hidden = true; $("error-box").hidden = true; $("result").hidden = false;
  const stamp = $("stamp"); stamp.classList.remove("land"); void stamp.offsetWidth; stamp.classList.add("land");
  if (window.matchMedia("(max-width: 900px)").matches) $("verdict").scrollIntoView({ behavior: "smooth", block: "start" });
}

// ---------- Claim lookup ----------
const claimText = $("claim-text"), claimBtn = $("claim-btn"), claimOut = $("claim-results");
let lastClaims = null, lastClaimMsg = null;
claimText.addEventListener("input", () => setCount(claimText, $("claim-count")));
document.querySelectorAll("[data-claim]").forEach((b) => b.addEventListener("click", () => {
  claimText.value = b.dataset.claim; setCount(claimText, $("claim-count")); claimBtn.click();
}));
claimText.addEventListener("keydown", (e) => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") claimBtn.click(); });
const VERDICT = { F: ["false", "vF"], P: ["partly", "vP"], T: ["true", "vT"], S: ["other", "vS"], U: ["other", "vU"] };
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; }

function showClaimMsg(key) { lastClaimMsg = key; const m = $("claim-msg"); m.textContent = t(key); m.hidden = false; }

function renderClaims(results, lang) {
  lastClaims = [results, lang];
  claimOut.replaceChildren();
  const best = results[0] || { sim: 0 }, b = ClaimCheck.band(best.sim, lang);
  if (b === "none") { claimOut.append(el("p", "hint", t("claimNone", Math.round(best.sim * 100)))); return; }
  claimOut.append(el("p", "hint caution", t(b === "same" ? "claimSame" : "claimRelated")));
  const list = el("ol", "claim-list");
  results.filter((r) => ClaimCheck.band(r.sim, lang) !== "none").forEach((r) => {
    const v = VERDICT[r.l] || VERDICT.U, item = el("li", "claim-item");
    const top = el("div", "claim-top");
    top.append(el("span", "claim-badge " + v[0], t(v[1])));
    top.append(el("span", "claim-sim", `${t("similarity")} ${Math.round(r.sim * 100)}%`));
    const text = el("p", "claim-text", r.t); text.dir = "auto"; text.lang = lang;
    const meta = el("div", "claim-meta");
    meta.append(el("span", "", r.s), el("span", "", r.d));
    const link = el("a", "", t("readReport")); link.href = r.u; link.target = "_blank"; link.rel = "noopener noreferrer";
    meta.append(link);
    item.append(top, text, meta); list.append(item);
  });
  claimOut.append(list);
}

// Search on the server first: the English database is 10 MB and its index needs ~130 MB of memory,
// too much for many phones. If the server can't be reached, search in the browser instead.
async function searchClaims(lang, q) {
  if (!ClaimCheck.isLoaded(lang)) {
    try {
      const ctl = new AbortController(), timer = setTimeout(() => ctl.abort(), 25000);
      const r = await fetch(`/.netlify/functions/claims?lang=${lang}&q=${encodeURIComponent(q)}`, { signal: ctl.signal });
      clearTimeout(timer);
      if (r.ok) { const d = await r.json(); if (Array.isArray(d.results)) return d.results; }
    } catch { /* fall back to the browser */ }
  }
  await ClaimCheck.load(lang, `claims_${lang}.json`);
  return ClaimCheck.search(lang, q, 3);
}

claimBtn.addEventListener("click", async () => {
  const q = claimText.value.trim();
  $("claim-msg").hidden = true; lastClaimMsg = null; lastClaims = null; claimOut.replaceChildren();
  if (q.length < 15) { showClaimMsg("claimShort"); return; }
  const lang = VeritasModel.detectLanguage(q);
  if (lang !== "ar" && lang !== "en") { showClaimMsg("claimLang"); return; }
  claimBtn.disabled = true; const label = claimBtn.querySelector("span"); label.textContent = t("searching");
  try { renderClaims(await searchClaims(lang, q), lang); }
  catch { showClaimMsg("claimFail"); }
  finally { claimBtn.disabled = false; label.textContent = t("search"); }
});


// ---------- World news feed ----------
const NEWS_API = "/.netlify/functions/";
let newsLang = "all", newsData = null, newsLoading = false;
const newsList = $("news-list");

function timeAgo(iso) {
  if (!iso) return "";
  const min = Math.max(1, Math.round((Date.now() - Date.parse(iso)) / 60000));
  return min < 60 ? t("minsAgo", min) : min < 1440 ? t("hoursAgo", Math.round(min / 60)) : t("daysAgo", Math.round(min / 1440));
}
function showNewsError(key) { const e = $("news-error"); e.textContent = t(key); e.hidden = false; }

async function loadNews(force) {
  if (newsLoading) return;
  newsLoading = true; $("news-error").hidden = true;
  if (!newsData || force) { newsList.replaceChildren(el("li", "hint", t("newsLoading"))); }
  try {
    const r = await fetch(`${NEWS_API}news?lang=all${force ? "&t=" + Date.now() : ""}`);
    if (!r.ok) throw new Error();
    newsData = await r.json();
    renderNews();
  } catch { newsList.replaceChildren(); showNewsError("newsFail"); }
  finally { newsLoading = false; }
}

function renderNews() {
  if (!newsData) return;
  const items = newsData.items.filter((x) => newsLang === "all" || x.lang === newsLang);
  $("news-meta").textContent = t("newsUpdated", timeAgo(newsData.updated), new Set(items.map((x) => x.source)).size);
  newsList.replaceChildren();
  if (!items.length) { newsList.append(el("li", "hint", t("newsEmpty"))); return; }
  for (const x of items) {
    const li = el("li", "news-item"); li.lang = x.lang; li.dir = x.lang === "ar" ? "rtl" : "ltr";
    const meta = el("div", "news-src"); meta.append(el("b", "", x.source), el("span", "", x.region), el("span", "", timeAgo(x.time)));
    const h = el("h3", "news-title"); const a = el("a", "", x.title); a.href = x.link; a.target = "_blank"; a.rel = "noopener noreferrer"; h.append(a);
    li.append(meta, h);
    if (x.summary && x.summary !== x.title) li.append(el("p", "news-sum", x.summary));
    const act = el("div", "news-actions"); act.dir = document.dir;
    const b1 = el("button", "link-btn", t("newsAnalyze")); b1.type = "button";
    b1.addEventListener("click", () => analyzeNews(x, b1));
    const b2 = el("button", "link-btn", t("newsClaim")); b2.type = "button";
    b2.addEventListener("click", () => { selectTab($("tab-claim")); claimText.value = x.title; setCount(claimText, $("claim-count")); claimBtn.click(); $("tool").scrollIntoView({ behavior: "smooth" }); });
    act.append(b1, b2); li.append(act); newsList.append(li);
  }
}

async function analyzeNews(x, btn) {
  const label = btn.textContent; btn.disabled = true; btn.textContent = t("newsFetching");
  let text = "";
  try {
    const r = await fetch(`${NEWS_API}article?url=${encodeURIComponent(x.link)}`);
    if (r.ok) { const j = await r.json(); text = (j.title ? j.title + "\n\n" : "") + j.text; }
  } catch {}
  btn.disabled = false; btn.textContent = label;
  const headlineOnly = !text;
  if (headlineOnly) text = x.title + (x.summary ? "\n\n" + x.summary : ""); // fall back to the headline and summary
  selectTab($("tab-article"));
  textArea.value = text; setCount(textArea, $("char-count"));
  $("tool").scrollIntoView({ behavior: "smooth" });
  await analyzeNow();
  if (headlineOnly && lastResult) $("verdict-sub").textContent += " " + t("newsHeadlineOnly", x.source);
}

document.querySelectorAll("#news-filter button").forEach((b) => b.addEventListener("click", () => {
  newsLang = b.dataset.lang;
  document.querySelectorAll("#news-filter button").forEach((o) => o.setAttribute("aria-pressed", o === b));
  renderNews();
}));
$("news-refresh").addEventListener("click", () => loadNews(true));
$("tab-news").addEventListener("click", () => { if (!newsData) loadNews(); });

I18N.apply();
refreshDynamic();
init();
