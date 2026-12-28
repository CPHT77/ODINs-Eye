/**
 * Turns the collector's output (data/*.geojson + manifest.json) into the files the site reads, in web/public/data:
 *   layers.json     every layer with its sources, licences and status
 *   m/<id>.<v>.json where a layer's items are (compact, see shared/mapdata.ts) plus `t`, their times in minutes
 *   d/<id>-<n>.<v>.json what they are: title, value, link, extra fields, in chunks of DETAIL_CHUNK items
 *   recent.<v>.json the newest items of every layer, for the "Latest" feed
 *   events.<v>.json what had a high impact when it happened, past 30 days, for Play; `s` numbers the story it tells
 *   stories.<v>.json the same events, one entry per story: what happened, why it matters, how sure (shared/brief.ts)
 *   <v> is a hash of the content: items are found by number, so files of two refreshes must never mix.
 *   base.json       coastlines and borders, so the map works offline
 *   places.json     countries and cities, for labels and for search without asking another server
 */
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { feature, mesh } from "topojson-client";
import { GROUPS } from "../collector/lib/groups.ts";
import type { Manifest } from "../collector/lib/manifest.ts";
import { mergeFeatures, planLayers } from "../shared/catalogue.ts";
import { FOCUS, inFocus } from "../shared/focus.ts";
import { impact, impactThen, RULES } from "../shared/impact.ts";
import { makeStory, type Report } from "../shared/brief.ts";
import { AHEAD, calendar, DECISIONS } from "../shared/decisions.ts";
import { pickTenders } from "../shared/tenders.ts";
import { stories, type Told } from "../shared/stories.ts";
import { tidy } from "../shared/words.ts";
import { countryFinder, townFinder } from "./countries.ts";
import { Gazetteer } from "../collector/lib/gazetteer.ts";
import { DETAIL_CHUNK, encodeLayer, type Feature, spotOf } from "../shared/mapdata.ts";

const ROOT = join(import.meta.dirname, "..");
const DATA = process.env.DATA_DIR ?? join(ROOT, "data");
const OUT = process.env.OUT_DIR ?? join(ROOT, "web", "public", "data");
const RECENT_PER_LAYER = 15;
const RECENT_DAYS = 14;
const EVENT_DAYS = 30;

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const write = (name: string, body: unknown) => writeFileSync(join(OUT, name), JSON.stringify(body));
const hash = (body: unknown) => createHash("sha256").update(JSON.stringify(body)).digest("hex").slice(0, 10);

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "m"), { recursive: true });
mkdirSync(join(OUT, "d"), { recursive: true });

const manifest: Manifest = read(join(DATA, "manifest.json"));
manifest.sources = manifest.sources.filter((s) => inFocus(GROUPS)(s.id));
const layers = planLayers(manifest, GROUPS);
const now = Date.now();
const recent: unknown[] = [];
const events: { l: string; i: number; t: number; p: number; at: [number, number]; s?: number; c?: string }[] = [];
const told: Told[] = [];
let total = 0;
const GAZ = join(ROOT, "collector/gazetteer/data");
type City = [string, string, string, string, number, number, number];
const cities: City[] = read(join(GAZ, "cities.json"));
const near = townFinder(cities);
const topo = read(join(ROOT, "node_modules/world-atlas/countries-50m.json"));
const gaz = new Gazetteer();
const countryAt = countryFinder((feature(topo, topo.objects.countries) as any).features, (n) => gaz.country(n)?.iso2);
/** A point of the item, before it is packed. */
const corner = (f: Feature): [number, number] | undefined => {
  let c: any = f.geometry?.coordinates;
  while (Array.isArray(c?.[0])) c = c[0];
  return typeof c?.[0] === "number" ? [c[0], c[1]] : undefined;
};

