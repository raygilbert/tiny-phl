"""Turn the OpenStreetMap download (tools/cache/osm-phl.json.gz, from the Fetch OSM data workflow) into the
compact src/detail.json that the 3D map draws its detail from.

Coordinates use the map's own frame (see uv() in src/tiny-phl.src.html), in half-metre integer units.
Map data (c) OpenStreetMap contributors, ODbL.  Run from the repository root: python3 tools/build-detail.py
"""
import gzip, json, math
from pathlib import Path

root = Path(__file__).resolve().parent.parent
osm = json.load(gzip.open(root / "tools" / "cache" / "osm-phl.json.gz"))["elements"]
data = json.load(open(root / "src" / "data.json"))

R = math.pi / 180
LAT0, LON0 = 39.8735, -75.245
MX, MY = math.cos(LAT0 * R) * 111320, 110574
SB, CB = math.sin(75.6 * R), math.cos(75.6 * R)
def uv(lon, lat):
    e, n = (lon - LON0) * MX, (lat - LAT0) * MY
    return (e * SB + n * CB, -e * CB + n * SB)

def dp(pts, tol):
    """Douglas-Peucker simplification."""
    if len(pts) < 3: return pts
    a, b = pts[0], pts[-1]; dx, dy = b[0] - a[0], b[1] - a[1]; L = math.hypot(dx, dy)
    best, bi = -1, 0
    for i in range(1, len(pts) - 1):
        p = pts[i]
        d = abs(dy * (p[0] - a[0]) - dx * (p[1] - a[1])) / L if L > 1e-9 else math.hypot(p[0] - a[0], p[1] - a[1])
        if d > best: best, bi = d, i
    if best <= tol: return [a, b]
    return dp(pts[:bi + 1], tol)[:-1] + dp(pts[bi:], tol)

def q(pts):
    out = []
    for p in pts: out += [round(p[0] * 2), round(p[1] * 2)]
    return out

def line(g): return [uv(p["lon"], p["lat"]) for p in g]

def rings_of(e):
    """Outer rings of a closed way or a multipolygon relation (member ways joined end to end)."""
    if e["type"] == "way":
        g = e.get("geometry")
        return [line(g)] if g and len(g) > 3 else []
    segs = [line(m["geometry"]) for m in e.get("members", []) if m.get("role") == "outer" and m.get("geometry")]
    rings = []
    while segs:
        r = segs.pop(0)
        changed = True
        while changed and math.dist(r[0], r[-1]) > 0.5:
            changed = False
            for i, s in enumerate(segs):
                if math.dist(r[-1], s[0]) < 0.5: r += s[1:]
                elif math.dist(r[-1], s[-1]) < 0.5: r += s[::-1][1:]
                elif math.dist(r[0], s[-1]) < 0.5: r = s[:-1] + r
                elif math.dist(r[0], s[0]) < 0.5: r = s[::-1][:-1] + r
                else: continue
                segs.pop(i); changed = True; break
        if len(r) > 3: rings.append(r)
    return rings

def area(r): return abs(sum(r[i][0] * r[i - 1][1] - r[i - 1][0] * r[i][1] for i in range(len(r)))) / 2
def centroid(r): return (sum(p[0] for p in r) / len(r), sum(p[1] for p in r) / len(r))
def inside(p, poly):
    c = False; j = len(poly) - 1
    for i in range(len(poly)):
        if (poly[i][1] > p[1]) != (poly[j][1] > p[1]) and p[0] < (poly[j][0] - poly[i][0]) * (p[1] - poly[i][1]) / (poly[j][1] - poly[i][1]) + poly[i][0]:
            c = not c
        j = i
    return c

TERM = [[uv(x, y) for x, y in pts] for pts in data["terminals"].values()]
def num(s):
    try: return float(str(s).replace("m", "").replace(",", ".").split(";")[0].strip())
    except Exception: return None

out = {k: [] for k in ["aero", "chain", "taxi", "apron", "stand", "bridge", "bldg", "road", "park", "water", "wet", "wood", "grass", "als", "tank", "rail",
                       "land", "pitch", "pool", "stream", "pier", "mast"]}
LANDC = {"residential": 0, "industrial": 1, "commercial": 2, "retail": 2, "cemetery": 3, "military": 4, "brownfield": 5, "railway": 6,
         "recreation_ground": 7, "park": 7, "garden": 7, "nature_reserve": 7, "playground": 8, "sports_centre": 9}
SPORT = {"baseball": 1, "softball": 1, "soccer": 2, "american_football": 3, "american_football;soccer": 3, "tennis": 4, "basketball": 5, "pickleball": 4}
MAST = {"tower": 0, "communication": 1, "radar": 2, "water_tower": 3, "crane": 4, "flagpole": 5, "navigation": 6, "observation": 0}
tower = None
ways = []
ROADW = {"motorway": 11, "trunk": 10, "primary": 11, "secondary": 9, "tertiary": 8, "motorway_link": 6, "trunk_link": 6,
         "primary_link": 6, "secondary_link": 6, "tertiary_link": 6, "residential": 7, "unclassified": 6, "service": 4.5}
