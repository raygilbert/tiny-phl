/* Flies the two easter eggs to their stadiums many times and checks that neither passes through anything tall
   there: the ballpark's light towers, the video boards, the Linc's canopies, or the stands themselves.

   Run it after building the pages:  ./dev check   (or: python3 src/build.py && node tools/check-egg-flights.mjs)
   Optional: node tools/check-egg-flights.mjs 300   to fly 300 trips each (default 60).

   The stadium shapes come from the flat map's own copy (STAD2), which is built from the same data and numbers as
   the 3D bowls: towers at 90% of the way from the inner edge of the stands to the outer wall, STAD_POLE metres above
   the roof line with a bank of lamps 16 m wide reaching STAD_BANK higher; boards at 82%; seats climbing in two
   tiers from the field to the rim; canopies at the roof line where the 3D view puts them. */
import { load } from './core-harness.mjs';
import { fileURLToPath } from 'node:url';
const page = fileURLToPath(new URL('../2d/index.html', import.meta.url));
const T = load(page), TRIPS = +process.argv[2] || 60, DT = 1 / 30, TAU = Math.PI * 2;
const lerp = (a, b, t) => a + (b - a) * t;

/* the tall parts of each open bowl, as the 3D view builds them */
function partsOf(S) {
  const N = S.N, top = S.h * .78, hw = top + 2.5, parts = [];
  for (const k of S.towers || []) { const p = S.at(k, .9); parts.push({ what: 'light tower', u: p[0], v: p[1], rad: 8, h: S.h + T.STAD_POLE + T.STAD_BANK }) }
  const board = (k, w, h) => { const p = S.at(k, .82); parts.push({ what: 'video board', u: p[0], v: p[1], rad: w / 2, h: top + 2 + h }) };
  if (S.kind === 'football') { const k0 = Math.round(((S.ax % TAU) + TAU) % TAU / TAU * N) % N; board(k0, 48, 13); board((k0 + N / 2) % N, 48, 13) }
  if (S.kind === 'baseball') { let kb = 0, best = -1; for (let k = 0; k < N; k++) if (S.RI[k] > best) { best = S.RI[k]; kb = k } board((kb + N / 8 | 0) % N, 30, 18) }
  /* the stands: height above the ground at a fraction f of the way from their inner edge to the outer wall */
  const bowlH = f => f < .44 ? lerp(2, .40 * top, f / .44) : f < .52 ? lerp(.40 * top, .53 * top, (f - .44) / .08) : f < .95 ? lerp(.53 * top, top, (f - .52) / .43) : hw + 1.4;
  return { parts, bowlH, top, hw };
}

/* how far below the nearest tall thing a body of radius rb at (u,v,alt) is (positive: it is inside it) */
function clash(S, G, u, v, alt, rb) {
  let worst = null;
  for (const p of G.parts) { const d = Math.hypot(u - p.u, v - p.v); if (d < p.rad + rb && alt < p.h) { const x = p.h - alt; if (!worst || x > worst.by) worst = { what: p.what, by: x } } }
  const dx = u - S.u, dy = v - S.v, d = Math.hypot(dx, dy), a = ((Math.atan2(dy, dx) % TAU) + TAU) % TAU, k = Math.round(a / TAU * S.N) % S.N;
  const RI = S.RI[k], RO = S.RO[k], span = RO - RI;
  if (d > RI - rb && d < RO + rb) {
    let need = 0; for (let f = Math.max(0, (d - rb - RI) / span); f <= Math.min(1, (d + rb - RI) / span); f += .02) need = Math.max(need, G.bowlH(f));
    const w = S.roofW[k]; if (w > 0 && d + rb > RO - .48 * w * span) need = Math.max(need, S.h);
    if (alt < need) { const x = need - alt; if (!worst || x > worst.by) worst = { what: w > 0 && d + rb > RO - .48 * w * span ? 'canopy or stands' : 'stands', by: x } }
  }
  return worst;
}

const byKind = Object.fromEntries(T.STAD2.filter(S => S.N).map(S => [S.kind, S]));
let bad = 0;
function fly(name, go, step, get, set, kind, rb, done) {
  const S = byKind[kind], G = partsOf(S); let hits = 0, worst = null, landed = 0, low = Infinity;
  for (let i = 0; i < TRIPS; i++) {
    set(null); go(); let t = 0, hit = null;
    while (get() && t < 400) {
      step(DT); t += DT; const P = get(); if (!P) break;
      if (done(P)) { landed++; break }
      if (Math.hypot(P.u - S.u, P.v - S.v) < S.r + 60 && (P.alt || 0) > 0) {
        const c = clash(S, G, P.u, P.v, P.alt || 0, rb); if (c && (!hit || c.by > hit.by)) hit = c
        /* the closest call: how far above the tops of the towers and boards he went as he passed them */
        for (const p of G.parts) if (Math.hypot(P.u - p.u, P.v - p.v) < p.rad + rb) low = Math.min(low, P.alt - p.h);
      }
    }
    if (hit) { hits++; if (!worst || hit.by > worst.by) worst = hit }
  }
  const ok = !hits && landed === TRIPS; if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} to ${S.name}: ${landed}/${TRIPS} landed, ${hits} went through something` +
    (worst ? ` (worst: ${worst.by.toFixed(1)} m into a ${worst.what})` : '') + (isFinite(low) ? `; closest pass over a tower or board ${low.toFixed(1)} m` : ''));
}
fly('PHAN', T.phanGo, T.phanStep, () => T.PHAN, x => T.PHAN = x, 'baseball', 3, P => P.stage === 'party' && P.atPark);
if (T.eagleGo) fly('LINCOLN', T.eagleGo, T.eagleStep, () => T.EAGLE, x => T.EAGLE = x, 'football', 1.5, E => E.stage === 'landed');
process.exit(bad ? 1 : 0);
