import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseCsv } from "../collector/lib/csv.ts";
import { countryFinder } from "../scripts/countries.ts";
import { choose, count, type Event, type EventSet, type HistoryFile, months, ranking, typicalGap } from "../shared/history.ts";

const DATA = join(import.meta.dirname, "../web/public/data");
const e = (d: string, c = ["PL"], more: Partial<Event> = {}): Event => ({ d, c, k: "drone", t: "x", ...more });
const today = "2026-12-28";

describe("counting events", () => {
  it("counts both ends of a period once, and the period before it", () => {
    const list = [e("2026-12-28"), e("2026-11-29"), e("2026-11-28"), e("2026-10-30"), e("2026-10-29"), e("2026-12-29")];
    expect(count(list, today, 30, "2022-01-01")).toEqual({ now: 2, before: 2 });
  });
  it("does not compare with a time that was covered thinly", () => {
    expect(count([e("2026-12-28")], today, 30, "2026-11-15").before).toBeUndefined();
  });
  it("leaves out what nobody confirmed, and counts an event once per country", () => {
    const set = { events: [e("2026-12-26"), e("2026-12-20", ["RO", "MD"]), e("2026-12-21", ["PL"], { open: true }), e("2026-12-22", ["PL"], { k: "missile" })] } as EventSet;
    expect(choose(set, "PL", "drone")).toHaveLength(1);
    expect(choose(set, "", "")).toHaveLength(3);
    expect(ranking(choose(set, "", ""), today, 30)).toEqual([["PL", 2], ["MD", 1], ["RO", 1]]);
  });
  it("shows months without events, across a new year", () => {
    expect(months([e("2025-12-31"), e("2026-02-01")], "2026-02-10", 4)).toEqual([{ m: "2025-11", n: 0 }, { m: "2025-12", n: 1 }, { m: "2026-01", n: 0 }, { m: "2026-02", n: 1 }]);
  });
  it("gives no usual gap for a handful of events", () => {
    const days = Array.from({ length: 10 }, (_, i) => e(`2026-12-${String(1 + i * 3).padStart(2, "0")}`));
    expect(typicalGap(days.slice(0, 9))).toBeUndefined();
    expect(typicalGap(days)).toBe(3);
  });
  it("finds a country by its borders, and none at sea", () => {
    const square = { id: "616", properties: { name: "Poland" }, geometry: { type: "Polygon", coordinates: [[[14, 49], [24, 49], [24, 55], [14, 55], [14, 49]]] } };
    const at = countryFinder([square], () => "PL");
    expect([at(21, 52), at(10, 60)]).toEqual(["PL", undefined]);
  });
});

describe("the list of airspace violations", () => {
  const rows = parseCsv(readFileSync(join(import.meta.dirname, "../collector/history/airspace-violations.csv"), "utf8"), ",");
  it("is in order, without doubles, in known words", () => {
    expect(rows.map((r) => r.date)).toEqual(rows.map((r) => r.date).sort());
    const keys = rows.flatMap((r) => r.countries.split(" ").map((c) => `${r.date} ${c} ${r.kind}`));
    expect(new Set(keys).size).toBe(keys.length);
    for (const r of rows) {
      expect(r.date).toMatch(/^20\d\d-\d\d-\d\d$/);
      expect(r.countries).toMatch(/^[A-Z]{2}( [A-Z]{2})*$/);
      expect(["drone", "missile", "aircraft", "balloon", "other"]).toContain(r.kind);
      expect(["entry", "unconfirmed", "sighting"]).toContain(r.status);
      expect(r.what).toBeTruthy();
    }
  });
});

// Needs `npm run data`.
describe.runIf(existsSync(join(DATA, "history.json")))("built history", () => {
  const { sets }: HistoryFile = JSON.parse(readFileSync(join(DATA, "history.json"), "utf8"));
  it("has dated events of a known kind in every set", () => {
    for (const s of sets) {
      expect(s.events.length, s.id).toBeGreaterThan(20);
      for (const x of s.events) {
        expect(x.d, s.id).toMatch(/^\d{4}-\d\d-\d\d$/);
        expect(Object.keys(s.kinds), s.id).toContain(x.k);
        expect(x.c.length, s.id).toBeGreaterThan(0);
      }
    }
  });
});