ROADC = {"motorway": 0, "trunk": 0, "motorway_link": 1, "trunk_link": 1, "primary": 1, "secondary": 1, "primary_link": 1,
         "secondary_link": 1, "tertiary": 2, "tertiary_link": 2, "residential": 2, "unclassified": 2, "service": 3}

for e in osm:
    t = e.get("tags", {})
    a, b, hw = t.get("aeroway"), t.get("building"), t.get("highway")
    g = e.get("geometry")
    if e["type"] == "node":
        p = uv(e["lon"], e["lat"])
        if a == "navigationaid" and t.get("navigationaid") == "als": out["als"].append(q([p]))
        if t.get("man_made") == "tower" and t.get("tower:type") == "aircraft_control": tower = q([p])
        mm = t.get("man_made")
        if mm in ("tower", "water_tower", "crane", "flagpole") and t.get("tower:type") != "aircraft_control":
            k = MAST.get(t.get("tower:type", ""), MAST.get(mm, 0)) if mm == "tower" else MAST[mm]
            out["mast"].append([k, round((num(t.get("height")) or 0) * 2)] + q([p]))
        continue
    if a == "aerodrome" and t.get("name") == "Philadelphia International Airport":
        for r in rings_of(e): out["aero"].append(q(dp(r, 2)))
        continue
    if e["type"] == "way" and a in ("taxiway", "taxilane") and g:
        out["taxi"].append([1 if a == "taxilane" else 0, t.get("ref", ""), q(dp(line(g), 0.8))]); continue
    if a == "apron":
        for r in rings_of(e): out["apron"].append(q(dp(r, 0.8)))
        continue
    if e["type"] == "way" and a == "parking_position" and g:
        out["stand"].append([t.get("ref", ""), q(dp(line(g), 0.5))]); continue
    if e["type"] == "way" and a == "jet_bridge" and g:
        pts = line(g)
        # put the terminal end first
        def dterm(p): return min(min(math.dist(p, v) for v in T) for T in TERM)
        if dterm(pts[-1]) < dterm(pts[0]): pts = pts[::-1]
        out["bridge"].append(q(pts)); continue
    if e["type"] == "way" and t.get("man_made") == "tower" and t.get("tower:type") == "aircraft_control" and g:
        tower = q([centroid(line(g))])
    if t.get("man_made") == "storage_tank":
        for r in rings_of(e):
            c = centroid(r); rad = math.sqrt(area(r) / math.pi)
            if rad > 2: out["tank"].append([round(c[0] * 2), round(c[1] * 2), round(rad * 2), round((num(t.get("height")) or min(16, 6 + rad * .45)) * 2)])
        continue
    if b or a in ("hangar", "terminal"):
        if a == "terminal" or t.get("man_made") == "tower" and t.get("tower:type") == "aircraft_control": continue
        for r in rings_of(e):
            if area(r) < 12: continue
            c = centroid(r)
            if any(inside(c, T) for T in TERM): continue
            h = num(t.get("height"))
            lv = num(t.get("building:levels"))
            kind = "hangar" if a == "hangar" or b == "hangar" else \
                   "apt" if b == "apartments" else \
                   "shop" if b in ("retail", "commercial", "office", "supermarket", "hotel") or t.get("shop") else \
                   "civic" if b in ("school", "public", "civic", "church", "fire_station", "government") or t.get("amenity") in ("school", "fire_station", "police", "library", "place_of_worship") else \
                   "garage" if b in ("parking",) or t.get("parking") == "multi-storey" else \
                   "home" if b in ("house", "semidetached_house", "terrace", "detached", "residential", "apartments") else \
                   "shed" if b in ("shed", "roof", "garage", "garages", "carport") else \
                   "ind" if b in ("industrial", "warehouse", "transportation", "storage_tank", "service") else "other"
            if not h: h = lv * 3.3 if lv else {"hangar": 18, "garage": 14, "home": 9, "shed": 3.5, "ind": 10, "other": 8, "apt": 13, "shop": 7, "civic": 10}[kind]
            if b == "roof": h = max(h, 5)
            cls = ["home", "ind", "hangar", "garage", "shed", "other", "shop", "civic", "apt"].index(kind)
            rs = {"gabled": 1, "hipped": 2, "flat": 3}.get(t.get("roof:shape"), 0)
            out["bldg"].append([cls, round(h * 2), q(dp(r, 0.4))] + ([rs] if rs else []))
        continue
    if e["type"] == "way" and hw in ROADW and g:
        if hw == "service" and t.get("service") in ("parking_aisle", "drive-through"): continue
        w = num(t.get("width")) or ROADW[hw] * (1.6 if hw == "motorway" and t.get("lanes", "2") in ("3", "4") else 1)
        pts = dp(line(g), 0.8)
        out["road"].append([ROADC[hw], round(w * 2), 1 if t.get("bridge") == "yes" else 0, q(pts)])
        if hw in ("motorway", "trunk", "primary", "secondary"):
            ow = t.get("oneway", "yes" if hw == "motorway" else "no") == "yes"
            ways.append([0 if hw in ("motorway", "trunk") else 1, ow, pts])
        continue
    if t.get("leisure") == "pitch":
        for r in rings_of(e): out["pitch"].append([SPORT.get(t.get("sport"), 0), q(dp(r, 0.3))])
        continue
    if t.get("leisure") == "swimming_pool":
        for r in rings_of(e): out["pool"].append(q(dp(r, 0.3)))
        continue
    if e["type"] == "way" and t.get("waterway") in ("stream", "ditch", "drain", "canal") and g and math.dist(line(g[:1])[0], line(g[-1:])[0]) > 1:
        out["stream"].append([{"canal": 12, "stream": 4, "ditch": 2.5, "drain": 2}[t["waterway"]] * 2, q(dp(line(g), 1))]); continue
    if t.get("man_made") in ("pier", "breakwater") and e["type"] == "way" and g:
        pts = line(g); closed = math.dist(pts[0], pts[-1]) < .5
        out["pier"].append([0 if closed else round((num(t.get("width")) or (8 if t["man_made"] == "breakwater" else 5)) * 2), q(dp(pts, .5))]); continue
    if t.get("man_made") in ("tower", "water_tower", "crane") and e["type"] == "way" and t.get("tower:type") != "aircraft_control":
        for r in rings_of(e):
            c = centroid(r); k = MAST.get(t.get("tower:type", ""), 0) if t["man_made"] == "tower" else MAST[t["man_made"]]
            out["mast"].append([k, round((num(t.get("height")) or 0) * 2)] + q([c]))
        continue
    if (t.get("landuse") in LANDC or t.get("leisure") in LANDC) and not t.get("building"):
        k = LANDC.get(t.get("landuse")) if t.get("landuse") in LANDC else LANDC[t["leisure"]]
        for r in rings_of(e):
            if area(r) > 80: out["land"].append([k, q(dp(r, 1.5))])
        continue
    if t.get("amenity") == "parking" and t.get("parking") != "multi-storey":
        for r in rings_of(e): out["park"].append(q(dp(r, 0.8)))
        continue
    if t.get("natural") == "water" or t.get("waterway") == "riverbank":
        for r in rings_of(e):
            if area(r) > 150: out["water"].append(q(dp(r, 1.2)))
        continue
    if t.get("natural") == "wetland":
        for r in rings_of(e): out["wet"].append(q(dp(r, 2)))
        continue
    if t.get("natural") in ("wood", "scrub") or t.get("landuse") == "forest":
        for r in rings_of(e): out["wood"].append([1 if t.get("natural") == "scrub" else 0, q(dp(r, 2))])
        continue
    if t.get("landuse") in ("grass", "meadow") or t.get("natural") == "grassland":
        for r in rings_of(e): out["grass"].append(q(dp(r, 1.5)))
        continue
    if e["type"] == "way" and t.get("railway") == "rail" and g and t.get("name") != "Airport Line":
        out["rail"].append(q(dp(line(g), 1)))

