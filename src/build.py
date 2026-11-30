"""Assemble index.html from the page source and the baked map, train and weather data.

Run from the repository root: python3 src/build.py
"""
from pathlib import Path

root = Path(__file__).resolve().parent.parent
src = (root / "src" / "tiny-phl.src.html").read_text()
data = (root / "src" / "data.json").read_text().replace("<", "\\u003c")
body = src.replace("__DATA__", data)
body = body.replace("<title>Tiny PHL</title>\n", "", 1)
body = body.replace('<meta name="claude:viewport-fit-sides" content="cover">\n', "", 1)
head = (
    "<!doctype html>\n<html lang=\"en\">\n<head>\n<meta charset=\"utf-8\">\n"
    "<meta name=\"viewport\" content=\"width=device-width,initial-scale=1,viewport-fit=cover\">\n"
    "<title>Tiny PHL</title>\n"
    "<meta name=\"description\" content=\"A little working model of Philadelphia International. Inspired by Tiny SFO by Eliot Hertenstein.\">\n"
    "<style>body{margin:0}</style>\n</head>\n<body>\n"
)
(root / "index.html").write_text(head + body + "\n</body>\n</html>\n")
print("wrote index.html")

# 3D page: the same map, traffic, train, weather and live-feed code, drawn with three.js.
lines = src.split("\n")
start = next(i for i, l in enumerate(lines) if l.startswith("const D=JSON.parse("))
end = next(i for i, l in enumerate(lines) if "camera and render" in l)
s0 = next(i for i, l in enumerate(lines) if l.strip() == "seed=11;")
s1 = next(i for i, l in enumerate(lines) if l.startswith("const SHORE="))
core = "\n".join(lines[start:end] + ["/* scenery shared with the 2D map */"] + lines[s0:s1 + 1])
three = (root / "src" / "3d.src.html").read_text()
three = three.replace("__CORE__", core, 1).replace("__DATA__", data, 1)
(root / "3d").mkdir(exist_ok=True)
(root / "3d" / "index.html").write_text(three)
print("wrote 3d/index.html")
