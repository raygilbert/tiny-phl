// Tiny PHL flight proxy, for a free Cloudflare Worker.
//
// The free ADS-B feeds do not allow calls from a web page (they send no CORS
// headers), so the page on GitHub Pages cannot read them directly. This Worker
// asks the free feeds for aircraft near PHL, keeps the first that answers and hands
// them to the Tiny PHL page as {src, aircraft:[...]} with the CORS header it
// needs. Some feeds turn away or rate-limit Cloudflare's network, so it asks
// several at once and briefly reuses its last good answer.
//
// It only ever fetches the fixed PHL queries below, so it cannot be used as a
// general-purpose proxy, and it only answers pages on the origins listed in
// ALLOWED_ORIGINS and pages run locally. Open the Worker's address with ?check on the end to see how
// each feed answers.

const LAT = 39.8721, LON = -75.2411, NM = 12;

const UPSTREAMS = [
  { name: "adsb.lol", url: `https://api.adsb.lol/v2/lat/${LAT}/lon/${LON}/dist/${NM}`, pick: j => j.ac },
  { name: "airplanes.live", url: `https://api.airplanes.live/v2/point/${LAT}/${LON}/${NM}`, pick: j => j.ac },
  { name: "adsb.fi", url: `https://opendata.adsb.fi/api/v2/lat/${LAT}/lon/${LON}/dist/${NM}`, pick: j => j.aircraft || j.ac },
  {
    name: "OpenSky",
    url: "https://opensky-network.org/api/states/all?lamin=39.75&lomin=-75.45&lamax=40.0&lomax=-75.05",
    pick: j => (j.states || []).map(s => ({
      hex: s[0], flight: s[1], lon: s[5], lat: s[6],
      alt_baro: s[8] ? "ground" : (s[7] != null ? s[7] / 0.3048 : null),
      gs: s[9] != null ? s[9] * 1.944 : 0, track: s[10],
      baro_rate: s[11] != null ? s[11] * 196.85 : 0,
    })),
  },
];

const ALLOWED_ORIGINS = [
  "https://raygilbert.github.io",
];
// Also answer pages run locally on this computer (localhost or 127.0.0.1, any port).
const LOCAL_ORIGIN = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/;

function corsHeaders(request) {
  const origin = request.headers.get("Origin") || "";
  const headers = { "Vary": "Origin" };
  if (ALLOWED_ORIGINS.includes(origin) || LOCAL_ORIGIN.test(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Methods"] = "GET, OPTIONS";
    headers["Access-Control-Max-Age"] = "86400";
  }
  return headers;
}

async function tryFeed(up) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), up.name === "OpenSky" ? 8000 : 6000);
  try {
    const r = await fetch(up.url, {
      headers: { "User-Agent": "tiny-phl/1.0 (+https://github.com/raygilbert/tiny-phl)", "Accept": "application/json" },
      signal: ctl.signal,
    });
    if (!r.ok) return { ok: false, status: "HTTP " + r.status };
    const list = up.pick(await r.json());
    if (!Array.isArray(list)) return { ok: false, status: "unexpected reply" };
    return { ok: true, status: "OK, " + list.length + " aircraft", list };
  } catch (err) {
    return { ok: false, status: ctl.signal.aborted ? "timed out" : "unreachable" };
  } finally {
    clearTimeout(timer);
  }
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

    if (new URL(request.url).searchParams.has("check")) {
      const report = {};
      for (const up of UPSTREAMS) report[up.name] = (await tryFeed(up)).status;
      return json(report, 200, cors);
    }

    // Several people (or tabs) polling at once share one recent answer, which keeps the
    // feeds from rate-limiting this Worker.
    const now = Date.now();
    if (last && now - last.at < FRESH_MS) return reply(last.body, cors);

    // Ask every feed at once and use the first that answered, in the order listed.
    const results = await Promise.all(UPSTREAMS.map(tryFeed));
    const i = results.findIndex(r => r.ok);
    if (i >= 0) {
      last = { at: now, body: JSON.stringify({ src: UPSTREAMS[i].name, aircraft: results[i].list }) };
      return reply(last.body, cors);
    }
    // If every feed refuses for a moment, hand back the last good answer for a little while.
    if (last && now - last.at < STALE_MS) return reply(last.body, cors);
    const tried = results.map((r, k) => UPSTREAMS[k].name + ": " + r.status);
    return json({ error: "No flight feed answered.", tried }, 502, cors);
  },
};

const FRESH_MS = 6000, STALE_MS = 90000;
let last = null;

function reply(body, cors) {
  return new Response(body, {
    status: 200,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=5" },
  });
}

function json(body, status, cors) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...cors, "Content-Type": "application/json" },
  });
}
