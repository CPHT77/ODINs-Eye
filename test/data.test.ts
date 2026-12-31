import { AHEAD, ahead, calendar, current, DECISIONS, decisionText, POWER, related } from "../shared/decisions.ts";
import { answer, lead, withAttacks } from "../shared/country.ts";
import { isIn, placeById, PLACES } from "../shared/places.ts";
import { pickBrief } from "../shared/brief.ts";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { Gazetteer } from "../collector/lib/gazetteer.ts";
import { GROUPS } from "../collector/lib/groups.ts";
import { lastLines, ship } from "../collector/sources/danish-waters-ships.ts";
import { firstCountry, headline, major } from "../collector/sources/major-cyber-attacks.ts";
import { FOCUS, inFocus } from "../shared/focus.ts";
import { impact, RULES } from "../shared/impact.ts";
import { DETAIL_CHUNK, decodeLayer, encodeLayer } from "../shared/mapdata.ts";
import { boxOf, isAlive } from "../shared/feeds.ts";
import { pickTenders, subjectOf } from "../shared/tenders.ts";
import { FEEDS } from "../web/src/live.ts";
import { routeOf } from "../shared/routes.ts";
import { incidents, stories } from "../shared/stories.ts";
import { fields, kind, tidy } from "../shared/words.ts";
import { pickRound } from "../web/src/play.ts";
import { inRegion, PRESETS } from "../web/src/themes.ts";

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
    expect([quake(7.1, "2026-12-28T10:00:00Z"), quake(6.4, "2026-12-28T10:00:00Z"), quake(3, "2026-12-28T10:00:00Z")]).toEqual([3, 2, 1]);
    expect(quake(7, "2026-11-01T10:00:00Z")).toBe(1);
    const cut = (label: string, extra = {}) => impact("power-outages", { label, extra, time: "2026-12-28T11:00:00Z" }, now);
    expect(["120,000 customers", "31,000 customers out", "1451 customers", "1 customer out"].map((l) => cut(l).level)).toEqual([3, 2, 1, 0]);
    expect(cut("120,000 customers", { percent_of_customers: 40.2 }).why).toContain("120,000 homes and firms are without power, 40% of all customers here");
    expect(impact("bike-share", { value: 9 }, now).level).toBe(0);
  });
  it("tells attacks that stand out from the rest of the war news", () => {
    const news = (title: string, status = "marked confirmed by the tracker", label = "blast") => impact("conflict-events", { title, label, time: "2026-12-28T10:00:00Z", extra: { status, reports: 1 } }, now).level;
    expect(["Houthis hit power station in Jeddah, Saudi Arabia", "Israel kills Hezbollah chief of staff in strike near Beirut", "Iranian army says it downed US drone near Strait of Hormuz", "Two violating oil tankers blast in Hormuz after hitting mines"].map((t) => news(t))).toEqual([3, 3, 3, 3]);
    expect(["Protesters Injure Riot Police in Beirut Clashes", "Netanyahu calls fresh anti-govt protest one week after violent clashes", "US says Iran 'lying' about tankers hitting mines in Hormuz"].map((t) => news(t))).toEqual([1, 1, 1]);
    expect(news("Four injured in strike on apartment block")).toBe(2);
    expect(news("Missiles hit a power station", "claimed by one side")).toBe(2);
  });
  it("plays high-impact events only, one per place, and looks further back when it was quiet", () => {
    const at = (l: string, ago: number, p = 3, x = ago) => ({ l, i: 0, t: now / 60_000 - ago, p, at: [x, 0] as [number, number] });
    expect(pickRound([at("a", 5), at("b", 20), at("c", 30), at("d", 40), at("e", 50), at("f", 90)], 0, now)).toMatchObject({ hours: 1, list: [{ l: "a" }, { l: "b" }, { l: "c" }, { l: "d" }, { l: "e" }] });
    expect(pickRound([at("a", 5), at("b", 100), at("c", 200), at("d", 210), at("e", 220)], 0, now).hours).toBe(6);
    expect(pickRound([at("a", 5, 2), at("b", 9, 1)], 0, now).list).toEqual([]);
    expect(pickRound([at("a", 5, 3, 10), at("a", 7, 3, 10), at("b", 9, 3, 10.2)], 0, now).list).toHaveLength(1);
    // A date without a time of day is not "the past hours": this one is from midnight, 12 hours ago.
    expect(pickRound([at("a", 720), at("b", 30), at("c", 40), at("d", 50), at("e", 60)], 0, now).hours).toBe(24);
  });
  it("plays the chosen time frame, with every layer in it", () => {
    const at = (l: string, days: number, x: number) => ({ l, i: 0, t: now / 60_000 - days * 1440, p: 3, at: [x, 0] as [number, number] });
    expect(pickRound([at("a", 0.02, 1), at("b", 3, 5), at("c", 9, 9)], 168, now)).toMatchObject({ hours: 168, of: 2, list: [{ l: "a" }, { l: "b" }] });
    // The same place again, days later, is a new stop.
    expect(pickRound([at("a", 1, 1), at("a", 1.5, 1), at("a", 6, 1)], 168, now).list).toHaveLength(2);
    const war = Array.from({ length: 40 }, (_, k) => at("war", 1 + k / 100, k * 2));
    const both = pickRound([...war, at("cyber", 6, 200)], 168, now);
    expect(both).toMatchObject({ of: 41 });
    expect(both.list).toHaveLength(25);
    expect(both.list.at(-1)!.l).toBe("cyber");
  });
});

