// Tiny PHL flight proxy, for a free Cloudflare Worker.
//
// The free ADS-B feeds do not allow calls from a web page (they send no CORS
// headers), so the page on GitHub Pages cannot read them directly. This Worker
// asks the free feeds for aircraft near PHL, merges what they send plane by plane
// (the first feed listed wins when two have the same plane, and each fills in planes
// the others miss) and hands them to the Tiny PHL page as {src, aircraft:[...]} with
// the CORS header it needs. Some feeds turn away or rate-limit Cloudflare's network,
// so it asks several at once and briefly reuses its last good answer.
//
// OpenSky with a free account: anonymous OpenSky calls get only 400 credits a day
// and are often slow, but a free account gets 4,000 a day. Make an API client
// on your OpenSky account page, then add its two values to this Worker as secrets
// named OPENSKY_CLIENT_ID and OPENSKY_CLIENT_SECRET (Worker > Settings > Variables
// and Secrets > Add, type Secret). The PHL box below costs 1 credit a call. The Worker
// asks OpenSky at most once every 30 seconds, shares that answer with every visitor,
// moves each plane on by its speed and heading for the seconds since OpenSky saw it,
// and slows right down when OpenSky says fewer than 300 credits are left today.
// Without the secrets it asks OpenSky anonymously on the same terms.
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
  const timer = setTimeout(() => ctl.abort(), 6000);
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

// ---------- OpenSky ----------
const OS_URL = "https://opensky-network.org/api/states/all?lamin=39.75&lomin=-75.45&lamax=40.0&lomax=-75.05";
const OS_TOKEN_URL = "https://auth.opensky-network.org/auth/realms/opensky-network/protocol/openid-connect/token";
const OS_MIN_MS = 30000;            // at most one OpenSky call every 30 s from each copy of the Worker
const OS_LOW_MS = 5 * 60000;        // once credits run low, one call every 5 minutes
const OS_RESERVE = 300;             // "low" means fewer than this many credits left today
const OS_MAX_AGE_S = 90;            // drop OpenSky planes older than this
let osToken = null;                 // { value, until }
let osLast = null;                  // { at, states, status }
let osTry = 0, osWait = OS_MIN_MS;  // when we last asked, and how long to wait before asking again
let osPending = null;               // the call in flight, so visitors share it
let osRemaining = null;             // credits left today, from OpenSky's own header

async function osGetToken(env) {
  if (!env || !env.OPENSKY_CLIENT_ID || !env.OPENSKY_CLIENT_SECRET) return null;
  if (osToken && Date.now() < osToken.until) return osToken.value;
  const r = await fetch(OS_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "client_credentials", client_id: env.OPENSKY_CLIENT_ID, client_secret: env.OPENSKY_CLIENT_SECRET }),
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw new Error("sign-in HTTP " + r.status);
  const j = await r.json();
  if (!j.access_token) throw new Error("sign-in gave no token");
  // Tokens last 30 minutes; renew a minute early.
  osToken = { value: j.access_token, until: Date.now() + ((j.expires_in || 1800) - 60) * 1000 };
  return osToken.value;
}

async function osFetch(env) {
  osTry = Date.now();
  try {
    let token = await osGetToken(env);
    const ask = t => fetch(OS_URL, {
      headers: { "User-Agent": "tiny-phl/1.0 (+https://github.com/raygilbert/tiny-phl)", Accept: "application/json", ...(t ? { Authorization: "Bearer " + t } : {}) },
      signal: AbortSignal.timeout(8000),
    });
    let r = await ask(token);
    if (r.status === 401 && token) { osToken = null; token = await osGetToken(env); r = await ask(token); }
    const left = Number(r.headers.get("X-Rate-Limit-Remaining"));
    if (r.headers.has("X-Rate-Limit-Remaining") && !Number.isNaN(left)) osRemaining = left;
    if (r.status === 429) {
      const after = Number(r.headers.get("X-Rate-Limit-Retry-After-Seconds")) || 3600;
      osWait = Math.min(after * 1000, 6 * 3600000);
      return { ok: false, status: "out of credits, try again in " + Math.round(after / 60) + " min" };
    }
    osWait = osRemaining != null && osRemaining < OS_RESERVE ? OS_LOW_MS : OS_MIN_MS;
    if (!r.ok) return { ok: false, status: "HTTP " + r.status };
    const j = await r.json();
    const states = Array.isArray(j.states) ? j.states : [];
    osLast = { at: Date.now(), states, signedIn: !!token };
    return { ok: true };
  } catch (err) {
    osWait = OS_MIN_MS;
    return { ok: false, status: err && err.name === "TimeoutError" ? "timed out" : String(err && err.message || err) };
  }
}

