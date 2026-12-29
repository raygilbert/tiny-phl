# Tiny PHL 2.0

A little working model of Philadelphia International Airport (PHL), with planes, SEPTA Airport Line trains and the current KPHL weather.

**Explore in 3D:** https://raygilbert.github.io/tiny-phl/

**Flat map (2D):** https://raygilbert.github.io/tiny-phl/2d/

[![An aircraft and the baggage train at Terminal B](tiny-phl-social.jpg)](https://raygilbert.github.io/tiny-phl/?view=gate)

## Explore the miniature airport

The 3D view opens at Terminal B. Use the arrows or view menu to visit the other concourses, the tower, the UPS ramp, the Delaware and Center City. **At the gate** finds a parked aircraft on B when one is available. Drag to orbit, scroll or pinch to zoom and press **H** to hide or restore controls. **Orbit** moves the camera automatically. **Lens** adds depth blur where the browser supports it.

**Explore** opens the flight board, source selection and camera controls. Selecting an aircraft or train also opens its details. Choose **Cinematic** to return. **Experiences** offers rides, optional sky presets and graphics settings. **Airport conditions** restores the latest weather for the selected source. Choosing a different sky changes the rendering only.

### Ride in the cockpit

Choose **Experiences → Final Approach** to join an arrival, or select an aircraft and choose **Cockpit**. Drag to look around. **Map** or **M** expands the heading-up airport chart. The magenta line shows the simulated route when available. **Exit** returns to Follow. **Esc** closes the map first.

Choose **Day**, **Sunset**, **Night**, **Rain** or **Snow** from the flight deck. **Auto** restores airport weather. Presets also apply when you leave the cockpit. Narrow displays keep the primary flight display and chart. The wider view adds engine and gear instruments. Engine power is illustrative, and the panel hardware is decorative.

For direct links use `?ride=arrival`, `?ride=phan`, `?ride=lincoln` or `?santa`. Add `&sky=gold` for sunset. Final Approach depends on an arriving aircraft being available.

[![Flight deck on final approach to runway 27R](images/final-approach.jpg)](https://raygilbert.github.io/tiny-phl/?ride=arrival)

These previews use the airport model and flight instruments rendered in software. Light, weather and traffic vary in the browser.

## How it works

I built Tiny PHL to see how much of my local airport I could bring to life in a browser. Open **Experiences** in the 3D view to ride along on final approach, watch Airport TV or visit the stadium district.

[Ray Gilbert](https://www.linkedin.com/in/raymondgilbert/)

The browser takes a map of PHL and builds the scene with Three.js. The 2D and 3D views share one traffic model. In simulated mode, aircraft follow routes between gates and runways. In recorded mode, the model interpolates between recorded positions so aircraft move smoothly even when updates are seconds apart.

### The 3D model and the flat map

The main page is a three.js model built from `src/3d.src.html` with the same map, traffic, train, weather and live-feed code as the flat map. It runs in the browser with no server: real-time sun and sky, KPHL weather (cloud, rain, snow, fog), procedural aircraft per type with airline colors, SEPTA Silverliner IV and V trains in SEPTA paint on the viaduct, I-95 traffic, Overview, Follow, Cockpit, Tower and Spotter cameras, UPS cargo jets working their ramp south of runway 9R/27L at night, and holiday lights from the day after Thanksgiving through January 6. Add `?t=21:30` to its address to see another time of day, and `?holiday=1` or `?holiday=0` to switch the holiday lights on or off. TV mode (the TV button, or `?tv` in the address) hides the panels, goes full screen and lets the camera direct itself: landings from beside the runway, cockpit rides, the tower, ships, trains and a slow sweep of the airport, with the UPS ramp and the holiday tree after dark. A caption names what is on screen, the time and weather sit in a corner, and any tap or key leaves it. Phones open the 3D model too. The original flat map, built from `src/tiny-phl.src.html`, is at `2d/`. The old `3d/` address forwards to the main page.

## Scene captures

Choose **Explore → Overview** for the whole airport. For repeatable 3D captures, add `?cam=hero`, `?cam=wide`, `?cam=ground`, `?cam=away` or `?cam=motion` to the main page. Add `&hud=0` to hide the interface, and `&t=14:00` or `&t=18:30` to check daylight and night. These cameras are also useful for comparing scene changes in a browser. For the sports venues, use `?cam=linc`, `?cam=ballpark`, `?cam=arena` or `?cam=subaru`, with `&game=eagles`, `&game=phillies`, `&game=sixers` or `&game=union` to preview a game day. The 2D map remains available as a lightweight fallback.

For a miniature view use `?view=gate&orbit=1`, `?view=city&sky=gold` or `?view=cargo&sky=rain`. Add `&lens=1` for depth blur. Use `?explore` for the full controls. The diagnostic overlay at `?stats=1` reports time from navigation to the first draw call, rolling frame rate and p95 frame interval in milliseconds. Graphics quality defaults to automatic and accepts `?quality=0`, `1` or `2` for light, balanced or high.

## Santa’s Sleigh

Choose **Experiences → Santa’s Sleigh** or [ride along after dark](https://raygilbert.github.io/tiny-phl/?santa&holiday=1&t=19:00). Santa waves as nine reindeer pull the sleigh around the airport. Drag to change the angle or zoom in to see the presents.

Select **SANTA 1** in the Moving list to follow again. Open **Show details** while Santa is selected and choose **End flight** to send him home. This 3D holiday flight works year-round and stays separate from simulated and recorded air traffic.

## Easter eggs

Press the little green face button (next to the camera buttons in 3D, under the zoom buttons on the flat map) and a big green furry fan in a red jersey sprints across a random runway from a random spot, then celebrates on the far side. His callsign is PHAN: tap him, see him in the Moving list and Follow him like a plane. In 3D he has real shaggy fur that sways as he runs, glossy eyes that blink, and a knit jersey. He's an original drawing made for Tiny PHL, a playful nod to Philly's ballpark mascot tradition, not an official mascot or any team's artwork. The detailed 3D models are built only when you press a button, so the page stays fast otherwise.

The eagle-head button next to it sends a bald eagle up from a perch beside one runway. He takes off with hard wingbeats, flies a wandering loop over the field in bouts of flapping and gliding, banks into his turns, sometimes circles on a thermal, then glides down a long final and flares to land beside another runway. His callsign is LINCOLN: tap him, find him in the Moving list or Follow him like a plane. In 3D every covert and flight feather is its own piece, and his primaries bend up and spread like fingers on each downstroke. He's a nod to Lincoln, the bald eagle who flies at Philly's football games, drawn from scratch for Tiny PHL with no team logos or official artwork.

## Run locally

Open index.html directly to explore a local copy. The renderer and a traffic recording are built into the page. Current weather, airport advisories and scores depend on network access. Hosted replay fetches the latest recording from the site.

For development use Python 3. The 3D source loads the modules in `src/miniature` during the build. Run `./dev check` for route and stadium tests or `./dev check-views` for offline scene tests. The latter uses Node 24 and `@napi-rs/canvas` and skips GPU drawing. With the same dependencies, `./dev check-tv` exercises 15 minutes of camera cuts and reports potential ground conflicts at one-second intervals.

```
git clone https://github.com/raygilbert/tiny-phl.git
cd tiny-phl
python3 src/serve.py
```

Then open http://localhost:8000/?replay (or http://localhost:8000/2d/?replay for the flat map). The pages are built from the files in `src/`: edit `src/3d.src.html` for the 3D page and `src/tiny-phl.src.html` for the flat map and the shared map, traffic and weather code, save, and reload the page. `serve.py` rebuilds the pages whenever something in `src/` has changed, so you never run the build by hand. Run `git pull` to pick up a new recording from the Record PHL traffic workflow.

For development, the hidden `?live` option still requests live aircraft from the Worker. Only opening this URL exposes the Live choice. If the first request fails the simulation continues. After a successful connection, an interruption pauses the aircraft at their last positions until reports resume. The Worker answers pages on localhost and 127.0.0.1 as well as the published site.

## Where the planes come from

Both views open on **Simulated**. In 3D, choose **Explore** to switch between **Simulated** and **Recorded**. Live aircraft tracking is paused because coverage from the free feeds is intermittent.

- **Simulated** (no query, the default): made-up flights that follow typical PHL airlines and runway use. Weather and ATIS are still live.
- **Recorded** (`?replay`): a recorded stretch of real PHL traffic and the weather observed at the time. It loops, and the "Update every" setting still applies, so planes glide between updates just as they do live.

- https://raygilbert.github.io/tiny-phl/?replay
- https://raygilbert.github.io/tiny-phl/2d/?replay

If the recording cannot load, flights stay simulated. The app retries automatically and switches the aircraft, weather and runway information together when the recording is available.

The recording is `replay/phl-traffic.json`. The **Record PHL traffic** workflow (Actions tab, then **Run workflow**) records a fresh one, 25 minutes by default, with `tools/record-traffic.mjs`, and commits it.

## Credit

The idea comes from [Tiny SFO](https://tinysfo.com/) by Eliot Hertenstein. Tiny PHL is an independent version for Philadelphia, with its own code and drawings. None of Tiny SFO's code, art or branding is used here.

## What is live and what is estimated

- **Planes:** simulated by default or replayed from a recording. The source indicator shows what is on screen. The following feed details apply to the experimental `?live` option.
  - Most free ADS-B APIs, adsb.fi included, do not allow calls from a web page (they send no CORS headers), so a page on GitHub Pages cannot read them directly. The page tries adsb.fi, then [The OpenSky Network](https://opensky-network.org/) (anonymous, refreshed every 30 seconds, about 400 requests per day per visitor).
  - To test your own relay, deploy the small Cloudflare Worker in `worker/flights.js` and set `PROXY` near the top of the live ADS-B section in `src/tiny-phl.src.html` to its address. The Worker only fetches the one PHL query from adsb.fi and only answers this site, so it is not an open proxy. Cloudflare's free plan allows 100,000 requests a day, enough for about six people watching all day at one request every 5 seconds.
  - Steadier planes (optional): in Cloudflare, create a Workers KV namespace, bind it to the Worker with the variable name `PLANES`, and add a cron trigger of `*/2 * * * *`. Every 2 minutes the Worker then stores the last good set of planes, and hands it back (up to 10 minutes old, labelled with its age) when every feed turns a request away. Only the cron writes, about 720 times a day, inside KV's free limit of 1,000 writes a day. `?check` on the Worker's address shows how old the stored set is, and whether atis.info answers.
- **Runways in use:** PHL's digital ATIS from [atis.info](https://atis.info/), refreshed every 5 minutes. The flow chip, the ATIS card, the runway tags on the map and the yellow crosses on closed runways all come from it, closed runways go dark at night, and simulated traffic lands and departs on the runways it names. The page asks the Worker (`?atis`, shared by every visitor and kept for a minute) and then atis.info directly. Recordings keep the ATIS from when they were made. Without an ATIS the runways are guessed from the wind.
- **Trains:** SEPTA Airport Line positions estimated from SEPTA's published GTFS timetable. They are not live train positions, and which train is a Silverliner IV or V, and how many cars it has, is a stand-in picked from the train number.
- **Weather:** the latest KPHL METAR from the National Weather Service API ([weather.gov](https://www.weather.gov/)), refreshed every 10 minutes, with aviationweather.gov and then a saved report as fallbacks.
- **Map:** terminals, taxiways, stands, jet bridges, buildings, roads, rail, water and woods from OpenStreetMap; runway ends from OurAirports. Building heights come from OpenStreetMap where mapped and are estimated from the building type otherwise. Cars on the roads are simulated.

## Data sources and licenses

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License (ODbL). The terminal and apron shapes in `src/data.json`, map detail in `src/detail.json`, and stadium surroundings in `src/stadium-roads.json` and `src/stadium-buildings.json` are derived from it and remain under the ODbL. Stadium buildings use simplified footprints and estimated heights.
- Runway ends from [OurAirports](https://ourairports.com/data/) (public domain, FAA-derived).
- Train timetable from [SEPTA's GTFS feed](https://github.com/septadev/GTFS).
- Runways in use, closures and the ATIS weather from PHL's digital ATIS via [atis.info](https://atis.info/). Not for real-world flight planning or navigation.
- Weather from the National Weather Service API and aviationweather.gov (NOAA, US government work).
- Aircraft positions from adsb.lol, airplanes.live, adsb.fi and The OpenSky Network, whichever answers the relay in `worker/`, subject to their terms.

## Building

Each page is a single static file. `src/3d.src.html` holds the 3D model, `src/tiny-phl.src.html` the flat map and the shared code, `src/data.json` the baked map, timetable and fallback weather, and `src/detail.json` the 3D map detail. To refresh the detail, run the "Fetch OSM data" action (it saves `tools/cache/osm-phl.json.gz`), then `python3 tools/build-detail.py`. `src/detail.json` keeps plain coordinates; `build.py` writes them into the page as differences from the point before, which makes the download smaller, and the page adds them back up when it loads. To rebuild `index.html` (3D), `2d/index.html` and the `3d/` forwarding page:

```
python3 src/build.py
```

`./dev` wraps these: `./dev build`, `./dev serve`, and `./dev check`, which rebuilds the pages and then flies PHAN and LINCOLN to their stadiums 60 times each in Node (no browser needed) and fails if either passes through a light tower, a video board, a canopy or the stands. `./dev help` lists them.