describe("stories", () => {
  const told = (l: string, days: number, at: [number, number], title: string, label = "", extra = {}) => ({ l, t: 50_000 - days * 1440, at, p: { title, label, extra } });
  const war = "conflict-events";
  it("tells one story once, whoever reports it and wherever it is placed", () => {
    const s = stories([
      told(war, 0.4, [35.9, 33.85], "Hezbollah Confirms Military Chief Killed as Israel Strikes Bekaa"),
      told(war, 1.7, [35.5, 33.89], "Israel kills Hezbollah chief of staff in strike near Beirut"),
      told(war, 2, [56.25, 26.57], "2 ships ablaze in Hormuz, Iraqi group claims Kuwait attack", "naval"),
      told(war, 2, [50.58, 26.22], "2 ships ablaze in Hormuz, Iraqi group claims Bahrain attack", "naval"),
      told("merchant-ship-attacks", 8, [56.45, 26.2], "Acers (tanker)"),
    ]);
    expect(s[1]).toBe(s[0]);
    expect(new Set(s.slice(2)).size).toBe(1);
    expect(s[2]).not.toBe(s[0]);
  });
  it("keeps different events apart", () => {
    const s = stories([
      told(war, 0.2, [46.68, 24.71], "Houthi missile debris kills 2 in Riyadh"),
      told(war, 18, [46.72, 24.69], "Houthi projectile hits Riyadh's Kingdom Tower area"),
      told(war, 0.5, [39.19, 21.49], "Houthis hit power station in Jeddah, Saudi Arabia"),
      told(war, 0.2, [56.25, 26.57], "Iranian army says it downed US drone near Strait of Hormuz"),
      told(war, 0.6, [56.25, 26.57], "Tanker attacked; ships ablaze in Hormuz", "naval"),
      // Both sit in the middle of Poland.
      told("major-cyber-attacks", 11, [20, 52], "Orlen hit by a serious cyberattack"),
      told("major-cyber-attacks", 11, [20, 52], "Tauron detects a cyber incident"),
    ]);
    expect(new Set(s).size).toBe(7);
  });
  it("plays the newest report of a story and counts the rest", () => {
    const now = Date.now();
    const at = (s: number, h: number) => ({ l: war, i: h, t: now / 60_000 - h * 60, p: 3, at: [h * 5, 0] as [number, number], s });
    expect(pickRound([at(1, 30), at(1, 5), at(2, 8), at(1, 200)], 168, now).list).toMatchObject([{ i: 5, more: 1 }, { i: 8, more: 0 }]);
  });
});

