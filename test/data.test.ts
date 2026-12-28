import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Gazetteer } from "../collector/lib/gazetteer.ts";
import { GROUPS } from "../collector/lib/groups.ts";
import { lastLines, ship } from "../collector/sources/danish-waters-ships.ts";
import { impact, RULES } from "../shared/impact.ts";
import { DETAIL_CHUNK, decodeLayer, encodeLayer } from "../shared/mapdata.ts";
import { FEEDS } from "../web/src/live.ts";
import { pickRound } from "../web/src/play.ts";
import { PRESETS } from "../web/src/themes.ts";

const DATA = join(import.meta.dirname, "../web/public/data");
const read = (f: string) => JSON.parse(readFileSync(join(DATA, f), "utf8"));
const sources = readdirSync(join(import.meta.dirname, "../collector/sources")).filter((f) => !f.startsWith("_")).map((f) => f.slice(0, -3));

describe("places", () => {
  it("never swaps a US town for a namesake in another state", () => {
    const gaz = new Gazetteer();
    expect(gaz.city("San Diego", "US", "CA")?.lon).toBeCloseTo(-117.16, 0);
    expect(gaz.city("San Diego", "US", "FL")).toBeUndefined();
    expect(gaz.usCountyByName("Orange", "CA")?.lon).toBeLessThan(-117);
    expect(gaz.usCountyByName("Orange County", "FL")?.lon).toBeGreaterThan(-82);
  });
});

describe("Danish ship files", () => {
  const line = (time: string, mmsi: string, lat: string, name: string, kind: string) =>
    `${time},Class A,${mmsi},${lat},11.5,Moored,0.0,1.2,170.0,241,Unknown,X,${name},${kind},,20,120,GPS,,"AARHUS, DK",,AIS,,,,`;
  it("keeps the last position of each ship, also across pieces", async () => {
    const text = ["# Timestamp,Type", line("25/12/2026 00:00:00", "1", "55.1", "A", "Cargo"), line("25/12/2026 01:00:00", "2", "55.2", "B", "Pleasure"),
      line("25/12/2026 02:00:00", "1", "55.3", "A", "Cargo"), line("25/12/2026 03:00:00", "1", "91.000000", "A", "Cargo")].join("\n");
    async function* cut() { for (let i = 0; i < text.length; i += 37) yield Buffer.from(text.slice(i, i + 37)); }
    const last = await lastLines(cut());
    expect([...last.keys()].sort()).toEqual(["1", "2"]);
    const a = ship(last.get("1")!)!;
    expect(a.geometry.coordinates).toEqual([11.5, 55.3]);
    expect(a.properties).toMatchObject({ title: "A", time: "2026-12-25T02:00:00Z", extra: { destination_broadcast: "AARHUS, DK", length_m: 120 } });
    // Private craft stay out.
    expect(ship(last.get("2")!)).toBeUndefined();
  });
});

describe("impact", () => {
  const now = Date.parse("2026-12-28T12:00:00Z");
  it("rates by size and forgets old news", () => {
    const quake = (m: number, time: string) => impact("earthquakes", { value: m, time }, now).level;
    expect([quake(6.4, "2026-12-28T10:00:00Z"), quake(4.9, "2026-12-28T10:00:00Z"), quake(3, "2026-12-28T10:00:00Z")]).toEqual([3, 2, 1]);
    expect(quake(7, "2026-11-01T10:00:00Z")).toBe(1);
    const cut = (label: string) => impact("power-outages", { label, time: "2026-12-28T11:00:00Z" }, now).level;
    expect([cut("12,400 customers"), cut("1,250 customers out"), cut("1 customer out")]).toEqual([3, 2, 0]);
    expect(impact("bike-share", { value: 9 }, now).level).toBe(0);
  });
  it("plays the past hour, and more when it was quiet", () => {
    const at = (l: string, ago: number, p = 1) => ({ l, i: 0, t: now / 60_000 - ago, p, at: [ago, 0] as [number, number] });
    expect(pickRound([at("a", 5), at("b", 20), at("c", 50), at("d", 90)], 0, now)).toMatchObject({ hours: 1, list: [{ l: "a" }, { l: "b" }, { l: "c" }] });
    expect(pickRound([at("a", 5), at("b", 100), at("c", 200)], 0, now).hours).toBe(6);
    // A date without a time of day is not "the past hours".
    expect(pickRound([at("a", 720, 3)], 0, now)).toMatchObject({ hours: 24, list: [{ l: "a" }] });
    expect(pickRound([at("a", 5, 1)], 3, now).list).toEqual([]);
    // Routine events do not crowd out the others.
    const many = Array.from({ length: 30 }, (_, k) => at(`l${k}`, k + 1, k < 15 ? 1 : 2));
    expect(pickRound(many, 0, now).list.every((e) => e.p === 2)).toBe(true);
  });
});

describe("map files", () => {
  it("keep position and order", () => {
    const f = (x: number, y: number) => ({ type: "Feature" as const, geometry: { type: "Point", coordinates: [x, y] }, properties: { value: x } });
    const back = decodeLayer(encodeLayer([f(12.5683, 55.6761), f(-70, -20)])).features;
    expect(back.map((b) => b.geometry.coordinates)).toEqual([[12.5683, 55.6761], [-70, -20]]);
    expect(back.map((b) => b.properties!.i)).toEqual([0, 1]);
  });
  it("feeds read an empty and a normal answer", () => {
    const usgs = FEEDS.find((x) => x.id === "live-usgs")!;
    expect(usgs.read({ features: [] })).toEqual([]);
    const [q] = usgs.read({ features: [{ geometry: { coordinates: [1, 2, 3] }, properties: { place: "x", mag: null, time: 60_000 } }] });
    expect(q).toMatchObject({ at: [1, 2], t: 1, d: { title: "x", label: undefined } });
  });
});

// Needs `npm run data`.
describe.runIf(existsSync(join(DATA, "layers.json")))("built data", () => {
  const { layers, v } = read("layers.json");
  it("has every source in exactly one layer", () => {
    const ids = layers.flatMap((l: any) => l.sources.map((s: any) => s.id));
    expect([...ids].sort()).toEqual([...sources].sort());
    expect(GROUPS.flatMap((g) => g.members).filter((m) => !sources.includes(m))).toEqual([]);
  });
  it("has positions, times and details for every item", () => {
    for (const l of layers) {
      if (!l.count) continue;
      const m = read(`m/${l.id}.${l.v}.json`);
      expect(m.n, l.id).toBe(l.count);
      if (m.t) expect(m.t.length, l.id).toBe(l.count);
      let n = 0;
      for (let k = 0; k * DETAIL_CHUNK < l.count; k++) n += read(`d/${l.id}-${k}.${l.v}.json`).length;
      expect(n, l.id).toBe(l.count);
    }
  });
  it("sums up the Baltic with items that exist", () => {
    const brief = read(`baltic.${v}.json`);
    expect(brief).toHaveLength(4);
    for (const b of brief) for (const x of b.items) expect(x.i, b.name).toBeLessThan(layers.find((l: any) => l.id === x.l).count);
  });
  it("has impact rules for layers that exist", () => {
    const known = new Set([...layers.map((l: any) => l.id), ...FEEDS.map((f) => f.id)]);
    expect(Object.keys(RULES).filter((id) => !known.has(id))).toEqual([]);
  });
  it("offers views made of layers that exist", () => {
    const known = new Set([...layers.map((l: any) => l.id), ...FEEDS.map((f) => f.id)]);
    expect(PRESETS.flatMap((p) => p.layers ?? []).filter((id) => !known.has(id))).toEqual([]);
  });
});
