/**
 * Writes the records behind the Statistics page, in web/public/data. Runs after build-data.ts, which empties that folder.
 *   history.json  events by day and place: airspace violations, drone reports, ship attacks, major cyber attacks
 *   jamming.json  per day and country, in how many map squares aircraft had poor GPS. Its source only has the latest day
 *   log.json      every high-impact event this site has shown. Its sources forget events after days or weeks, so the site
 *                 keeps them itself: each run adds to data/log.json (one entry per report, counted once per event), and to the copy on the published site (LOG_URL)
 *                 in case that is lost.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { feature } from "topojson-client";
import { parseCsv } from "../collector/lib/csv.ts";
import { fetchText, HttpError, rawUrl } from "../collector/lib/fetch.ts";
import { Gazetteer } from "../collector/lib/gazetteer.ts";
import { GROUPS } from "../collector/lib/groups.ts";
import type { Manifest } from "../collector/lib/manifest.ts";
import { DRONE_REPO } from "../collector/sources/_drones.ts";
import { firstCountry, headline, major } from "../collector/sources/major-cyber-attacks.ts";
import { mergeFeatures, planLayers } from "../shared/catalogue.ts";
import { FOCUS, inFocus } from "../shared/focus.ts";
import type { Jamming, Targets } from "../shared/country.ts";
import type { Event, EventSet, HistoryFile } from "../shared/history.ts";
import { SMALLER } from "../shared/notes.ts";
import { impact, RULES } from "../shared/impact.ts";
import { incidents } from "../shared/stories.ts";
import { tidy } from "../shared/words.ts";
import { countryFinder, townFinder } from "./countries.ts";

const ROOT = join(import.meta.dirname, "..");
const DATA = process.env.DATA_DIR ?? join(ROOT, "data");
const OUT = process.env.OUT_DIR ?? join(ROOT, "web", "public", "data");
const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const today = new Date().toISOString().slice(0, 10);
const gaz = new Gazetteer();
const web = (u: unknown) => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : undefined);
const newest = (a: Event, b: Event) => b.d.localeCompare(a.d);

/** A source's file, or the copy of the last run when it cannot be read. */
async function text(repo: string, path: string): Promise<string> {
  const copy = join(DATA, `history-${path.split("/").pop()}`);
  try {
    const body = await fetchText(rawUrl(repo, "main", path));
    writeFileSync(copy, body);
    return body;
  } catch (e) {
    if (!existsSync(copy)) throw e;
    console.warn(`${path}: ${e}. Using the copy of an earlier run.`);
    return readFileSync(copy, "utf8");
  }
}

const drones = JSON.parse(await text(DRONE_REPO, "data/incidents.geojson")).features.map((f: any) => f.properties);

// Airspace violations: a list kept in this repository, compiled from Wikipedia's.
const listed: Event[] = parseCsv(readFileSync(join(ROOT, "collector/history/airspace-violations.csv"), "utf8"), ",")
  .filter((r) => r.status !== "sighting")
  .map((r) => ({
    d: r.date, c: r.countries.split(" "), k: r.kind, t: r.what,
    ...(r.by !== "?" && { by: r.by }), ...(r.status === "unconfirmed" && { open: true as const }),
  }));
const last = listed.reduce((a, e) => (e.d > a ? e.d : a), "");
const bordering = new Set(listed.flatMap((e) => e.c));
// Newer reports wait here, uncounted, until somebody has checked that a border was crossed.
const waiting: Event[] = drones
  .filter((p: any) => p.date > last && p.category === "conflict" && p.droneStatus !== "debunked" && bordering.has(p.countryCode))
  .map((p: any) => ({ d: p.date, c: [p.countryCode], k: "drone", t: p.title, u: web(p.url), open: true }));

const airspace: EventSet = {
  id: "airspace",
  name: "Airspace incursions",
  unit: "incursions",
  kinds: { drone: "Drones", missile: "Missiles", aircraft: "Aircraft", balloon: "Balloons", other: "Other" },
  place: "country",
  even: "2022-02-24",
  about:
    "Drones, missiles, aircraft and balloons that crossed into a country not at war, linked to the war in Ukraine. One night with many drones counts as one incursion. Drones seen near airports or bases without a known border crossing are not counted here. Only publicly reported events are listed, so the real number is higher.",
  source: {
    name: "Wikipedia: Violations of non-combatant airspace during the Russo-Ukrainian war",
    url: "https://en.wikipedia.org/wiki/Violations_of_non-combatant_airspace_during_the_Russo-Ukrainian_war_(2022%E2%80%93present)",
    terms: "CC BY-SA 4.0",
  },
  checked: "2026-12-28",
  events: [...waiting, ...listed].sort(newest),
};

