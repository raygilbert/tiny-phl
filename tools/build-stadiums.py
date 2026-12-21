"""Bake Philadelphia's big sports venues into src/data.json under "stadiums", from the OpenStreetMap
outlines in tools/cache/osm-stadiums.json.gz (see tools/fetch-stadiums.py).

Each venue: name, kind, outer and inner rings of the stands (lon, lat), the playing field, and the height of
the stands in metres. Heights are rough, from photos, since OSM gives none for these buildings."""
import gzip, json
from pathlib import Path

root = Path(__file__).resolve().parent.parent
osm = json.load(gzip.open(root / "tools" / "cache" / "osm-stadiums.json.gz"))
byid = {}
for area in osm.values():
    for e in area["elements"]:
        byid[(e["type"], e["id"])] = e

def ring(geom):
    pts = [[round(g["lon"], 6), round(g["lat"], 6)] for g in geom]
    if len(pts) > 2 and pts[0] == pts[-1]:
        pts.pop()
    return pts

def way(i):
    return ring(byid[("way", i)]["geometry"])

def rel(i, role):
    return [ring(m["geometry"]) for m in byid[("relation", i)]["members"] if m["role"] == role]

V = [
    {"name": "Lincoln Financial Field", "kind": "football", "h": 46,
     "outer": rel(2294758, "outer")[0], "inner": rel(2294758, "inner")[0], "field": rel(2294758, "inner")[0]},
    {"name": "Citizens Bank Park", "kind": "baseball", "h": 34,
     "outer": rel(1348884, "outer")[0], "inner": rel(1348884, "inner")[0],
     "field": rel(1348884, "inner")[0]},
    {"name": "Xfinity Mobile Arena", "kind": "arena", "h": 36, "outer": way(25312366)},
    {"name": "Subaru Park", "kind": "soccer", "h": 22, "outer": way(158031721), "field": way(182552791),
     "stands": [way(631855184), way(631855185)] + rel(8631272, "outer")},
]
# the surface lots around the venues, which ground them in a sea of asphalt and light poles
lots = []
for area in osm.values():
    for e in area["elements"]:
        t = e.get("tags", {})
        if e["type"] == "way" and "geometry" in e and t.get("amenity") == "parking" and t.get("parking", "surface") == "surface":
            lots.append(way(e["id"]))
# the Delaware's Pennsylvania bank from below Chester up to the airport's mapped area, so the 3D's far river
# follows the real shore and Subaru Park and its lots sit on land, not in the water. These coastline ways, in order
# downstream to upstream; the run up Darby Creek's mouth (754611124 to 754611123) is left out so the bank stays
# one line, and the last way is cut once it has passed under the airport's own mapped shore (1.3 km west of the origin).
BANK = [121969581, 1036668564, 1036668562, 229128480, 48377468]

def simplify(pts, tol):
    """Douglas-Peucker in degrees scaled to metres, so the bank keeps its shape in a few hundred points."""
    if len(pts) < 3:
        return pts
    import math
    kx = 111320 * math.cos(math.radians(39.85))
    def dist(p, a, b):
        ax, ay, bx, by, px, py = a[0]*kx, a[1]*110574, b[0]*kx, b[1]*110574, p[0]*kx, p[1]*110574
        dx, dy = bx - ax, by - ay
        L = dx*dx + dy*dy
        t = 0 if L == 0 else max(0, min(1, ((px-ax)*dx + (py-ay)*dy) / L))
        return math.hypot(px - ax - t*dx, py - ay - t*dy)
    i, dm = 0, 0
    for k in range(1, len(pts) - 1):
        dd = dist(pts[k], pts[0], pts[-1])
        if dd > dm:
            i, dm = k, dd
    if dm <= tol:
        return [pts[0], pts[-1]]
    return simplify(pts[:i+1], tol)[:-1] + simplify(pts[i:], tol)

bank = []
for wid in BANK:
    pts = way(wid) if ("way", wid) in byid else []
    if bank and pts and bank[-1] == pts[0]:
        pts = pts[1:]
    bank += pts
import math
def u_of(q):  # the model's u (metres along runway 9L/27R) for a lon/lat, as uv() in src/tiny-phl.src.html
    c = math.cos(math.radians(39.8735))
    e, n = (q[0] + 75.245) * c * 111320, (q[1] - 39.8735) * 110574
    return e * math.sin(math.radians(75.6)) + n * math.cos(math.radians(75.6))
cut = next((k for k, q in enumerate(bank) if u_of(q) > -1300), len(bank))
bank = simplify(bank[:cut], 6)

p = root / "src" / "data.json"
d = json.loads(p.read_text())
d["stadiums"] = V
d["stadiumLots"] = lots
d["riverBank"] = bank
p.write_text(json.dumps(d, separators=(",", ":")))
print("baked", len(V), "venues,", len(lots), "lots and", len(bank), "river bank points into", p)
