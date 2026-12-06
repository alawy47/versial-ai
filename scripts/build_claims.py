"""Build the claim-lookup databases for the site (docs/claims_ar.json, docs/claims_en.json).

Sources (download into data/claims/):
  - AraFacts (data/arafacts_claims.json, already in site format), CC BY-NC 4.0
  - fact-check-bureau, CC BY 4.0: https://huggingface.co/datasets/NaughtyConstrictor/fact-check-bureau
      full_dataset/claims.csv, claim_reviews.csv, articles.csv  -> fcb_*.csv
  - ClaimReview 2025Q4, CC BY-NC 4.0: https://huggingface.co/datasets/TrustworthyComp/ClaimReview2025Q4
      claim_review_2025q4.json -> cr25.json
Each record: t=claim, l=verdict (F false, P partly false/misleading, T true, S satire, U unproven), s=checker, d=date, u=report URL.
"""
import json, re, sys, unicodedata
import pandas as pd

SRC = sys.argv[1] if len(sys.argv) > 1 else "data/claims"
OUT = sys.argv[2] if len(sys.argv) > 2 else "docs"
EN_MAX = 45000

RULES = [  # first match wins; checked against the start of the lower-cased rating
    ("S", r"satire|satirical|ساخر|سخرية|parody"),
    ("P", r"partly|partially|half|mostly false|mixture|mixed|misleading|missing context|needs context|lacks context|out of context|"
          r"not the whole story|cherry|exaggerat|understated|distort|spins|two pinocchios|one pinocchio|three pinocchios|"
          r"outdated|miscaptioned|misattributed|altered|manipulated|edited|"
          r"مضلل|مضلّل|تضليل|ناقص|جزئي|خارج السياق|سياق|مركّب|مركب|معدلة|تلاعب|انحياز|مبالغ"),
    ("F", r"false|fake|pants on fire|four pinocchios|incorrect|inaccurate|not true|untrue|wrong|fabricated|hoax|scam|"
          r"no evidence|baseless|bogus|debunked|خطأ|خطا|زائف|كذب|كاذب|غير صحيح|ملفق|مفبرك|خاطئ"),
    ("U", r"unproven|unsupported|unverified|unsubstantiated|legend|research in progress|undetermined|غير مؤكد|لا دليل"),
    ("T", r"true|correct|accurate|legit|real|صحيح|حقيقي"),
]
RULES = [(k, re.compile(v)) for k, v in RULES]

def verdict(rating):
    r = str(rating or "").strip().lower()
    if not r: return None
    head = re.split(r"[.:;!\n]| - | – ", r, maxsplit=1)[0][:80]
    for k, rx in RULES:
        if rx.search(head): return k
    return None

def script_share(t, script):
    letters = re.findall(r"[^\W\d_]", t)
    if not letters: return 0
    pat = r"[؀-ۿ]" if script == "ar" else r"[A-Za-zÀ-ɏ]"
    return len(re.findall(pat, t)) / len(letters)

def checker(url):
    dom = re.sub(r"^www\.", "", re.sub(r"^https?://", "", url).split("/")[0])
    names = {"snopes.com": "Snopes", "politifact.com": "PolitiFact", "fullfact.org": "Full Fact", "leadstories.com": "Lead Stories",
             "boomlive.in": "BOOM", "factly.in": "Factly", "thequint.com": "The Quint", "usatoday.com": "USA Today",
             "newsmeter.in": "NewsMeter", "altnews.in": "Alt News", "checkyourfact.com": "Check Your Fact", "factcheck.org": "FactCheck.org",
             "indiatoday.in": "India Today", "verafiles.org": "VERA Files", "newschecker.in": "Newschecker", "washingtonpost.com": "Washington Post",
             "africacheck.org": "Africa Check", "vishvasnews.com": "Vishvas News", "rappler.com": "Rappler", "logicallyfacts.com": "Logically Facts",
             "aap.com.au": "AAP", "thip.media": "THIP Media", "science.feedback.org": "Science Feedback", "factcheckhub.com": "FactCheckHub",
             "fatabyyano.net": "Fatabyyano", "verify-sy.com": "Verify-Sy", "misbar.com": "Misbar", "maharat-news.com": "Maharat News",
             "akhbarmeter.org": "Akhbar Meter", "observers.france24.com": "France 24 Observers", "dabegad.com": "Da Begad",
             "reuters.com": "Reuters", "apnews.com": "AP", "bbc.co.uk": "BBC", "bbc.com": "BBC", "factcheck.kz": "Factcheck.kz"}
    if dom.endswith("afp.com"): return "AFP"
    return names.get(dom, dom)

norm = lambda t: re.sub(r"\s+", " ", unicodedata.normalize("NFKC", str(t))).strip()
key = lambda t: re.sub(r"[^\w]+", "", t.lower())

# fact-check-bureau
c = pd.read_csv(f"{SRC}/fcb_claims.csv", dtype=str)
r = pd.read_csv(f"{SRC}/fcb_claim_reviews.csv", dtype=str)
a = pd.read_csv(f"{SRC}/fcb_articles.csv", dtype=str)
d = r.merge(c, left_on="claim_id", right_on="id", suffixes=("", "_c")).merge(a, left_on="fact_check_id", right_on="id", suffixes=("", "_a"))
d = d[d.url.str.startswith("http", na=False) & d.claim.notna()]
rows = [{"t": norm(x.claim), "l": verdict(x.rating), "s": checker(x.url), "d": next((str(v)[:10] for v in (x.review_date, x.claim_date) if isinstance(v, str) and v[:2] in ("19", "20")), ""), "u": x.url, "lang": x.language}
        for x in d.itertuples()]
# ClaimReview 2025Q4
for x in json.load(open(f"{SRC}/cr25.json", encoding="utf-8")):
    rows.append({"t": norm(x["claim"]), "l": {"REFUTED": "F", "SUPPORTED": "T", "NEI": "U"}.get(x["label"]),
                 "s": checker(x["review_url"]), "d": x.get("date_published", "")[:10], "u": x["review_url"], "lang": "en"})
# AraFacts (already in site format)
for x in json.load(open("data/arafacts_claims.json", encoding="utf-8")):
    rows.append({**x, "s": "AFP" if x["s"] == "FactuelAFP" else x["s"], "lang": "ar"})

df = pd.DataFrame(rows)
df = df[df.l.notna() & (df.t.str.len().between(15, 400))]
df["k"] = df.t.map(key)
for lang in ["ar", "en"]:
    s = df[(df.lang == lang) & (df.t.map(lambda t: script_share(t, lang)) >= 0.6)]
    s = s.sort_values("d", ascending=False).drop_duplicates("k").drop_duplicates("u")
    if lang == "en" and len(s) > EN_MAX:
        # keep every older classic from Snopes (urban legends, famous hoaxes) plus the most recent claims
        classic = s[(s.s == "Snopes") & (s.d < "2019")]
        s = pd.concat([classic, s.drop(classic.index).head(EN_MAX - len(classic))]).sort_values("d", ascending=False)
    recs = s[["t", "l", "s", "d", "u"]].to_dict("records")
    json.dump(recs, open(f"{OUT}/claims_{lang}.json", "w", encoding="utf-8"), ensure_ascii=False, separators=(",", ":"))
    print(lang, len(recs), s.l.value_counts().to_dict(), "years", s.d.str[:4].min(), "-", s.d.str[:4].max(), "checkers", s.s.nunique())
    print("  top checkers:", s.s.value_counts().head(12).to_dict())
