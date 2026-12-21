"""Download the OpenStreetMap outlines of Philadelphia's big sports venues, which sit outside the main
detail box: the South Philadelphia sports complex (Lincoln Financial Field, Citizens Bank Park and the arena)
and Subaru Park in Chester, plus the Delaware's banks between Chester and the airport. Runs in GitHub Actions (.github/workflows/fetch-osm.yml, what=stadiums) and
writes osm-stadiums.json."""
import json, sys, time, urllib.parse, urllib.request

BOXES = {"south-philly": "39.895,-75.178,39.910,-75.160", "chester": "39.826,-75.386,39.838,-75.372",
         # the Delaware's banks from Chester up to the airport, so the far river follows the real shore there
         "river": "39.810,-75.420,39.875,-75.270"}
Q = ('nwr["leisure"~"^(stadium|sports_centre|pitch|track)$"];nwr["building"];nwr["building:part"];'
     'nwr["man_made"~"^(mast|tower)$"];nwr["highway"="street_lamp"];way["amenity"="parking"];')
SERVERS = ["https://overpass-api.de/api/interpreter", "https://overpass.private.coffee/api/interpreter",
           "https://maps.mail.ru/osm/tools/overpass/api/interpreter", "https://overpass.kumi.systems/api/interpreter"]
RIVER_Q = 'relation["natural"="water"]["water"="river"];way["natural"="water"]["water"="river"];way["waterway"="riverbank"];way["natural"="coastline"];'
UA = "tiny-phl/1.0 (+https://github.com/raygilbert/tiny-phl)"

out = {}
for name, bbox in BOXES.items():
    q = RIVER_Q if name == "river" else Q
    query = f"[out:json][timeout:90][bbox:{bbox}];({q});out geom;"
    for attempt in range(3):
        ok = False
        for url in SERVERS:
            try:
                req = urllib.request.Request(url, data=urllib.parse.urlencode({"data": query}).encode(),
                                             headers={"User-Agent": UA})
                with urllib.request.urlopen(req, timeout=120) as r:
                    els = json.load(r)["elements"]
                print(f"{name}: {len(els)} elements from {url}")
                out[name] = {"bbox": bbox, "elements": els}
                ok = True
                break
            except Exception as e:
                print(f"{name}: {url} failed: {e}")
        if ok:
            break
        time.sleep(20)
    else:
        sys.exit(f"could not fetch {name}")
json.dump(out, open("osm-stadiums.json", "w"))
