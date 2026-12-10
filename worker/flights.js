// Tiny PHL flight proxy, for a free Cloudflare Worker.
//
// The free ADS-B feeds do not allow calls from a web page (they send no CORS
// headers), so the page on GitHub Pages cannot read them directly. This Worker
// asks the free feeds for aircraft near PHL, keeps the first that answers and hands
// them to the Tiny PHL page as {src, aircraft:[...]} with the CORS header it
// needs. Some feeds turn away or rate-limit Cloudflare's network, so it asks
// several at once and briefly reuses its last good answer.
//
// Steadier planes (optional): bind a Workers KV namespace as PLANES and add a cron
// trigger of "*/2 * * * *". Every 2 minutes the cron asks the feeds and stores the
// last good set of planes in KV. When every feed refuses a page's request, the Worker
// hands back that stored set (up to 10 minutes old) instead of an error, and its
// label says how old it is. Two writes a minute at most would pass KV's free limit of
// 1,000 writes a day, so only the cron writes, about 720 times a day. Without the KV
// binding or the cron, the Worker works as before.
//
// It only ever fetches the fixed PHL queries below, so it cannot be used as a
// general-purpose proxy, and it only answers pages on the origins listed in
// ALLOWED_ORIGINS and pages run locally. Open the Worker's address with ?check on the end to see how
// each feed answers and how old the stored set is.
//
// PHL's ATIS: ?atis hands back PHL's digital ATIS from atis.info (runways in use,
// closures and weather), kept for a minute so every visitor shares one request.
//
// Game night: ?games hands back today's home games for the Phillies, Eagles, Sixers,
// Flyers and Union (who is playing, when, and the score), read from ESPN's public
// scoreboards. Kept for a minute, so every visitor shares one set of requests. These
// feeds are free but unofficial, so if ESPN changes them the page simply shows no score.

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

const KV_KEY = "latest";
const KV_MAX_AGE_MS = 10 * 60 * 1000;

// Ask every feed at once and return the first that answered, in the order listed.
async function askFeeds() {
  const results = await Promise.all(UPSTREAMS.map(tryFeed));
  const i = results.findIndex(r => r.ok);
  return { results, hit: i >= 0 ? { src: UPSTREAMS[i].name, aircraft: results[i].list } : null };
}

async function readStored(env) {
  if (!env || !env.PLANES) return null;
  try {
    const v = await env.PLANES.get(KV_KEY, "json");
    return v && Array.isArray(v.aircraft) && v.at ? v : null;
  } catch (err) {
    return null;
  }
}

function ageLabel(ms) {
  const s = Math.max(0, Math.round(ms / 1000));
  return s < 90 ? s + " s old" : Math.round(s / 60) + " min old";
}

export default {
  // Cron trigger: keep the last good set of planes in KV.
  async scheduled(event, env, ctx) {
    if (!env || !env.PLANES) return;
    let { hit } = await askFeeds();
    if (!hit) {
      // One more try after a short wait; the feeds' limits are often brief.
      await new Promise(r => setTimeout(r, 15000));
      ({ hit } = await askFeeds());
    }
    if (!hit) return;
    const now = Date.now();
    last = { at: now, body: JSON.stringify(hit) };
    await env.PLANES.put(KV_KEY, JSON.stringify({ at: now, src: hit.src, aircraft: hit.aircraft }));
  },

  async fetch(request, env) {
    const cors = corsHeaders(request);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: cors });
    }
    if (request.method !== "GET") {
      return new Response("Only GET is supported.", { status: 405, headers: cors });
    }

    const params = new URL(request.url).searchParams;
    if (params.has("atis")) return atis(cors);
    if (params.has("games")) return games(cors);

    if (params.has("check")) {
      const report = {};
      for (const up of UPSTREAMS) report[up.name] = (await tryFeed(up)).status;
      report.atis = (await fetchAtis()).status;
      report.games = (await fetchGames()).status;
      if (!env || !env.PLANES) report.stored = "no KV namespace bound as PLANES";
      else {
        const st = await readStored(env);
        report.stored = st ? st.src + ", " + st.aircraft.length + " aircraft, " + ageLabel(Date.now() - st.at) : "nothing stored yet (the cron writes every 2 minutes)";
      }
      return json(report, 200, cors);
    }

    // Several people (or tabs) polling at once share one recent answer, which keeps the
    // feeds from rate-limiting this Worker.
    const now = Date.now();
    if (last && now - last.at < FRESH_MS) return reply(last.body, cors);

    const { results, hit } = await askFeeds();
    if (hit) {
      last = { at: now, body: JSON.stringify(hit) };
      return reply(last.body, cors);
    }
    // If every feed refuses for a moment, hand back the last good answer for a little while.
    if (last && now - last.at < STALE_MS) return reply(last.body, cors);
    // Then the set the cron stored in KV, if it is recent enough.
    const st = await readStored(env);
    if (st && now - st.at < KV_MAX_AGE_MS) {
      return reply(JSON.stringify({ src: st.src + ", " + ageLabel(now - st.at), aircraft: st.aircraft, age: Math.round((now - st.at) / 1000) }), cors);
    }
    const tried = results.map((r, k) => UPSTREAMS[k].name + ": " + r.status);
    return json({ error: "No flight feed answered.", tried }, 502, cors);
  },
};

const FRESH_MS = 6000, STALE_MS = 90000;
let last = null;

