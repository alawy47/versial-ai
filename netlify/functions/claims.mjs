import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import ClaimCheck from "../../docs/static/claims.js";

// GET /.netlify/functions/claims?lang=ar|en&q=...  ->  the closest published fact-checks.
// Runs the same search as the browser, so phones don't have to download the 10 MB English database
// and build its index in memory. The index is kept between requests while the function stays warm.
const loading = {};
async function rowsFor(lang, origin) {
  const file = `claims_${lang}.json`;
  try { return JSON.parse(await readFile(resolve("docs", file), "utf-8")); }
  catch { const r = await fetch(`${origin}/${file}`); if (!r.ok) throw new Error(`claims ${r.status}`); return r.json(); }
}
const ensure = (lang, origin) => (loading[lang] ||= rowsFor(lang, origin).then((rows) => ClaimCheck.build(lang, rows))
  .catch((e) => { delete loading[lang]; throw e; }));

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

export default async (req) => {
  const u = new URL(req.url), lang = u.searchParams.get("lang"), q = (u.searchParams.get("q") || "").trim().slice(0, 1000);
  if (lang !== "ar" && lang !== "en") return json({ error: "lang must be ar or en" }, 400);
  if (q.length < 15) return json({ error: "claim too short" }, 400);
  try {
    await ensure(lang, u.origin);
    const results = ClaimCheck.search(lang, q, 3).map((r) => ({ ...r, band: ClaimCheck.band(r.sim, lang) }));
    return json({ results });
  } catch (e) { return json({ error: String(e.message || e) }, 502); }
};