for (const layer of layers) {
  const lists = layer.sources.map((s): Feature[] => {
    const f = join(DATA, `${s.id}.geojson`);
    return existsSync(f) ? read(f).features : [];
  });
  const all = mergeFeatures(lists, GROUPS.find((g) => g.id === layer.id)?.dedupe);
  all.features = all.features.map((f) => ({ ...f, properties: tidy(layer.id, f.properties ?? {}, corner(f), near) }));
  const { least = 0, theme = layer.theme } = FOCUS[layer.id];
  layer.theme = theme;
  // Items below the least impact are left out; the others move up, and `fresh` points at them by number.
  const rated = all.features.map((f) => impact(layer.id, f.properties ?? {}, now).level);
  // What mattered enough when it happened stays for as long as the longest time window of the map.
  const lately = (f: Feature) => now - Date.parse(f.properties?.time ?? "") <= EVENT_DAYS * 86_400_000;
  const kept = rated.flatMap((level, i) => (level >= least || (lately(all.features[i]) && impactThen(layer.id, all.features[i].properties ?? {}).level >= least) ? [i] : []));
  const isFresh = new Set(all.fresh);
  const features = kept.map((i) => all.features[i]);
  const size = kept.map((i) => all.size[i]);
  const levels = kept.map((i) => rated[i]);
  const fresh = kept.flatMap((i, k) => (isFresh.has(i) ? [k] : []));
  const { ranges } = all;
  layer.count = features.length;
  layer.fresh = fresh.length;
  total += features.length;
  if (!features.length) continue;

  const times = features.map((f) => {
    const ms = Date.parse(f.properties?.time ?? "");
    return Number.isNaN(ms) ? 0 : Math.round(ms / 60_000);
  });
  const map = encodeLayer(features, size, ranges, fresh);
  const details = features.map((f) => {
    const { firstSeen: _f, key: _k, ...rest } = f.properties ?? {};
    return rest;
  });
  const file = { ...map, ...(times.some(Boolean) && { t: times }), ...(levels.some(Boolean) && { p: levels }) };
  // What Play can go through.
  if (!RULES[layer.id]?.tally) {
    const high = times
      .flatMap((t, i) => {
        const at = spotOf(map, i);
        return at ? [{ l: layer.id, i, t, p: impactThen(layer.id, features[i].properties ?? {}).level, at, c: countryAt(...at) }] : [];
      })
      .filter((e) => e.p === 3 && e.t > now / 60_000 - EVENT_DAYS * 1440 && e.t <= now / 60_000)
      .sort((a, b) => b.t - a.t)
      .slice(0, 400);
    events.push(...high);
    told.push(...high.map((e) => ({ l: e.l, t: e.t, at: e.at, p: features[e.i].properties ?? {} })));
  }
  layer.v = hash([file, details]);
  write(`m/${layer.id}.${layer.v}.json`, file);
  for (let n = 0; n * DETAIL_CHUNK < details.length; n++)
    write(`d/${layer.id}-${n}.${layer.v}.json`, details.slice(n * DETAIL_CHUNK, (n + 1) * DETAIL_CHUNK));

  const floor = (now - RECENT_DAYS * 86_400_000) / 60_000;
  const newest = times
    .map((t, i) => [t, i] as const)
    .filter(([t]) => t > floor && t <= now / 60_000)
    .sort((a, b) => b[0] - a[0])
    .slice(0, RECENT_PER_LAYER);
  for (const [t, i] of newest) {
    const p = features[i].properties ?? {};
    const at = spotOf(map, i);
    if (at) recent.push({ l: layer.id, i, t, title: p.title, label: p.label, at, c: countryAt(...at) });
  }
}
recent.sort((a: any, b: any) => b.t - a.t);

// Base map: Natural Earth 1:50m (public domain) through world-atlas.
const round = (v: any): any => (typeof v[0] === "number" ? v.map((n: number) => Math.round(n * 100) / 100) : v.map(round));
const slim = (g: any) => ({ type: g.type, coordinates: round(g.coordinates) });
const land = feature(topo, topo.objects.land) as any;
write("base.json", {
  land: { type: "FeatureCollection", features: (land.features ?? [land]).map((f: any) => ({ type: "Feature", properties: {}, geometry: slim(f.geometry) })) },
  borders: { type: "Feature", properties: {}, geometry: slim(mesh(topo, topo.objects.countries, (a: any, b: any) => a !== b)) },
});