# Join the big roads into long chains for the cars to drive along.
def key(p): return (round(p[0]), round(p[1]))
for cls in (0, 1):
    for ow in (True, False):
        pool = [w[2] for w in ways if w[0] == cls and w[1] == ow]
        used = [False] * len(pool)
        for i in range(len(pool)):
            if used[i]: continue
            used[i] = True; ch = list(pool[i]); grew = True
            while grew:
                grew = False
                for j, w in enumerate(pool):
                    if used[j]: continue
                    if math.dist(ch[-1], w[0]) < 2: ch += w[1:]
                    elif math.dist(w[-1], ch[0]) < 2: ch = w[:-1] + ch
                    elif not ow and math.dist(ch[-1], w[-1]) < 2: ch += w[::-1][1:]
                    elif not ow and math.dist(w[0], ch[0]) < 2: ch = w[::-1][:-1] + ch
                    else: continue
                    used[j] = True; grew = True
            L = sum(math.dist(ch[k], ch[k - 1]) for k in range(1, len(ch)))
            if L > 500: out["chain"].append([cls, 1 if ow else 0, round(L), q(ch)])

out["tower"] = tower
s = json.dumps(out, separators=(",", ":"))
(root / "src" / "detail.json").write_text(s)
print({k: len(v) if isinstance(v, list) else v for k, v in out.items()}, f"{len(s) / 1e6:.2f} MB")
