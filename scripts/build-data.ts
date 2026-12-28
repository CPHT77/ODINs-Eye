/**
 * Turns the collector's output (data/*.geojson + manifest.json) into the files the site reads, in web/public/data:
 *   layers.json     every layer with its sources, licences and status
 *   m/<id>.<v>.json where a layer's items are (compact, see shared/mapdata.ts) plus `t`, their times in minutes
 *   d/<id>-<n>.<v>.json what they are: title, value, link, extra fields, in chunks of DETAIL_CHUNK items
 *   recent.<v>.json the newest items of every layer, for the "Latest" feed
 *   events.<v>.json what had a high impact when it happened, past 30 days, for Play; `s` numbers the story it tells
 *   baltic.<v>.json the short summary on top of the dashboard in the Baltic picture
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
/** West, south, east, north of the Baltic picture. */
const BALTIC = [3, 53.5, 31, 72];
interface Seen { l: string; i: number; at: [number, number]; t: number; p: Record<string, any> }
const baltic = new Map<string, Seen[]>();
const SUMMED = ["gps-jamming", "drone-incidents", "shadow-fleet", "navigation-warnings", "navarea-military-warnings"];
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

  if (SUMMED.includes(layer.id))
    baltic.set(
      layer.id,
      features.flatMap((f, i): Seen[] => {
        const at = spotOf(map, i);
        const inside = at && at[0] >= BALTIC[0] && at[0] <= BALTIC[2] && at[1] >= BALTIC[1] && at[1] <= BALTIC[3];
        return inside ? [{ l: layer.id, i, at, t: times[i], p: { ...f.properties, src: layer.sources[f.properties?._s ?? 0].id } }] : [];
      }),
    );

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
console.log(`${layers.length} layers from ${manifest.sources.length} sources, ${total} items, ${recent.length} recent`);

// The Baltic summary.
const line = (s: Seen, title: string, note?: string) => ({ l: s.l, i: s.i, title, note, t: s.t || undefined });
const cells = (baltic.get("gps-jamming") ?? []).sort((a, b) => (b.p.value ?? 0) - (a.p.value ?? 0));
const worst: ReturnType<typeof line>[] = [];
const named = new Set<string>();
for (const c of cells) {
  const place = near(c.at);
  if (named.has(place)) continue;
  named.add(place);
  worst.push(line(c, `Near ${place}`, `${Math.round(c.p.value)}% of aircraft affected`));
  if (worst.length === 3) break;
}
const drones = (baltic.get("drone-incidents") ?? []).sort((a, b) => b.t - a.t);
// Radar detections of ships without AIS are in the same layer, but nothing says those are sanctioned.
const tankers = (baltic.get("shadow-fleet") ?? []).filter((s) => s.p.src !== "dark-vessel-detections").sort((a, b) => b.t - a.t);
const ships = [...new Map(tankers.reverse().map((s) => [s.p.title, s])).values()].reverse();
const military = baltic.get("navarea-military-warnings") ?? [];
const warnings = [...military, ...(baltic.get("navigation-warnings") ?? []).sort((a, b) => b.t - a.t)];
const brief = [
  { name: "GPS jamming", of: "gps-jamming", total: cells.filter((c) => c.p.extra?.level === "high").length, unit: "map squares with heavy jamming", items: worst },
  { name: "Drone incidents", of: "drone-incidents", total: drones.length, unit: "places with reports in 90 days", items: drones.slice(0, 3).map((s) => line(s, s.p.title, s.p.extra?.place)) },
  { name: "Sanctioned tankers", of: "shadow-fleet", total: ships.length, unit: "heard or seen in the past 7 days", items: ships.slice(0, 3).map((s) => line(s, s.p.title, [s.p.label, s.p.extra?.sanctioned_by && `listed by ${s.p.extra.sanctioned_by}`].filter(Boolean).join(", "))) },
  { name: "Sea warnings in force", of: "navigation-warnings", total: warnings.length, unit: military.length ? `of which ${military.length} military` : "none military", items: warnings.slice(0, 3).map((s) => line(s, s.p.title)) },
];
stories(told).forEach((s, k) => (events[k].s = s));
const v = hash([recent, brief, events]);
write(`events.${v}.json`, events);
write(`recent.${v}.json`, recent);
write(`baltic.${v}.json`, brief);
write("layers.json", { generatedAt: manifest.generatedAt, v, layers });