// OpenSky's planes as the page expects them, each moved on by its speed and heading
// for the seconds since OpenSky last saw it (OpenSky's answer may be up to 30 s old).
function osAircraft() {
  if (!osLast) return [];
  const nowS = Date.now() / 1000, out = [];
  for (const s of osLast.states) {
    const lon = s[5], lat = s[6];
    if (lat == null || lon == null) continue;
    const age = nowS - (s[3] || s[4] || nowS);
    if (age > OS_MAX_AGE_S) continue;
    const gnd = !!s[8], mps = s[9] || 0, trk = s[10];
    let la = lat, lo = lon;
    if (!gnd && trk != null && mps > 0 && age > 0) {
      const d = mps * age, th = trk * Math.PI / 180;
      la = lat + (d * Math.cos(th)) / 111320;
      lo = lon + (d * Math.sin(th)) / (111320 * Math.cos(lat * Math.PI / 180));
    }
    out.push({
      hex: s[0], flight: s[1], lon: lo, lat: la,
      alt_baro: gnd ? "ground" : (s[7] != null ? s[7] / 0.3048 : null),
      gs: mps * 1.944, track: trk,
      baro_rate: s[11] != null ? s[11] * 196.85 : 0,
    });
  }
  return out;
}

// Start an OpenSky call if one is due. Visitors share the call in flight.
function osRefresh(env) {
  if (osPending) return osPending;
  if (Date.now() - osTry < osWait) return null;
  osPending = osFetch(env).then(r => { osLastStatus = r.ok ? null : r.status; return r; }).finally(() => { osPending = null; });
  return osPending;
}
let osLastStatus = null;

function osStatus() {
  if (!osLast) return osLastStatus || "no answer yet";
  const age = Math.round((Date.now() - osLast.at) / 1000);
  let st = "OK, " + osLast.states.length + " aircraft, " + age + " s old" + (osLast.signedIn ? ", signed in" : ", anonymous");
  if (osRemaining != null) st += ", " + osRemaining + " credits left today";
  if (osLastStatus) st += " (last try: " + osLastStatus + ")";
  return st;
}

// Ask every ADS-B feed at once, plus OpenSky when it is due, and merge the planes.
// waitMs is how long to wait for OpenSky; past that, its last answer is used and the
// call finishes in the background (ctx.waitUntil), ready for the next visitor.
async function askFeeds(env, ctx, waitMs = 2500, withOpenSky = true) {
  const os = withOpenSky ? osRefresh(env) : null;
  if (os && ctx) ctx.waitUntil(os);
  const [results] = await Promise.all([
    Promise.all(UPSTREAMS.map(tryFeed)),
    os ? Promise.race([os, new Promise(r => setTimeout(r, waitMs))]) : null,
  ]);
  const seen = new Map(), srcs = [];
  const add = (name, list) => {
    let n = 0;
    for (const a of list) {
      const h = String(a.hex || "").trim().toLowerCase();
      if (!h || seen.has(h)) continue;
      seen.set(h, a); n++;
    }
    if (n) srcs.push(name);
  };
  results.forEach((r, k) => { if (r.ok) add(UPSTREAMS[k].name, r.list); });
  const osList = withOpenSky ? osAircraft() : [];
  if (osList.length) add("OpenSky", osList);
  const anyOk = results.some(r => r.ok) || (withOpenSky && osLast && Date.now() - osLast.at < OS_MAX_AGE_S * 1000);
  return { results, hit: anyOk ? { src: srcs.join(" + ") || UPSTREAMS[results.findIndex(r => r.ok)]?.name || "OpenSky", aircraft: [...seen.values()] } : null };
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
    // The stored set is only a fallback, so the cron leaves OpenSky's credits alone
    // unless every other feed refuses.
    let { hit } = await askFeeds(env, ctx, 0, false);
    if (!hit) {
      // One more try after a short wait, with OpenSky this time; the feeds' limits are often brief.
      await new Promise(r => setTimeout(r, 15000));
      ({ hit } = await askFeeds(env, ctx, 9000, true));
    }
    if (!hit) return;
    const now = Date.now();
    last = { at: now, body: JSON.stringify(hit) };
    await env.PLANES.put(KV_KEY, JSON.stringify({ at: now, src: hit.src, aircraft: hit.aircraft }));
  },

  async fetch(request, env, ctx) {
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
      // ?check never spends an extra OpenSky credit: it shows the last answer, and asks
      // only if a call is due anyway.
      const os = osRefresh(env);
      if (os) await os;
      report.OpenSky = osStatus();
      report.openskyAccount = env && env.OPENSKY_CLIENT_ID && env.OPENSKY_CLIENT_SECRET ? "secrets set" : "no secrets, asking anonymously";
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

    const { results, hit } = await askFeeds(env, ctx);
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
    const tried = results.map((r, k) => UPSTREAMS[k].name + ": " + r.status).concat("OpenSky: " + osStatus());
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
