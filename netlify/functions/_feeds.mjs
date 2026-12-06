// World and Arabic news sources for the headlines feed. Only these hosts may be fetched by the article function.
export const FEEDS = [
  { id: "bbc", name: "BBC News", lang: "en", region: "UK", url: "https://feeds.bbci.co.uk/news/world/rss.xml" },
  { id: "aje", name: "Al Jazeera", lang: "en", region: "Qatar", url: "https://www.aljazeera.com/xml/rss/all.xml" },
  { id: "guardian", name: "The Guardian", lang: "en", region: "UK", url: "https://www.theguardian.com/world/rss" },
  { id: "dw", name: "DW", lang: "en", region: "Germany", url: "https://rss.dw.com/rdf/rss-en-world" },
  { id: "f24", name: "France 24", lang: "en", region: "France", url: "https://www.france24.com/en/rss" },
  { id: "npr", name: "NPR", lang: "en", region: "USA", url: "https://feeds.npr.org/1004/rss.xml" },
  { id: "cbc", name: "CBC News", lang: "en", region: "Canada", url: "https://www.cbc.ca/webfeed/rss/rss-world" },
  { id: "hindu", name: "The Hindu", lang: "en", region: "India", url: "https://www.thehindu.com/news/international/feeder/default.rss" },
  { id: "bbcar", name: "BBC عربي", lang: "ar", region: "UK", url: "https://feeds.bbci.co.uk/arabic/rss.xml" },
  { id: "f24ar", name: "فرانس 24", lang: "ar", region: "France", url: "https://www.france24.com/ar/rss" },
  { id: "dwar", name: "DW عربية", lang: "ar", region: "Germany", url: "https://rss.dw.com/rdf/rss-ar-all" },
];

export const ALLOWED_HOSTS = ["bbc.co.uk", "bbci.co.uk", "bbc.com", "aljazeera.com", "theguardian.com", "dw.com", "france24.com",
  "npr.org", "cbc.ca", "thehindu.com"];

export function hostAllowed(url) {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" && u.protocol !== "http:") return false;
    return ALLOWED_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith("." + h));
  } catch { return false; }
}

// Follows up to 3 redirects, checking every hop against the allow-list.
export async function safeFetch(url, ms = 8000) {
  for (let hop = 0; hop < 4; hop++) {
    if (!hostAllowed(url)) throw new Error("host not allowed");
    const ctrl = new AbortController(); const timer = setTimeout(() => ctrl.abort(), ms);
    try {
      const r = await fetch(url, { redirect: "manual", signal: ctrl.signal,
        headers: { "user-agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36",
          accept: "text/html,application/xhtml+xml,application/xml,application/rss+xml;q=0.9,*/*;q=0.8", "accept-language": "en,ar;q=0.8" } });
      if (r.status >= 300 && r.status < 400 && r.headers.get("location")) { url = new URL(r.headers.get("location"), url).href; continue; }
      if (!r.ok) throw new Error("HTTP " + r.status);
      return await r.text();
    } finally { clearTimeout(timer); }
  }
  throw new Error("too many redirects");
}

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", hellip: "…", mdash: "—", ndash: "–", rsquo: "’", lsquo: "‘", rdquo: "”", ldquo: "“" };
export function decode(s) {
  return String(s || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m);
}
export const stripTags = (s) => decode(String(s || "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")).replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();

function tag(block, name) {
  const m = block.match(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i"));
  return m ? m[1] : "";
}

// Parses RSS 2.0, RDF/RSS 1.0 and Atom entries.
export function parseFeed(xml) {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || xml.match(/<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocks.map((b) => {
    let link = stripTags(tag(b, "link"));
    if (!link) { const m = b.match(/<link[^>]*href="([^"]+)"/i); link = m ? decode(m[1]) : ""; }
    if (!link) { const m = b.match(/rdf:about="([^"]+)"/i); link = m ? decode(m[1]) : ""; }
    const date = stripTags(tag(b, "pubDate") || tag(b, "dc:date") || tag(b, "published") || tag(b, "updated"));
    const t = Date.parse(date);
    return { title: stripTags(tag(b, "title")), link: link.trim(), summary: stripTags(tag(b, "description") || tag(b, "summary")).slice(0, 400),
             time: Number.isFinite(t) ? new Date(t).toISOString() : null };
  }).filter((x) => x.title && x.link);
}

// Pulls readable paragraphs out of an article page: tries each <article>/<main> block and the whole page,
// and keeps whichever yields the most paragraph text (some sites wrap only a teaser in <article>).
const BOILER = /(subscri|sign up|sign in|log in|newsletter|premium stor|follow us|read more|all rights reserved|copyright|©|advertisement|cookie|download the app|click here|this article is|share this)/i;
function paragraphs(scope) {
  const seen = new Set(), out = [];
  for (const p of (scope.match(/<p[\s>][\s\S]*?<\/p>/gi) || []).map(stripTags)) {
    if (p.length < 40 || BOILER.test(p.slice(0, 160)) || seen.has(p)) continue;
    seen.add(p); out.push(p);
  }
  return out;
}
export function extractArticle(html) {
  const titleM = html.match(/<meta[^>]+property="og:title"[^>]+content="([^"]+)"/i) || html.match(/<title>([\s\S]*?)<\/title>/i);
  html = html.replace(/<(script|style|noscript|svg|figure|figcaption|nav|footer|header|aside|form)[\s\S]*?<\/\1>/gi, " ");
  const scopes = [...(html.match(/<article[\s\S]*?<\/article>/gi) || []), ...(html.match(/<main[\s\S]*?<\/main>/gi) || []), html];
  let best = [];
  for (const sc of scopes) {
    const ps = paragraphs(sc);
    if (ps.join("").length > best.join("").length * 1.15) best = ps; // prefer the tighter block unless the wider one has clearly more text
  }
  return { title: titleM ? stripTags(titleM[1]) : "", text: best.join("\n\n").slice(0, 8000) };
}
