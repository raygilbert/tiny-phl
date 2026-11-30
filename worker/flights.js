// Tiny PHL flight proxy, for a free Cloudflare Worker.
//
// The free ADS-B feeds do not allow calls from a web page (they send no CORS
// headers), so the page on GitHub Pages cannot read them directly. This Worker
// fetches aircraft near PHL from the adsb.fi open data API and hands the same
// JSON to the Tiny PHL page with the CORS header it needs.
//
// It only ever fetches the one PHL query below, so it cannot be used as a
// general-purpose proxy, and it only answers pages on the origins listed in
// ALLOWED_ORIGINS.

const UPSTREAM = "https://opendata.adsb.fi/api/v2/lat/39.8721/lon/-75.2411/dist/12";

const ALLOWED_ORIGINS = [
  "https://raygilbert.github.io",
  "http://localhost:8000",
];

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const headers = { "Vary": "Origin" };
  if (ALLOWED_ORIGINS.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}

export default {
  async fetch(request) {
    const cors = corsHeaders(request);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "GET") {
      return new Response("Only GET is supported.", { status: 405, headers: cors });
    }

    let upstream;
    try {
      upstream = await fetch(UPSTREAM, {
        headers: { "User-Agent": "tiny-phl (https://github.com/raygilbert/tiny-phl)" },
        cf: { cacheTtl: 4, cacheEverything: true },
      });
    } catch (err) {
      return json({ error: "Could not reach adsb.fi." }, 502, cors);
    }
    if (!upstream.ok) {
      return json({ error: "adsb.fi answered " + upstream.status + "." }, 502, cors);
    }
    return new Response(await upstream.text(), {
      status: 200,
      headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=4" },
    });
  },
};

function json(body, status, cors) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
