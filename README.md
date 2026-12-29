# ODIN's EYE

A live map and dashboard for high-impact events: war, drone incidents, GPS jamming, sanctioned tankers, major cyber
attacks and the infrastructure at risk. It is a website that also installs as an app.

## Today

The site opens on the map. The Today tab, next to the map on wide screens, has up to five stories from the past seven days, ranked by consequence and with events around the Baltic,
in Poland, Germany and Ukraine first. Each says what happened, why it matters, how sure it is and what is new since the
reader's last visit (kept on the device only). `shared/brief.ts` picks and ranks. `shared/notes.ts` holds the texts that
were written after reading the reports. Every other story gets an automatic text and says so.

**Decisions** has its own tab and shows what governments, the EU and NATO decide on defence: `shared/decisions.ts`, picked and
written by hand from public reports. Each says how far it has come, from a proposal to something in use, and never further
than its sources do. An entry drops off after 45 days, unless `keep` says that the programme is still under way. `AHEAD` in
the same file lists public dates to come, which are also published as a calendar, `data/dates.ics`.

**Open tenders**, below the decisions, come from TED, the EU's tender site, which allows reuse. `scripts/read-tenders.ts`
asks for them and `shared/tenders.ts` sorts them by rules: counter-drone, electronic warfare, radar, military drones and
command systems, for all of Europe. English titles for the most common ones are written by hand there.

## What is on the map

`shared/focus.ts` lists the layers the site shows and the least impact an item needs. The collector can read almost 600
more sources, such as fuel prices, river levels, earthquakes and local power cuts far away. They are off, but their code is still in
`collector/sources`. To make one part of the site, add its id to that list.

Readers can add the others for themselves under **Add data feeds**. `npm run collect -- --extra` reads them every six
hours, `scripts/build-feeds.ts` packs those that still deliver, and the choice is kept on the reader's device. They are
shown as they are: no impact rating, no place in Today, Play or the statistics (`shared/feeds.ts`).

Ships, cables, pipelines, wind farms and power plants are there every day, so they are drawn faint, as a backdrop. Next to
an event that bears on them they are drawn in full. The map starts with high-impact events only.

## How it works

1. `collector/` reads every source in that list, most from public GitHub repositories. A few come straight from their
   publisher: ships from the Danish Maritime Authority, and pipelines, cables and wind farms from EMODnet.
   A source that fails keeps its last good data.
2. `scripts/build-data.ts` packs the result into small files, one set per layer.
3. `web/` is the site: a MapLibre globe, the layer list, the dashboard and the source register.
4. `.github/workflows/refresh.yml` repeats this every hour and publishes to GitHub Pages.

How much an event matters is set by fixed rules per layer in `shared/impact.ts`: high, elevated or routine, with a
sentence on why. High means that somebody who works in defence would stop to read it. "Play" flies through the
high-impact events of the selected view and time frame, once each: `shared/stories.ts` finds reports of the same story. Without a time frame it takes the past hour, or
a longer window when that was quiet. Each event has a short animation (`web/src/anim.ts`). A path is drawn only where
reports give one: `shared/routes.ts` holds them, with their source, and they are always marked as approximate.

An item is as fresh as its source. Most repositories update daily or hourly; each item shows its own time.

## Countries

The Countries page counts events per 30 days, 6 months and 12 months, by country and type. `scripts/build-history.ts`
writes its records.

- **Airspace incursions** are in `collector/history/airspace-violations.csv`, compiled by hand from Wikipedia. Add new
  ones there, and set `checked` in `scripts/build-history.ts` to the day of the check. `status` is `entry` (counted),
  `unconfirmed` (listed, not counted) or `sighting` (kept in the file, not shown). Until then, newer reports from
  DroneLedger show as "Reported, not counted".
- **Drone sightings, ship attacks and cyber attacks** are read from their sources on every refresh. Each set has an `even`
  date: before it the source covered fewer events, so the page makes no comparison.
- **All high-impact events** is the site's own record. `reports` in `log.json` holds every report, `events` counts them once per event. Most sources forget events after days or weeks, so every refresh
  adds to `log.json`. It lives in the workflow's cache, with the published copy as backup.

**By place** has one page per country or region in `shared/places.ts`. Each starts with a sentence that answers the question, and keeps confirmed incursions apart from drones that were
only seen (`shared/country.ts`). `jamming.json` keeps daily GPS jamming per country, because its source only has the latest
day. `targets.json` lists the influence operations that public reports name each country as a target of. `scripts/pattern.ts` tests by hand whether incursions into Poland and Romania come with heavy attacks next door.

## Run it

```bash
npm install
mkdir -p data
npm run collect   # GITHUB_TOKEN avoids GitHub's limit for about 35 sources that list folders
npm run data
npm run collect -- --extra && npm run feeds   # optional: the feeds a reader can add
npm run dev
```

`npm test` checks that every source in focus is in exactly one layer and that every item has a position and details.

## Install as an app

- iPhone: open the site in Safari, Share, Add to Home Screen.
- Android and desktop Chrome or Edge: Install in the address bar or menu.

The app opens offline with the data it last showed.

## Licences

See [NOTICE.md](NOTICE.md). Some sources allow non-commercial use only.
