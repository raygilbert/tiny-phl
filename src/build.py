"""Assemble the pages from their sources and the baked map, train and weather data.

index.html is the 3D model (src/3d.src.html), 2d/index.html the flat map (src/tiny-phl.src.html), and
3d/index.html sends the old 3D address on to the main page.

Run from the repository root: python3 src/build.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
src = (root / "src" / "tiny-phl.src.html").read_text()
import json, re, base64
_d = json.loads((root / "src" / "data.json").read_text())
# the airport's stands (painted lead-in lines) at the terminal piers, which the gates are built from
_d["stands"] = [s for s in json.loads((root / "src" / "detail.json").read_text())["stand"] if re.match(r"[A-F]\d", s[0] or "")]
# and the stands on the UPS cargo ramp south of runway 9R/27L, which have no names in the map data
_d["cargo"] = [s[1] for s in json.loads((root / "src" / "detail.json").read_text())["stand"]
               if not s[0] and all(-1200 < s[1][i] / 2 < -420 and -1160 < s[1][i + 1] / 2 < -975 for i in range(0, len(s[1]), 2))]
# and where the control tower stands (the holiday tree goes up on the lawn beside it)
_d["tower"] = [x / 2 for x in json.loads((root / "src" / "detail.json").read_text())["tower"]]
# and the outline of that ramp, which the flat map draws (its own aprons are the terminal ones)
_d["cargoApron"] = [a for a in json.loads((root / "src" / "detail.json").read_text())["apron"]
                    if min(a[0::2]) / 2 < -830 < max(a[0::2]) / 2 and min(a[1::2]) / 2 < -1060 < max(a[1::2]) / 2]
# and the taxiways and taxi lanes, which planes follow between the stands and the main taxiway
_d["taxi"] = [t[2] for t in json.loads((root / "src" / "detail.json").read_text())["taxi"]]
# and the jet bridges, which a parked plane must not run into
_d["bridges"] = json.loads((root / "src" / "detail.json").read_text())["bridge"]
data = json.dumps(_d, separators=(",", ":")).replace("<", "\\u003c")
sample = (root / "replay" / "phl-traffic.json").read_text().replace("<", "\\u003c")
bundled = '<script id="bundledReplay" type="application/json">' + sample + '</script>\n'
body = src.replace("__DATA__", data)
body = body.replace("<title>Tiny PHL</title>\n", "", 1)
body = body.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', "", 1)
head = (
    "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n"
    "<title>Tiny PHL</title>\n"
    "<meta name=\"description\" content=\"A little working model of Philadelphia International Airport (PHL): planes on the runways and taxiways, SEPTA Airport Line trains, live KPHL weather and the runways in use. Inspired by Tiny SFO by Eliot Hertenstein.\">\n"
    "<link rel=\"canonical\" href=\"https://raygilbert.github.io/tiny-phl/2d/\">\n"
    "<meta property=\"og:type\" content=\"website\">\n"
    "<meta property=\"og:title\" content=\"Tiny PHL\">\n"
    "<meta property=\"og:description\" content=\"A little working model of Philadelphia International Airport (PHL): planes, runways, SEPTA Airport Line trains and live KPHL weather.\">\n"
    "<meta property=\"og:url\" content=\"https://raygilbert.github.io/tiny-phl/2d/\">\n"
    '''<meta name="author" content="Ray Gilbert">
<meta property="og:image" content="https://raygilbert.github.io/tiny-phl/tiny-phl-social.jpg">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta property="og:image:alt" content="A jet at Terminal B with a baggage tug and ground crew at miniature Philadelphia International Airport.">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:image" content="https://raygilbert.github.io/tiny-phl/tiny-phl-social.jpg">
<meta name="twitter:image:alt" content="A jet at Terminal B with a baggage tug and ground crew at miniature Philadelphia International Airport.">
'''
    "<meta name=\"twitter:title\" content=\"Tiny PHL\">\n"
    "<meta name=\"twitter:description\" content=\"A little working model of Philadelphia International Airport (PHL): planes, runways, SEPTA trains and live KPHL weather.\">\n"
    "<style>body{margin:0}</style>\n</head>\n<body>\n"
)
(root / "2d").mkdir(exist_ok=True)
# the Philly guide (a cartoon Liberty Bell with facts and a Visit Philadelphia link) goes on both pages
guide = (root / "src" / "guide.html").read_text()
(root / "2d" / "index.html").write_text(head + bundled + body + "\n" + guide + "</body>\n</html>\n")
print("wrote 2d/index.html")

# 3D page: the same map, traffic, train, weather and live-feed code, drawn with three.js.
_d["stadiumRoads"] = json.loads((root / "src" / "stadium-roads.json").read_text())
_d["stadiumBuildings"] = json.loads((root / "src" / "stadium-buildings.json").read_text())
data3d = json.dumps(_d, separators=(",", ":")).replace("<", "\\u003c")
lines = src.split("\n")
start = next(i for i, l in enumerate(lines) if l.startswith("const D=JSON.parse("))
end = next(i for i, l in enumerate(lines) if "camera and render" in l)
s0 = next(i for i, l in enumerate(lines) if l.strip() == "seed=11;")
s1 = next(i for i, l in enumerate(lines) if l.startswith("const SHORE="))
core = "\n".join(lines[start:end] + ["/* scenery shared with the 2D map */"] + lines[s0:s1 + 1])
three = (root / "src" / "3d.src.html").read_text()

# The renderer is an ordinary part of the 3D build. Both pages use the same simulation.
graphics = root / "src" / "miniature"
vendor = root / "src" / "vendor"
def bundled_module(name):
    code = (vendor / name).read_text().replace("'./phl-three.mjs'", "'three'")
    return "data:text/javascript;base64," + base64.b64encode(code.encode()).decode()

imports = {
    "three": bundled_module("phl-three.mjs"),
    "three/addons/controls/OrbitControls.js": bundled_module("OrbitControls.js"),
    "three/addons/utils/BufferGeometryUtils.js": bundled_module("phl-util.mjs"),
    "three/addons/geometries/RoundedBoxGeometry.js": bundled_module("round.mjs"),
}
modules = ["model", "service", "aircraft", "world", "lighting", "camera", "viewer"]
deck = graphics / "deck"
sections = {
    "__DECK_CONTROLS__": (deck / "controls.html").read_text(),
    "__DECK__": "\n".join((deck / (name + ".js")).read_text()
                         for name in ("drawing", "glass", "instruments", "flight")),
    "__THREE__": "<!-- " + (vendor / "LICENSE.txt").read_text() + " -->\n"
                 + '<script type="importmap">' + json.dumps({"imports": imports}) + "</script>",
    "__VIEW_CONTROLS__": (graphics / "controls.html").read_text(),
    "__CITY_BLOCKS__": (graphics / "city.js").read_text(),
    "__SNOW__": (graphics / "snow.js").read_text(),
    "__ATMOSPHERE__": (graphics / "atmosphere.js").read_text(),
    "__MINIATURE__": "\n".join((graphics / (m + ".js")).read_text() for m in modules),
}
for key, section in sections.items():
    if three.count(key) != 1:
        raise ValueError("Missing or duplicate section " + key)
    three = three.replace(key, section)

# coordinate lists go in as differences from the point before (the page adds them back up), which gzips far smaller
_det = json.loads((root / "src" / "detail.json").read_text())
DZ = {"aero": -1, "apron": -1, "bridge": -1, "park": -1, "water": -1, "wet": -1, "grass": -1, "rail": -1, "pool": -1,
      "chain": 3, "taxi": 2, "stand": 1, "bldg": 2, "road": 3, "wood": 1, "land": 1, "pitch": 1, "stream": 1, "pier": 1}
def _dz(f):
    return f[:2] + [f[i] - f[i - 2] for i in range(2, len(f))]
for _k, _j in DZ.items():
    _det[_k] = [_dz(e) if _j < 0 else e[:_j] + [_dz(e[_j])] + e[_j + 1:] for e in _det[_k]]
detail = json.dumps({"z": DZ, **_det}, separators=(",", ":")).replace("<", "\\u003c")
three = three.replace("__CORE__", core, 1).replace("__DATA__", data3d, 1).replace("__DETAIL__", detail, 1)
i = three.rindex("</body>")
three = three[:i] + bundled + guide + three[i:]
(root / "index.html").write_text(three)
print("wrote index.html")
# The 3D model used to live at /3d/; keep that address working, with its ?replay or ?t= settings.
(root / "3d").mkdir(exist_ok=True)
(root / "3d" / "index.html").write_text(
    "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n<title>Tiny PHL</title>\n"
    "<link rel=\"canonical\" href=\"../\">\n<meta http-equiv=\"refresh\" content=\"0; url=../\">\n"
    "<script>location.replace('../'+location.search+location.hash)</script>\n</head>\n<body>\n"
    "<p>Tiny PHL in 3D is now the main page: <a href=\"../\">open it here</a>.</p>\n</body>\n</html>\n")
print("wrote 3d/index.html (forwards to the main page)")
