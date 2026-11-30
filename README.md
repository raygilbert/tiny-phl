# Tiny PHL

A little working model of Philadelphia International Airport (PHL), with planes, SEPTA Airport Line trains and the current KPHL weather.

**Live page:** https://raygilbert.github.io/tiny-phl/

## Credit

The idea comes from [Tiny SFO](https://tinysfo.com/) by Eliot Hertenstein. Tiny PHL is an independent version for Philadelphia, with its own code and drawings. None of Tiny SFO's code, art or branding is used here.

## What is live and what is estimated

- **Planes:** live ADS-B positions from the [adsb.fi](https://adsb.fi/) open data API, refreshed every 5 seconds. If the feed cannot be reached, the page falls back to simulated traffic that follows PHL's usual airlines and west-flow runway use (land 27R, depart 27L), and the header says "Simulated planes".
- **Trains:** SEPTA Airport Line positions estimated from SEPTA's published GTFS timetable. They are not live train positions.
- **Weather:** the latest KPHL METAR from [aviationweather.gov](https://aviationweather.gov/) (NOAA), refreshed every 10 minutes, with a saved report as a fallback.
- **Map:** terminals and aprons from OpenStreetMap; runway ends from OurAirports.

## Data sources and licenses

- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), available under the Open Database License (ODbL). The terminal and apron shapes in `src/data.json` are derived from it and remain under the ODbL.
- Runway ends from [OurAirports](https://ourairports.com/data/) (public domain, FAA-derived).
- Train timetable from [SEPTA's GTFS feed](https://github.com/septadev/GTFS).
- Weather from aviationweather.gov (NOAA, US government work).
- Aircraft positions from the adsb.fi open data API, subject to its terms.

## Building

The page is a single static file. `src/tiny-phl.src.html` holds the page, and `src/data.json` holds the baked map, timetable and fallback weather. To rebuild `index.html`:

```
python3 src/build.py
```
