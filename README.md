# ODIN's EYE

A live map and dashboard for open-source intelligence: more than 670 sources in about 360 layers, from GPS jamming and
sanctioned tankers to earthquakes, outages and bear sightings. It is a website that also installs as an app.

## How it works

1. `collector/` reads every source, most from public GitHub repositories (about two minutes for all of them). A few
   come straight from their publisher: ships from the Danish Maritime Authority, pipelines, cables and wind farms from
   EMODnet, aircraft from adsb.lol.
   A source that fails keeps its last good data.
2. `scripts/build-data.ts` packs the result into small files, one set per layer.
3. `web/` is the site: a MapLibre globe, the layer list, the dashboard and the source register.
4. `.github/workflows/refresh.yml` repeats this every hour and publishes to GitHub Pages.

Three feeds are read by the browser itself, between refreshes: USGS earthquakes (every minute), the
International Space Station (every 15 seconds) and NASA's open natural events (every 30 minutes).

How much an event matters is set by fixed rules per layer in `shared/impact.ts`: high, elevated or routine, with a
sentence on why. "Play" flies through the past hour's events, or a longer window when the hour was quiet.

An item is as fresh as its source. Most repositories update daily or hourly; each item shows its own time.

## Run it

```bash
npm install
mkdir -p data
npm run collect   # GITHUB_TOKEN avoids GitHub's limit for about 35 sources that list folders
npm run data
npm run dev
```

`npm test` checks that every source is in exactly one layer and that every item has a position and details.

## Install as an app

- iPhone: open the site in Safari, Share, Add to Home Screen.
- Android and desktop Chrome or Edge: Install in the address bar or menu.

The app opens offline with the data it last showed.

## Licences

See [NOTICE.md](NOTICE.md). Some sources allow non-commercial use only.