describe("counting events", () => {
  const told = (l: string, days: number, at: [number, number], title: string, label = "") => ({ l, t: 50_000 - days * 1440, at, p: { title, label, extra: {} } });
  const war = "conflict-events";
  it("counts many headlines about one killing once", () => {
    const s = incidents([
      told(war, 0.4, [35.9, 33.85], "Hezbollah Confirms Military Chief Killed as Israel Strikes Bekaa"),
      told(war, 0.7, [35.5, 33.89], "Israeli airstrike kills top Hezbollah military commander as Eisenkot government takes over"),
      told(war, 1.7, [35.5, 33.89], "Israel kills Hezbollah chief of staff in strike near Beirut"),
    ]);
    expect(new Set(s).size).toBe(1);
  });
  it("counts every ship, and an attack that comes a week later", () => {
    const ship = "merchant-ship-attacks";
    const s = incidents([
      told(ship, 2, [29.8, 45.1], "Oris Sofi (Oil/chemical tanker)"), told(ship, 2, [29.8, 45.2], "GMA Sultan (General cargo ship)"),
      told(war, 2, [29.8, 45.2], "Drones strike merchant ships near Sulina", "naval"),
      told(war, 0, [46.7, 24.7], "Missile debris kills 2 in Riyadh"), told(war, 1, [46.7, 24.7], "Missile debris kills two in Riyadh"), told(war, 9, [46.7, 24.7], "Projectile hits a tower in Riyadh"),
    ]);
    expect(new Set(s).size).toBe(4);
    expect(s[3]).toBe(s[4]);
  });
});

describe("words", () => {
  const near = () => "Suwałki";
  it("names things the way a reader would", () => {
    expect(tidy("gps-jamming", { title: "GPS interference near 54.25°, 23.25°", value: 99.3, extra: { aircraft: 148 } }, [23, 54], near)).toMatchObject({ title: "GPS jamming near Suwałki", label: "99% of 148 aircraft had poor GPS" });
    // One object, one name, wherever it shows.
    expect(tidy("drone-incidents", { title: "Pihtipudas area", time: "2026-12-23", extra: { latest: "Jets shoot down a suspected drone" } }, [25.6, 63.4], near)).toMatchObject({ title: "Russian cruise missile shot down over Finland", extra: { place: "Pihtipudas area", latest: "Russian cruise missile shot down over Finland" } });
    expect(kind("conflict-events", "air")).toBe("Air strike");
    expect(fields({ level: "high", latest_kind: "conflict", outlet: "BBC", deaths: "?", sea: "Black Sea" })).toEqual([["Published by", "BBC"], ["Sea", "Black Sea"]]);
  });
});

describe("regions", () => {
  it("keep a view to its own part of the world", () => {
    const by = (id: string) => PRESETS.find((p) => p.id === id);
    expect([inRegion(by("ukraine"), [30.5, 50.4], "UA"), inRegion(by("ukraine"), [34.4, 31.4], "PS"), inRegion(by("ukraine"), [28.3, 48.2], "MD")]).toEqual([true, false, false]);
    expect([inRegion(by("baltic"), [18, 56]), inRegion(by("baltic"), [25.6, 63.4], "FI"), inRegion(by("world"), [34, 31], "PS")]).toEqual([true, true, true]);
    expect(PRESETS).toHaveLength(8);
    expect(inRegion(by("arctic"), [31, 50])).toBe(false);
  });
});

describe("routes", () => {
  it("are drawn only where reports give one", () => {
    const finland = routeOf("drone-incidents", { time: "2026-12-23", title: "Pihtipudas area" }, [25.6, 63.4])!;
    expect(finland.via).toHaveLength(2);
    expect(finland.source!.url).toMatch(/^https:/);
    // The direction is known, the launch site is not.
    const riyadh = routeOf("conflict-events", { title: "Houthi missile debris kills 2 in Riyadh", label: "missile" }, [46.7, 24.7])!;
    expect([riyadh.from![2], riyadh.via.length, riyadh.end]).toEqual(["Houthi-held Yemen", 1, "shot down"]);
    expect(routeOf("conflict-events", { title: "Kyiv hit by Russian missiles", label: "missile" }, [30.5, 50.4])).toBeUndefined();
    expect(routeOf("drone-incidents", { time: "2026-12-23", title: "Soroca District" }, [28.3, 48.2])).toBeUndefined();
  });
});

describe("cyber attacks", () => {
  it("keeps large attacks and finds their country", () => {
    const row = (sector: string, severity: string, event = "Orlen hit by an attack", attack_type = "") => major({ sector, severity, event, attack_type });
    expect([row("Infrastructure", "3"), row("Government", "4"), row("Travel & identity", "5")]).toEqual([true, true, true]);
    expect([row("Government", "3"), row("Retail & consumer", "5"), row("Banking", "5", "Bank down", "IT outage (not an attack)")]).toEqual([false, false, false]);
    expect([firstCountry("US (17+ states)"), firstCountry("Global (US / Japan)"), firstCountry("Poland / Lithuania"), firstCountry("Italy & Switzerland")]).toEqual(["US", undefined, "Poland", "Italy"]);
    expect(headline("NBC: a network was hacked")).toBe("NBC: a network was hacked");
    expect(headline("word ".repeat(40)).length).toBeLessThanOrEqual(100);
  });
});