const sightings: EventSet = {
  id: "sightings",
  name: "Drone sightings and disruptions",
  unit: "reports",
  kinds: { airport: "At airports", military: "At military sites", infrastructure: "At infrastructure", maritime: "At sea", "public-safety": "Public safety", sightings: "Other sightings" },
  place: "country",
  even: "2026-10-15",
  about:
    "Reported drones at airports, bases, infrastructure and at sea, whoever flew them. A report does not prove that there was a drone. War attacks and reports proven wrong are left out. The source reads far more news since mid-October 2026, so earlier months look quieter than they were.",
  source: { name: "DroneLedger", url: "https://droneincidents.com/", terms: "CC BY 4.0" },
  events: drones
    .filter((p: any) => p.category !== "conflict" && p.droneStatus !== "debunked" && p.countryCode)
    .map((p: any) => ({ d: p.date, c: [p.countryCode], k: p.category, t: p.title, u: web(p.url) }))
    .sort(newest),
};

const weapon = (s: string) => (/usv|sea drone|surface/i.test(s) ? "usv" : /uav|drone|aerial/i.test(s) ? "uav" : /missile|rocket/i.test(s) ? "missile" : "other");
const ships: EventSet = {
  id: "ships",
  name: "Attacks on merchant ships",
  unit: "attacks",
  kinds: { uav: "Flying drones", usv: "Sea drones", missile: "Missiles", other: "Other or unknown" },
  place: "sea",
  even: "2023-11-01",
  about: "Documented drone and missile attacks on merchant ships. Each ship hit counts as one attack.",
  source: { name: "MIST", url: "https://github.com/YVS-AMA/MIST", terms: "not stated" },
  events: JSON.parse(await text("YVS-AMA/MIST", "drone_attacks_merchant_ships.geojson")).features
    .map((f: any) => f.properties)
    .filter((p: any) => /^\d{4}-\d\d-\d\d/.test(p.date) && p.sea)
    .map((p: any) => ({ d: p.date.slice(0, 10), c: [p.sea], k: weapon(`${p.dtype}`), t: [p.name || "Unnamed vessel", p.area].filter(Boolean).join(", "), u: web(String(p.sources ?? "").split(/;\s*/)[0]) }))
    .sort(newest),
};

const SECTORS: [RegExp, string][] = [[/infrastructure/i, "infrastructure"], [/government/i, "government"], [/telecom/i, "telecom"], [/health/i, "health"]];
const cyber: EventSet = {
  id: "cyber",
  name: "Major cyber attacks",
  unit: "attacks",
  kinds: { infrastructure: "Infrastructure", government: "Government", telecom: "Cloud and telecom", health: "Health", other: "Other sectors" },
  place: "country",
  even: "2026-12-01",
  about:
    "Large cyber attacks, by the first country named. Severity is the source's own judgement. The source lists far more attacks since December 2026, so earlier months look quieter than they were.",
  source: { name: "Track the Hacks", url: "https://trackthehacks.com/", terms: "not stated" },
  events: parseCsv(await text("johnnyhall81/track-the-hacks", "data/incidents.csv"))
    .flatMap((r): Event[] => {
      const at = major(r) && gaz.country(firstCountry(r.region));
      return at && /^\d{4}-\d\d-\d\d$/.test(r.date) ? [{ d: r.date, c: [at.iso2], k: SECTORS.find(([x]) => x.test(r.sector))?.[1] ?? "other", t: headline(r.event), u: web(r.url) }] : [];
    })
    .sort(newest),
};

const history: HistoryFile = { generatedAt: new Date().toISOString(), sets: [airspace, sightings, ships, cyber] };
writeFileSync(join(OUT, "history.json"), JSON.stringify(history));

// ---------- the site's own log ----------
/** One report as the log keeps it. `at` and `m` (minutes) let later runs tell which reports are about one event. */
interface Report extends Event { at?: [number, number]; m?: number; l?: string }
interface Log { since: string; names: Record<string, string>; events: Event[]; /** Every report ever kept; `events` counts them once per event. */ reports?: Report[] }
const file = join(DATA, "log.json");
const logs: Log[] = [];
if (existsSync(file)) logs.push(read(file));
if (process.env.LOG_URL) {
  try {
    logs.push(JSON.parse(await fetchText(process.env.LOG_URL)));
  } catch (e) {
    // No log there yet: the first run. After any other failure, starting over would overwrite the only copy.
    if (!(e instanceof HttpError && e.status === 404) && !logs.length) throw e;
    console.warn(`Published log: ${e}`);
  }
}
const topo = read(join(ROOT, "node_modules/world-atlas/countries-50m.json"));
const countryAt = countryFinder((feature(topo, topo.objects.countries) as any).features, (n) => gaz.country(n)?.iso2);
const near = townFinder(read(join(ROOT, "collector/gazetteer/data/cities.json")));