const people = new Map<string, number>();
for (const c of cities) people.set(c[2], (people.get(c[2]) ?? 0) + c[6]);
write("places.json", {
  // People in cities, in thousands: decides how early a country's name shows.
  countries: read(join(GAZ, "countries.json")).map((c: any) => [c.name, c.lon, c.lat, Math.round((people.get(c.iso2) ?? 0) / 1000)]),
  cities: cities
    .filter((c) => c[6] >= 75_000)
    .sort((a, b) => b[6] - a[6])
    .map(([name, ascii, cc, , lat, lon, pop]) => [name, lon, lat, Math.round(pop / 1000), cc, ...(ascii !== name ? [ascii] : [])]),
});
// For the search only, and only read when somebody searches: smaller towns, all of them around the Baltic, in Ukraine and next to it.
const CLOSE = new Set("AX BE BY CZ DE DK EE FI GB HU IS LT LV MD NL NO PL RO SE SK UA".split(" "));
const ISLANDS: [string, number, number, string, string][] = [
  ["Bornholm", 14.92, 55.13, "DK", "Danish island in the Baltic Sea"], ["Gotland", 18.5, 57.5, "SE", "Swedish island in the Baltic Sea"],
  ["Öland", 16.65, 56.73, "SE", "Swedish island in the Baltic Sea"], ["Saaremaa", 22.5, 58.42, "EE", "Estonian island"],
  ["Hiiumaa", 22.6, 58.9, "EE", "Estonian island"], ["Åland Islands", 20, 60.2, "AX", "Islands between Sweden and Finland"],
  ["Rügen", 13.4, 54.42, "DE", "German island in the Baltic Sea"], ["Fehmarn", 11.17, 54.45, "DE", "German island in the Baltic Sea"],
  ["Læsø", 11, 57.27, "DK", "Danish island in the Kattegat"], ["Anholt", 11.55, 56.7, "DK", "Danish island in the Kattegat"],
  ["Heligoland", 7.89, 54.18, "DE", "German island in the North Sea"], ["Svalbard", 16, 78.5, "NO", "Norwegian islands in the Arctic"],
  ["Snake Island", 30.2, 45.25, "UA", "Ukrainian island in the Black Sea"], ["Kaliningrad region", 21.2, 54.7, "RU", "Russian exclave on the Baltic Sea"],
  ["Suwałki Gap", 23.2, 54.2, "PL", "Border of Poland and Lithuania"], ["Great Belt", 10.95, 55.35, "DK", "Danish strait"],
  ["Øresund", 12.75, 55.85, "DK", "Strait between Denmark and Sweden"],
];
write("towns.json", [
  ...ISLANDS,
  ...cities.filter((c) => c[6] < 75_000 && (CLOSE.has(c[2]) || (c[2] === "RU" && c[5] < 60) || c[6] >= 30_000)).sort((a, b) => b[6] - a[6])
    .map(([name, , cc, , lat, lon]) => [name, Math.round(lon * 100) / 100, Math.round(lat * 100) / 100, cc]),
]);
console.log(`${layers.length} layers from ${manifest.sources.length} sources, ${total} items, ${recent.length} recent`);

stories(told).forEach((s, k) => (events[k].s = s));
// One entry per story, for the brief, the cards and links to a story.
const perStory = new Map<number, Report[]>();
events.forEach((e, k) => {
  const p = told[k].p;
  const key = createHash("sha256").update(`${e.l}|${String(p.time).slice(0, 10)}|${String(p.title).toLowerCase()}`).digest("hex").slice(0, 8);
  perStory.set(e.s!, [...(perStory.get(e.s!) ?? []), { l: e.l, i: e.i, t: e.t, at: e.at, c: e.c, key, p }]);
});
const all = [...perStory.values()].map((rs) => {
  const story = makeStory(rs);
  // Some data has no link of its own, such as outage schedules: then its publisher is the source.
  const lead = rs.find((r) => r.l === story.refs[0].l && r.i === story.refs[0].i)!;
  const from = layers.find((l) => l.id === lead.l)!.sources[lead.p._s ?? 0];
  if (!story.sources.length && from) story.sources.push({ n: from.name, u: `https://github.com/${from.repo}` });
  return story;
}).sort((a, b) => b.t - a.t);
// From `npm run tenders`; without it the page shows none.
const ted = existsSync(join(DATA, "tenders.json")) ? read(join(DATA, "tenders.json")) : undefined;
const tenders = ted ? { readAt: ted.readAt, list: pickTenders(ted.notices, new Date(now).toISOString().slice(0, 10)) } : undefined;
const v = hash([recent, all, events, DECISIONS, AHEAD, tenders?.list]);
write(`decisions.${v}.json`, { decisions: DECISIONS, ahead: AHEAD, tenders });
// Its name stays the same, because calendars on phones come back to it.
writeFileSync(join(OUT, "dates.ics"), calendar(AHEAD, manifest.generatedAt));
write(`events.${v}.json`, events);
write(`recent.${v}.json`, recent);
write(`stories.${v}.json`, all);
write("layers.json", { generatedAt: manifest.generatedAt, v, layers });