// ---------- PHL's ATIS from atis.info ----------
const ATIS_URL = "https://atis.info/api/KPHL", ATIS_FRESH_MS = 60000, ATIS_STALE_MS = 30 * 60000;
let lastAtis = null;

async function fetchAtis() {
  try {
    const r = await fetch(ATIS_URL, { headers: { "User-Agent": "tiny-phl", Accept: "application/json" }, signal: AbortSignal.timeout(6000) });
    if (!r.ok) return { status: "HTTP " + r.status };
    const j = await r.json();
    if (!Array.isArray(j) || !j.length) return { status: "no ATIS in the answer" };
    return { status: "ok, " + j.map(a => a.type + " " + a.code).join(", "), body: JSON.stringify(j) };
  } catch (e) {
    return { status: String(e && e.name === "TimeoutError" ? "timed out" : e && e.message || e) };
  }
}

async function atis(cors) {
  const now = Date.now();
  if (lastAtis && now - lastAtis.at < ATIS_FRESH_MS) return atisReply(lastAtis.body, cors);
  const got = await fetchAtis();
  if (got.body) {
    lastAtis = { at: now, body: got.body };
    return atisReply(got.body, cors);
  }
  if (lastAtis && now - lastAtis.at < ATIS_STALE_MS) return atisReply(lastAtis.body, cors);
  return json({ error: "atis.info did not answer.", status: got.status }, 502, cors);
}

// ---------- Game night: today's Philadelphia home games from ESPN ----------
const LEAGUES = [
  { sport: "baseball", league: "mlb", venue: "baseball" },
  { sport: "football", league: "nfl", venue: "football" },
  { sport: "basketball", league: "nba", venue: "arena" },
  { sport: "hockey", league: "nhl", venue: "arena" },
  { sport: "soccer", league: "usa.1", venue: "soccer" },
];
const HOME_CITIES = ["Philadelphia", "Chester"];
const GAMES_FRESH_MS = 60000, GAMES_STALE_MS = 20 * 60000;
let lastGames = null;

// Today's date in Philadelphia as YYYYMMDD, and yesterday's too in the small hours,
// so a game that runs past midnight still shows its final score.
function etDays() {
  const fmt = d => new Intl.DateTimeFormat("en-CA", { timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit" }).format(d).replace(/-/g, "");
  const now = new Date();
  const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hour12: false }).format(now));
  const days = [fmt(now)];
  if (hour < 4) days.unshift(fmt(new Date(now.getTime() - 86400000)));
  return days;
}

async function fetchLeague(L, day) {
  const url = `https://site.api.espn.com/apis/site/v2/sports/${L.sport}/${L.league}/scoreboard?dates=${day}`;
  const r = await fetch(url, { headers: { "User-Agent": "tiny-phl", Accept: "application/json" }, signal: AbortSignal.timeout(6000) });
  if (!r.ok) throw new Error(L.league + " HTTP " + r.status);
  const j = await r.json();
  const out = [];
  for (const ev of j.events || []) {
    const c = (ev.competitions || [])[0];
    if (!c) continue;
    const home = (c.competitors || []).find(t => t.homeAway === "home");
    const away = (c.competitors || []).find(t => t.homeAway === "away");
    if (!home || !away || !home.team || home.team.location !== "Philadelphia") continue;
    const city = c.venue && c.venue.address && c.venue.address.city;
    if (city && !HOME_CITIES.includes(city)) continue; // spring training and games abroad
    const st = (c.status || ev.status || {}).type || {};
    out.push({
      league: L.league === "usa.1" ? "mls" : L.league,
      venue: L.venue,
      home: home.team.shortDisplayName || home.team.name,
      away: away.team.shortDisplayName || away.team.name,
      start: c.date || ev.date,
      state: st.state || "pre",
      hs: home.score != null ? Number(home.score) : null,
      as: away.score != null ? Number(away.score) : null,
      detail: st.shortDetail || st.detail || "",
      won: st.state === "post" ? !!home.winner : null,
    });
  }
  return out;
}

async function fetchGames() {
  const days = etDays(), jobs = [];
  for (const L of LEAGUES) for (const d of days) jobs.push(fetchLeague(L, d));
  const got = await Promise.allSettled(jobs);
  const games = [], errs = [];
  for (const g of got) g.status === "fulfilled" ? games.push(...g.value) : errs.push(String(g.reason && g.reason.message || g.reason));
  if (errs.length === jobs.length) return { status: "no scoreboard answered: " + errs[0] };
  const body = JSON.stringify({ at: new Date().toISOString(), games });
  return { status: "ok, " + games.length + " home game" + (games.length === 1 ? "" : "s") + " today" + (errs.length ? " (" + errs.length + " scoreboards did not answer)" : ""), body };
}

async function games(cors) {
  const now = Date.now();
  if (lastGames && now - lastGames.at < GAMES_FRESH_MS) return atisReply(lastGames.body, cors);
  const got = await fetchGames();
  if (got.body) {
    lastGames = { at: now, body: got.body };
    return atisReply(got.body, cors);
  }
  if (lastGames && now - lastGames.at < GAMES_STALE_MS) return atisReply(lastGames.body, cors);
  return json({ error: "The scoreboards did not answer.", status: got.status }, 502, cors);
}

function atisReply(body, cors) {
  return new Response(body, {
    status: 200,
    headers: { ...cors, "Content-Type": "application/json", "Cache-Control": "public, max-age=60" },
  });
}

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