// ---------- GPS jamming by day ----------
const jamFile = join(DATA, "jamming.json");
const jams: Jamming[] = existsSync(jamFile) ? [read(jamFile)] : [];
if (process.env.LOG_URL) {
  try {
    jams.push(JSON.parse(await fetchText(new URL("jamming.json", process.env.LOG_URL).href)));
  } catch (e) {
    if (!(e instanceof HttpError && e.status === 404) && !jams.length) throw e;
    console.warn(`Published jamming figures: ${e}`);
  }
}
const jamming: Jamming = { since: today, days: Object.assign({}, ...jams.map((j) => j.days)) };
if (existsSync(join(DATA, "gps-jamming.geojson")))
  for (const day of [new Map<string, [number, number]>()]) {
    const squares = read(join(DATA, "gps-jamming.geojson")).features;
    for (const f of squares) {
      const [[x, y], , [x2, y2]] = f.geometry.coordinates[0];
      const c = countryAt((x + x2) / 2, (y + y2) / 2);
      if (!c || f.properties.value < 10) continue;
      const [a, b] = day.get(c) ?? [0, 0];
      day.set(c, [a + 1, b + Number(f.properties.value >= 50)]);
    }
    const d = String(squares[0]?.properties.time ?? "").slice(0, 10);
    if (d) jamming.days[d] = Object.fromEntries(day);
  }
jamming.since = Object.keys(jamming.days).sort()[0] ?? today;
writeFileSync(jamFile, JSON.stringify(jamming));
writeFileSync(join(OUT, "jamming.json"), JSON.stringify(jamming));

const manifest: Manifest = read(join(DATA, "manifest.json"));
manifest.sources = manifest.sources.filter((s) => inFocus(GROUPS)(s.id));
const key = (e: Event, title = e.t) => `${e.d}|${e.k}|${title.toLowerCase()}`;
const log = new Map<string, Report>(logs.flatMap((l): Report[] => l.reports ?? l.events).map((e) => [key(e), e] as const));
const names: Record<string, string> = {};
for (const layer of planLayers(manifest, GROUPS)) {
  names[layer.id] = layer.name;
  if (RULES[layer.id]?.tally || !FOCUS[layer.id]) continue;
  const lists = layer.sources.map((s) => (existsSync(join(DATA, `${s.id}.geojson`)) ? read(join(DATA, `${s.id}.geojson`)).features : []));
  for (const f of mergeFeatures(lists, GROUPS.find((g) => g.id === layer.id)?.dedupe).features) {
    const raw: Record<string, any> = f.properties ?? {};
    const d = String(raw.time ?? "").slice(0, 10);
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || d > today || f.geometry?.type !== "Point") continue;
    const spot = f.geometry.coordinates.slice(0, 2) as [number, number];
    const p = tidy(layer.id, raw, spot, near);
    const c = countryAt(...spot);
    const e: Report = {
      d, c: c ? [c] : [], k: layer.id, t: String(p.title ?? layer.name).slice(0, 200), u: web(p.url),
      at: spot.map((n) => Math.round(n * 100) / 100) as [number, number], m: Math.round(Date.parse(raw.time) / 60_000), l: typeof p.label === "string" ? p.label.slice(0, 60) : undefined,
    };
    // Kept earlier under the source's own title, or without a position: the better copy takes its place.
    const old = key(e, String(raw.title ?? layer.name).slice(0, 200));
    const known = log.has(old) || log.has(key(e));
    if (!known && impact(layer.id, p).level < 3) continue;
    log.delete(old);
    log.set(key(e), e);
  }
}
// What turned out to be smaller than first rated does not count as high impact afterwards either.
const reports = [...log.values()].filter((e) => !SMALLER.some((x) => x.layer === e.k && x.day === e.d && x.match.test(e.t))).sort(newest);
const event = incidents(reports.map((r) => ({
  l: r.k, t: r.m ?? Date.parse(r.d) / 60_000, at: r.at ?? [NaN, NaN],
  p: { title: r.t, label: r.l, extra: { country: r.c[0] } },
})));
const events: Event[] = [];
const perEvent = new Map<number, Report[]>();
reports.forEach((r, i) => perEvent.set(event[i], [...(perEvent.get(event[i]) ?? []), r]));
for (const list of perEvent.values()) {
  // The day it was first reported; the words of the report that came last, which knows most.
  const { d, c, k, t, u } = { ...list[0], d: list.at(-1)!.d };
  events.push({ d, c: c.length ? c : (list.find((r) => r.c.length)?.c ?? []), k, t, u, ...(list.length > 1 && { n: list.length }) });
}
const own: Log = { since: logs.map((l) => l.since).sort()[0] ?? today, names, events: events.sort(newest), reports };
writeFileSync(file, JSON.stringify(own));
writeFileSync(join(OUT, "log.json"), JSON.stringify(own));
console.log(`history: ${history.sets.map((s) => `${s.id} ${s.events.length}`).join(", ")}, log ${own.events.length} events from ${reports.length} reports since ${own.since}`);

// ---------- influence operations: who was named as a target in public reports of the past year ----------
const named = existsSync(join(DATA, "influence-operations.geojson")) ? read(join(DATA, "influence-operations.geojson")).features : [];
const targets: Targets = Object.fromEntries(named.map(({ properties: p }: any) => [p.key, { names: String(p.extra?.operations ?? ""), last: String(p.time).slice(0, 10), u: p.url }]));
writeFileSync(join(OUT, "targets.json"), JSON.stringify(targets));
