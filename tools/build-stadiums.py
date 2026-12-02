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
        if e["type"] == "way" and t.get("amenity") == "parking" and t.get("parking", "surface") == "surface":
            lots.append(way(e["id"]))
p = root / "src" / "data.json"
d = json.loads(p.read_text())
d["stadiums"] = V
d["stadiumLots"] = lots
p.write_text(json.dumps(d, separators=(",", ":")))
print("baked", len(V), "venues and", len(lots), "lots into", p)
