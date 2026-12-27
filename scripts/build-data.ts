/**
 * Turns the collector's output (data/*.geojson + manifest.json) into the files the site reads, in web/public/data:
 *   layers.json     every layer with its sources, licences and status
 *   m/<id>.json     where a layer's items are (compact, see shared/mapdata.ts) plus `t`, their times in minutes
 *   d/<id>-<n>.json what they are: title, value, link, extra fields, in chunks of DETAIL_CHUNK items
 *   recent.json     the newest items of every layer, for the "Latest" feed
 *   base.json       coastlines and borders, so the map works offline
 *   places.json     countries and cities, for labels and for search without asking another server
 */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { feature, mesh } from "topojson-client";
import { GROUPS } from "../collector/lib/groups.ts";
import type { Manifest } from "../collector/lib/manifest.ts";
import { mergeFeatures, planLayers } from "../shared/catalogue.ts";
import { DETAIL_CHUNK, encodeLayer, type Feature, spotOf } from "../shared/mapdata.ts";

const ROOT = join(import.meta.dirname, "..");
const DATA = process.env.DATA_DIR ?? join(ROOT, "data");
const OUT = process.env.OUT_DIR ?? join(ROOT, "web", "public", "data");
const RECENT_PER_LAYER = 15;
const RECENT_DAYS = 14;

const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const write = (name: string, body: unknown) => writeFileSync(join(OUT, name), JSON.stringify(body));

rmSync(OUT, { recursive: true, force: true });
mkdirSync(join(OUT, "m"), { recursive: true });
mkdirSync(join(OUT, "d"), { recursive: true });

const manifest: Manifest = read(join(DATA, "manifest.json"));
const layers = planLayers(manifest, GROUPS);
const now = Date.now();
const recent: unknown[] = [];
let total = 0;

for (const layer of layers) {
  const lists = layer.sources.map((s): Feature[] => {
    const f = join(DATA, `${s.id}.geojson`);
    return existsSync(f) ? read(f).features : [];
  });
  const { features, size, ranges, fresh } = mergeFeatures(lists, GROUPS.find((g) => g.id === layer.id)?.dedupe);
  layer.count = features.length;
  layer.fresh = fresh.length;
  total += features.length;
  if (!features.length) continue;

  const times = features.map((f) => {
    const ms = Date.parse(f.properties?.time ?? "");
    return Number.isNaN(ms) ? 0 : Math.round(ms / 60_000);
  });
  const map = encodeLayer(features, size, ranges, fresh);
  write(`m/${layer.id}.json`, times.some(Boolean) ? { ...map, t: times } : map);
  const details = features.map((f) => {
    const { firstSeen: _f, key: _k, ...rest } = f.properties ?? {};
    return rest;
  });
  for (let n = 0; n * DETAIL_CHUNK < details.length; n++)
    write(`d/${layer.id}-${n}.json`, details.slice(n * DETAIL_CHUNK, (n + 1) * DETAIL_CHUNK));

  const floor = (now - RECENT_DAYS * 86_400_000) / 60_000;
  const newest = times
    .map((t, i) => [t, i] as const)
    .filter(([t]) => t > floor && t <= now / 60_000)
    .sort((a, b) => b[0] - a[0])
    .slice(0, RECENT_PER_LAYER);
  for (const [t, i] of newest) {
    const p = features[i].properties ?? {};
    const at = spotOf(map, i);
    if (at) recent.push({ l: layer.id, i, t, title: p.title, label: p.label, at });
  }
}
recent.sort((a: any, b: any) => b.t - a.t);
write("layers.json", { generatedAt: manifest.generatedAt, layers });
write("recent.json", recent);

// Base map: Natural Earth 1:50m (public domain) through world-atlas.
const topo = read(join(ROOT, "node_modules/world-atlas/countries-50m.json"));
const round = (v: any): any => (typeof v[0] === "number" ? v.map((n: number) => Math.round(n * 100) / 100) : v.map(round));
const slim = (g: any) => ({ type: g.type, coordinates: round(g.coordinates) });
const land = feature(topo, topo.objects.land) as any;
write("base.json", {
  land: { type: "FeatureCollection", features: (land.features ?? [land]).map((f: any) => ({ type: "Feature", properties: {}, geometry: slim(f.geometry) })) },
  borders: { type: "Feature", properties: {}, geometry: slim(mesh(topo, topo.objects.countries, (a: any, b: any) => a !== b)) },
});

const GAZ = join(ROOT, "collector/gazetteer/data");
type City = [string, string, string, string, number, number, number];
const cities: City[] = read(join(GAZ, "cities.json"));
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
