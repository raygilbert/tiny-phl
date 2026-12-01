// Records a stretch of real PHL traffic for Tiny PHL's replay mode (open the page with ?replay).
// Runs in GitHub Actions (see .github/workflows/record-traffic.yml), where the free ADS-B feeds
// can be reached directly. Usage: node tools/record-traffic.mjs [minutes] [intervalSeconds]
import { writeFileSync, mkdirSync } from "node:fs";

const LAT = 39.8721, LON = -75.2411, NM = 12;
const FEEDS = [
  ["adsb.lol", `https://api.adsb.lol/v2/lat/${LAT}/lon/${LON}/dist/${NM}`],
  ["airplanes.live", `https://api.airplanes.live/v2/point/${LAT}/${LON}/${NM}`],
  ["adsb.fi", `https://opendata.adsb.fi/api/v2/lat/${LAT}/lon/${LON}/dist/${NM}`],
];
const minutes = +(process.argv[2] || 25), every = +(process.argv[3] || 10);
const UA = { "User-Agent": "tiny-phl-recorder/1.0 (+https://github.com/raygilbert/tiny-phl)", Accept: "application/json" };
const sleep = ms => new Promise(r => setTimeout(r, ms));

async function get(url, ms = 8000) {
  const ac = new AbortController(), t = setTimeout(() => ac.abort(), ms);
  try { const r = await fetch(url, { headers: UA, signal: ac.signal }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); }
  finally { clearTimeout(t); }
}
async function poll() {
  for (const [name, url] of FEEDS) {
    try { const j = await get(url); const a = j.ac || j.aircraft; if (Array.isArray(a)) return { name, a }; }
    catch (e) { console.log(name, e.message); }
  }
  return null;
}
async function metar() {
  try {
    const j = await get("https://api.weather.gov/stations/KPHL/observations?limit=6");
    const o = (j.features || []).find(f => f.properties && f.properties.rawMessage);
    if (o) { const m = o.properties.rawMessage.trim(); return /^(METAR|SPECI) /.test(m) ? m : "METAR " + m; }
  } catch (e) { console.log("weather.gov", e.message); }
  return null;
}

async function atis() {
  try { const j = await get("https://atis.info/api/KPHL"); if (Array.isArray(j) && j.length) return j; }
  catch (e) { console.log("atis.info", e.message); }
  return null;
}

const r5 = x => x == null ? null : Math.round(x * 1e5) / 1e5, r1 = x => x == null ? null : Math.round(x * 10) / 10;
const info = {}, frames = [], srcs = new Set();
const start = Date.now(), end = start + minutes * 60e3;
const wx = await metar(), atisNow = await atis();
while (Date.now() < end) {
  const tick = Date.now(), got = await poll();
  if (got) {
    srcs.add(got.name);
    const ac = [];
    for (const a of got.a) {
      if (!a.hex || a.lat == null || a.lon == null || a.alt_baro == null) continue;
      if (!info[a.hex]) info[a.hex] = [a.t || null, a.r || null, a.desc || null, a.ownOp || null, a.year || null];
      ac.push([a.hex, (a.flight || "").trim() || null, r5(a.lat), r5(a.lon), a.alt_baro === "ground" ? "ground" : Math.round(+a.alt_baro),
        r1(a.gs), r1(a.track ?? a.true_heading), a.baro_rate == null ? null : Math.round(a.baro_rate)]);
    }
    frames.push({ t: Math.round((tick - start) / 1000), ac });
    console.log(new Date(tick).toISOString(), got.name, ac.length, "aircraft");
  }
  await sleep(Math.max(0, every * 1000 - (Date.now() - tick)));
}
if (frames.length < 3) { console.error("Too few frames recorded; not saving."); process.exit(1); }
const out = {
  about: "Recorded PHL traffic for Tiny PHL's replay mode. Positions from free ADS-B feeds; not for navigation.",
  recorded: new Date(start).toISOString(), src: [...srcs].join(", "), interval: every, metar: wx, atis: atisNow,
  fields: ["hex", "flight", "lat", "lon", "alt_baro", "gs", "track", "baro_rate"],
  infoFields: ["t", "r", "desc", "ownOp", "year"], info, frames,
};
mkdirSync("replay", { recursive: true });
writeFileSync("replay/phl-traffic.json", JSON.stringify(out));
console.log("Saved", frames.length, "frames,", Object.keys(info).length, "aircraft");
