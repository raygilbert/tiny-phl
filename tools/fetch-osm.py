"""Download the OpenStreetMap data around PHL that the 3D map's detail is built from.

Runs in GitHub Actions (.github/workflows/fetch-osm.yml) and writes osm-phl.json. Asks in a few small
pieces and tries several public Overpass servers, because the big ones turn away heavy queries."""
import json, sys, time, urllib.parse, urllib.request

BBOX = "39.850,-75.295,39.908,-75.185"
PARTS = {
    "aeroway": 'nwr["aeroway"];',
    "buildings": 'nwr["building"];',
    "roads": 'way["highway"~"^(motorway|motorway_link|trunk|trunk_link|primary|primary_link|secondary|secondary_link|tertiary|tertiary_link|residential|unclassified|service)$"];',
    "rail_water_land": 'way["railway"];nwr["natural"~"^(water|wetland|wood|scrub|grassland)$"];way["waterway"];nwr["landuse"];nwr["leisure"];nwr["man_made"];nwr["amenity"="parking"];',
}
SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
           "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
UA = "tiny-phl/1.0 (+https://github.com/raygilbert/tiny-phl)"

elements, seen = [], set()
for name, q in PARTS.items():
    query = f"[out:json][timeout:120][bbox:{BBOX}];({q});out geom;"
    for attempt in range(3):
        ok = False
        for url in SERVERS:
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({"data": query}).encode(),
                                             headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=180) as r:
                    els = json.load(r)["elements"]
                print(f"{name}: {len(els)} elements from {url}")
                for e in els:
                    k = (e["type"], e["id"])
                    if k not in seen:
                        seen.add(k); elements.append(e)
                ok = True
                break
            except Exception as e:
                print(f"{name}: {url} failed: {e}")
        if ok:
            break
        time.sleep(30)
    else:
        sys.exit(f"could not fetch {name}")
json.dump({"bbox": BBOX, "elements": elements}, open("osm-phl.json", "w"))
print(len(elements), "elements in all")
