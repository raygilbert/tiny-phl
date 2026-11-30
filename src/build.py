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