describe("map files", () => {
  it("keep position and order", () => {
    const f = (x: number, y: number) => ({ type: "Feature" as const, geometry: { type: "Point", coordinates: [x, y] }, properties: { value: x } });
    const back = decodeLayer(encodeLayer([f(12.5683, 55.6761), f(-70, -20)])).features;
    expect(back.map((b) => b.geometry.coordinates)).toEqual([[12.5683, 55.6761], [-70, -20]]);
    expect(back.map((b) => b.properties!.i)).toEqual([0, 1]);
  });
});

// Needs `npm run data`.
describe.runIf(existsSync(join(DATA, "layers.json")))("built data", () => {
  const { layers, v } = read("layers.json");
  it("has every source in focus in exactly one layer", () => {
    const ids = layers.flatMap((l: any) => l.sources.map((s: any) => s.id));
    expect([...ids].sort()).toEqual(sources.filter(inFocus(GROUPS)).sort());
    expect(layers.map((l: any) => l.id).sort()).toEqual(Object.keys(FOCUS).sort());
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
  it("does not tell rationed power as a story of its own after a strike on the grid", () => {
    const now = 1_000_000;
    const s = (l: string, title: string, w: number) => ({ keys: [title], title, w, t: now - 60, c: "UA", at: [30, 50], refs: [{ l, i: 0 }] }) as any;
    const cut = s("power-outages", "Power rationed in Kyiv region", 48);
    expect(pickBrief([cut], now)).toHaveLength(1);
    expect(pickBrief([cut, s("conflict-events", "Missiles hit the power grid", 54)], now).map((x) => x.title)).toEqual(["Missiles hit the power grid"]);
  });
  it("tells stories about items that exist, each report in one story", () => {
    const all = read(`stories.${v}.json`);
    const refs = all.flatMap((s: any) => s.refs.map((r: any) => `${r.l}/${r.i}`));
    expect(new Set(refs).size).toBe(refs.length);
    expect(refs.length).toBe(read(`events.${v}.json`).length);
    for (const s of all) {
      for (const r of s.refs) expect(r.i, s.title).toBeLessThan(layers.find((l: any) => l.id === r.l).count);
      expect(s.why, s.title).not.toBe("");
      expect(s.sources.length, s.title).toBeGreaterThan(0);
    }
  });
  it("leaves out what matters less than the layer asks for", () => {
    for (const l of layers) {
      const { least } = FOCUS[l.id];
      if (!least || !l.count) continue;
      const m = read(`m/${l.id}.${l.v}.json`);
      // Only what mattered when it happened, at most 30 days ago, may have become routine since.
      m.p.forEach((level: number, i: number) => { if (level < least) expect(m.t[i], l.id).toBeGreaterThan(Date.now() / 60_000 - 32 * 1440); });
    }
  });
  it("has impact rules for layers that exist", () => {
    const known = new Set([...GROUPS.map((g) => g.id), ...sources, ...FEEDS.map((f) => f.id)]);
    expect(Object.keys(RULES).filter((id) => !known.has(id))).toEqual([]);
  });
  it("offers views made of layers that exist", () => {
    const known = new Set([...layers.map((l: any) => l.id), ...FEEDS.map((f) => f.id)]);
    expect(PRESETS.flatMap((p) => p.layers ?? []).filter((id) => !known.has(id))).toEqual([]);
  });
});

describe("tenders", () => {
  const n = (id: string, title: string, more = {}) => ({ "publication-number": id, "notice-title": { eng: `Poland – Kind – ${title}` }, "buyer-name": { pol: ["Buyer"] }, "buyer-country": ["POL"],
    "publication-date": "2026-12-20+01:00", "notice-type": "cn-standard", "classification-cpv": ["35730000"], "deadline-receipt-tender-date-lot": ["2027-01-20+01:00"], ...more });
  const today = "2026-12-28";
  it("takes counter-drone work from any buyer, and military systems from military buyers", () => {
    expect(subjectOf(n("1", "Dostawa urządzenia do detekcji i neutralizacji bezzałogowych statków"))).toBe("counter");
    expect(subjectOf(n("1", "Sistem pasiv C-UAS 2026"))).toBe("counter");
    expect(subjectOf(n("1", "Survey drone", { "classification-cpv": ["35613000"], "main-activity": ["education"] }))).toBeUndefined();
    expect(subjectOf(n("1", "Drony FPV", { "classification-cpv": ["35613000"], "main-activity": ["defence"] }))).toBe("drones");
    expect(subjectOf(n("1", "Meteorological radar", { "classification-cpv": ["38115000"] }))).toBeUndefined();
  });
  it("lists the latest notice of each, open ones only, soonest first", () => {
    const list = pickTenders([
      n("1", "C-UAS A", { "publication-date": "2026-11-20+01:00" }), n("2", "C-UAS A"), n("3", "C-UAS late", { "deadline-receipt-tender-date-lot": ["2026-12-27+01:00"] }),
      n("4", "C-UAS soon", { "deadline-receipt-tender-date-lot": undefined, "deadline-receipt-request-date-lot": ["2027-01-05+01:00"] }), n("5", "C-UAS question", { "notice-type": "pin-only", "deadline-receipt-tender-date-lot": undefined }),
    ], today);
    expect(list.map((t) => t.id)).toEqual(["4", "2", "5"]);
    expect(list[0].first).toBe(true);
    expect(list[2]).toMatchObject({ early: true, closes: undefined });
  });
});

describe("feeds to add", () => {
  const now = Date.parse("2026-12-28");
  const s = { count: 5, status: "ok" as const, upstreamAt: "2026-12-20T00:00:00Z" };
  it("leaves out what has stopped or is empty", () => {
    expect(isAlive(s, now)).toBe(true);
    expect(isAlive({ ...s, count: 0 }, now)).toBe(false);
    expect(isAlive({ ...s, status: "empty" }, now)).toBe(false);
    expect(isAlive({ ...s, status: "error", failingSince: "2026-12-27T12:00:00Z" }, now)).toBe(true);
    expect(isAlive({ ...s, status: "error", failingSince: "2026-12-20T12:00:00Z" }, now)).toBe(false);
    expect(isAlive({ ...s, upstreamAt: "2026-08-01T00:00:00Z" }, now)).toBe(false);
    expect(isAlive({ ...s, upstreamAt: "2025-08-01T00:00:00Z", cadence: "static" }, now)).toBe(true);
  });
  it("frames where most of a feed lies", () => {
    const f = (x: number, y: number) => ({ type: "Feature" as const, geometry: { type: "Point", coordinates: [x, y] }, properties: {} });
    expect(boxOf([...Array.from({ length: 99 }, (_, i) => f(10 + i / 100, 55)), f(-120, 10)])![0]).toBeGreaterThan(9);
    expect(boxOf([])).toBeUndefined();
  });
  // Needs `npm run feeds`.
  it.runIf(existsSync(join(DATA, "feeds.json")))("never shares an id with a layer of the site", () => {
    const ids = read("feeds.json").feeds.map((x: any) => x.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id: string) => FOCUS[id])).toEqual([]);
  });
});

