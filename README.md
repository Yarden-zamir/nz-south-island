# South Island on foot and on the run

The plan for a trail running and tramping trip on the South Island of New Zealand, February to March 2027. The site is in Hebrew. You can install it as an app, and it then works with no signal.

**[nz-south-island.yarden-zamir.com](https://nz-south-island.yarden-zamir.com)**

- **An app layout.** On a phone the map fills the screen, with tabs for the map, the plan, the tracks and the info at the bottom. A tap on a track opens a sheet with its numbers, "navigate to the start", GPX and the forecast. Drag the sheet from anywhere on it: up to open it, down from the top of its content to close it. Back closes it. There is no header, so the map fills the screen. On a wide screen the sheet is a side panel.
- **The map** uses LINZ NZ Topo50. It shows 60 DOC tracks with their elevation profiles, 92 DOC campsites, attractions and hidden gems, and the driving route. A tap near a track opens it. Drag on the elevation profile to see that point on the map.
- **DOC huts**: type, bunks, facilities, open or closed, and what covers a night (free, hut pass or ticket, or booking). A track lists the huts along it in walking order.
- **Van layers** from OpenStreetMap: dump stations, drinking water, toilets, showers, laundries, fuel and supermarkets, plus private camp grounds and DOC's freedom camping rules (where it is restricted or banned). "Where am I" lists the nearest of each.
- **Search** over tracks, huts, campsites, places and regions, and a track list you can filter by region, level and type and sort by length, climb or height.
- **Offline**: the page, the data and the app are saved when you first open it. "📦 Offline" downloads the map packs: the whole island and the driving route, plus each region's tracks down to 1:50,000 detail. Away from the packs, the map enlarges the nearest saved tile.
- **📍 Where am I** uses only the GPS. It shows your place on the map, your progress if you are on a track, and the nearest trailheads, campsites and places.
- **Weather**: a 7-day Open-Meteo forecast at the trailhead and at the track's high point, with warnings for wind, heavy rain and frost. The page keeps the last forecast for use offline.
- **GPX** for each track, or for all tracks with the campsites and places, made in the browser.
- **Links**: `#t=<DOC id>`, `#c=<campsite>`, `#r=<region>` open a track, a campsite or a region.
- A day plan for 4 or 6 weeks, the track table, multi-day treks, huts and the DOC pass, buying or renting a van, and tips.

## Install it on a phone

- **Android, Chrome**: open the site and choose **📲 התקנה**, or **Install app** in the menu.
- **iPhone, Safari**: choose **Share → Add to Home Screen**.

Then open **📦 אופליין** and download the maps over Wi-Fi, about 140 MB. The packs stay on the phone until you delete them.

## How it works

```text
data/*.json + src/template.html
        │  uv run src/build.py
        ▼
site/index.html, sw.js, manifest        build/nz-plan.html (one file, CDN libraries)
        │  sh tools/kitshn-build.sh: the map packs from the GitHub release, checked against tools/maps.sha256
        │  publish the site/ folder to its kitshn card
        ▼
nz-south-island.yarden-zamir.com, a public static site on place-edge
```

- `data/` holds the tracks (DOC ArcGIS lines with NZ DEM 8 m heights), the campsites, the OSRM driving routes, the coastline and `content.json`: the regions, the notes for each track, the attractions, the gems and the plan. A track without an entry in `content.json` `meta` stays off the page.
- `src/template.html` is the page, `src/style.css` its styles (one set of colour, spacing and shadow tokens, light and dark) and `src/app.js` its script. `src/build.py` puts the data and the script in it and writes the service worker and the manifest.
- `tools/tiles.py` builds the map packs from LINZ tiles. A pack holds one area: a 4-byte header length, a JSON list of tiles, then the tile bytes. The page downloads a pack, checks its SHA-256 and stores each tile in the cache that the service worker reads.
- `tools/extra.py` fetches the huts and freedom camping sites from DOC and the van services from OpenStreetMap into `data/extra.json`; the page loads it as `extra.json`.
- `tools/doc-tracks/build_tracks.py` rebuilds `data/tracks.json` from the DOC geometry and OpenTopoData heights.

## Update

```sh
uv run src/build.py          # after a change to data/ or src/
uv run tools/tiles.py        # after a change to the tracks or the regions: new map packs
```

After new map packs, upload `tiles-out/*.pack` to a new release, write its tag in `tools/maps.release`, then commit `tools/maps.sha256` and `site/tiles/index.json` with the rebuilt site.

To publish, run `sh tools/kitshn-build.sh` so `site/tiles/` holds the packs, then replace the bytes of the site's kitshn card with the `site/` folder. `kitshn.recipe.ts` describes the same site for `kitshn deploy`. A GitHub Actions deploy needs a kitshn grant for this repository first.

`uv run tools/check.py` tests the app in Chrome: the service worker, a pack download, an offline reload, the enlarged tiles past the packs, "where am I", the GPX and the forecast. Add `--url https://nz-south-island.yarden-zamir.com/` to test the live site.

## Sources and licences

- Map: [LINZ Basemaps](https://basemaps.linz.govt.nz/), NZ Topo50 and aerial imagery, CC BY 4.0.
- Tracks and campsites: [DOC open data](https://doc-deptconservation.opendata.arcgis.com/), CC BY 4.0.
- Heights: [OpenTopoData](https://www.opentopodata.org/datasets/nzdem/) NZ DEM 8 m. Driving routes: [OSRM](https://project-osrm.org/) on OpenStreetMap data, ODbL. Coastline: Natural Earth.
- Weather: [Open-Meteo](https://open-meteo.com/), CC BY 4.0.
- Leaflet (BSD-2-Clause), and the Assistant and Rubik fonts (SIL OFL), are in `site/vendor/`.
- Icons: [Lucide](https://lucide.dev/) 0.469.0 (ISC), in `src/icons/`. `uv run tools/icons.py` fetches them, and the build puts them into the page as one SVG sprite.

The code is under the MIT licence.
