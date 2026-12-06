import { FEEDS, safeFetch, parseFeed } from "./_feeds.mjs";

// GET /.netlify/functions/news?lang=all|en|ar  ->  latest headlines from world news sources.
export default async (req) => {
  const lang = new URL(req.url).searchParams.get("lang") || "all";
  const feeds = FEEDS.filter((f) => lang === "all" || f.lang === lang);
  const results = await Promise.allSettled(feeds.map(async (f) => parseFeed(await safeFetch(f.url)).slice(0, 12)
    .map((x) => ({ ...x, source: f.name, sourceId: f.id, lang: f.lang, region: f.region }))));
  const items = [], failed = [];
  results.forEach((r, i) => (r.status === "fulfilled" ? items.push(...r.value) : failed.push(feeds[i].name)));
  items.sort((a, b) => (b.time || "").localeCompare(a.time || ""));
  return new Response(JSON.stringify({ updated: new Date().toISOString(), items: items.slice(0, 80), failed }), {
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "public, max-age=300, s-maxage=900" },
  });
};