describe("country pages", () => {
  const today = "2026-12-28";
  const ev = (d: string, c = "PL") => ({ d, c: [c], k: "drone", t: "x" });
  const set = (id: string, even: string, events: any[]) => ({ id, name: id, unit: "x", kinds: {}, place: "country", even, about: "", source: {}, events }) as any;
  it("answers first, and calls nothing a trend that is too small or cannot be compared", () => {
    const o = { one: "incursion", where: "into Poland", days: 30, period: "30 days", today };
    expect(answer([ev("2026-12-26")], { ...o, even: "2022-01-01" })).toBe("1 incursion into Poland in the past 30 days, against 0 in the 30 days before. That is too few to call a trend.");
    expect(answer([ev("2026-12-26")], { ...o, even: "2026-12-01" })).toMatch(/cannot be compared/);
    expect(answer([], { ...o, even: "2022-01-01" })).toBe("No incursions into Poland in the past 30 days, the same as in the 30 days before.");
  });
  it("does not turn a drone that was only seen into an incursion", () => {
    const sets = { airspace: set("airspace", "2022-01-01", []), sightings: set("sightings", "2026-10-15", [ev("2026-12-01", "DK")]) };
    expect(lead(placeById("DK"), sets, [], today)).toMatch(/^No confirmed drone incursion into Denmark.*1 report of drones seen, but none/);
  });
  it("does not say that nothing crossed the border where nobody keeps count", () => {
    const sets = { airspace: set("airspace", "2022-01-01", []), sightings: set("sightings", "2026-10-15", []) };
    expect(lead(placeById("CA"), sets, [], today)).toBe("No event of high impact in Canada in this site's sources for the past 30 days.");
    expect(lead(placeById("FR"), sets, [{ title: "A", t: Date.parse(today) / 60_000, w: 50 }], today)).toBe("1 event of high impact in France in the past 30 days. The most serious was today: A.");
  });
  it("puts places and waters where they belong", () => {
    expect(new Set(PLACES.map((p) => p.id)).size).toBe(12);
    expect(placeById("eu").c).not.toContain("NO");
    expect(isIn(placeById("middle-east"), undefined, [56, 26])).toBe(true);
    expect(isIn(placeById("middle-east"), "RU", [56, 26])).toBe(false);
    expect(isIn(placeById("PL"), undefined, [19, 55])).toBe(false);
  });
  it("says when there are too few cases to test", () => {
    const n = { from: "2024-01-01", to: today, PL: { cases: 4, hits: 3, chance: 0.2, hours: 3 }, RO: { cases: 41, hits: 17, chance: 0.16, hours: 7 } };
    expect(withAttacks(n, "PL", "Poland").says).toMatch(/too few/);
    expect(withAttacks(n, "RO", "Romania").says).toMatch(/17 of 41.*about 7\.$/);
  });
});

