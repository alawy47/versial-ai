import { hostAllowed, safeFetch, extractArticle } from "./_feeds.mjs";

// GET /.netlify/functions/article?url=...  ->  { title, text } of an article from one of the listed news sites.
export default async (req) => {
  const url = new URL(req.url).searchParams.get("url") || "";
  const json = (body, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": status === 200 ? "public, s-maxage=86400" : "no-store" } });
  if (!hostAllowed(url)) return json({ error: "source not allowed" }, 400);
  try {
    const art = extractArticle(await safeFetch(url, 9000));
    if (art.text.length < 200) return json({ error: "no article text found" }, 422);
    return json(art);
  } catch (e) {
    return json({ error: "fetch failed", detail: String(e && e.message || e).slice(0, 80) }, 502);
  }
};