describe("decisions", () => {
  it("has a source, a date and a reason for each, and each only once", () => {
    expect(new Set(DECISIONS.map((x) => x.id)).size).toBe(DECISIONS.length);
    for (const x of DECISIONS) {
      expect(x.d, x.id).toMatch(/^\d{4}-\d\d-\d\d$/);
      expect(x.sources.length, x.id).toBeGreaterThan(0);
      for (const s of x.sources) expect(s.u, x.id).toMatch(/^https:\/\//);
      expect(x.why.length, x.id).toBeGreaterThan(40);
      expect(x.themes.length, x.id).toBeGreaterThan(0);
    }
    for (const x of AHEAD) expect(x.u, x.title).toMatch(/^https:\/\//);
  });
  it("drops old decisions and dates that have passed", () => {
    const x = DECISIONS[0];
    expect(current([x], x.d)).toHaveLength(1);
    expect(current([x], "2028-01-01")).toHaveLength(0);
    expect(ahead([{ d: "2027-01-20", to: "2027-01-21", title: "", note: "", u: "" }], "2027-01-21")).toHaveLength(1);
    expect(ahead([{ d: "2027-01-20", title: "", note: "", u: "" }], "2027-01-21")).toHaveLength(0);
  });
  it("says in a copied text how far the decision has come", () => {
    expect(decisionText(DECISIONS.find((x) => x.stage === "agreed")!)).toMatch(/Stage: agreed in principle\. .*No order/);
  });
  it("points from an event to decisions about the same country and subject only", () => {
    const ids = (c: string, title: string) => related({ c, title, short: "" }, DECISIONS).map((x) => x.id);
    expect(ids("PL", "Drone crashed near Lublin")).toContain("pl-border-drones");
    expect(ids("PL", "Train strike")).toEqual([]);
    expect(ids("PT", "Drone crashed")).toEqual([]);
    expect(ids("FI", "Drone crashed")).toEqual(["fi-drone-radar"]);
    expect(ids("DK", "Cyber attack on a power company")).not.toContain("dk-threat-2026");
  });
  it("makes a calendar that ends on the right day, with short lines", () => {
    const text = calendar(AHEAD, "2026-12-28T19:00:00.000Z");
    expect(text).toContain("DTSTART;VALUE=DATE:20270120\r\nDTEND;VALUE=DATE:20270122");
    expect(text).toContain("DTSTAMP:20261228T190000Z");
    for (const line of text.split("\r\n")) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    for (const x of AHEAD) expect(x.to ?? x.d >= x.d, x.title).toBeTruthy();
    for (const x of Object.values(POWER)) expect(x.sources.length).toBeGreaterThan(0);
  });
});
