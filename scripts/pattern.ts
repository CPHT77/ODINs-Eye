/**
 * Do incursions into Poland and Romania come with heavy attacks on the part of Ukraine next to them?
 * Run by hand when the list of incursions has grown: npx tsx scripts/pattern.ts <official_data_en.csv>
 * The file is from github.com/Vadimkin/ukrainian-air-raid-sirens-dataset (MIT), folder datasets. It writes
 * collector/history/attack-nights.json, which the Statistics page shows.
 *
 * Method: for every night (noon to noon UTC) the hours under an air raid alert in the oblasts next to the border. The
 * tenth of nights with the most hours are "heavy". An incursion counts as a hit on such a night or the day before or after
 * midnight of it. `chance` is the share of all days that would be a hit.
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { parseCsv } from "../collector/lib/csv.ts";

const DIR = join(import.meta.dirname, "../collector/history");
const HOUR = 3_600_000;
const FROM = "2024-01-01";
const NEXT_TO: Record<string, string[]> = {
  PL: ["Volynska", "Lvivska", "Rivnenska", "Ivano-Frankivska", "Zakarpatska", "Ternopilska"],
  RO: ["Odeska"],
};
const day = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const alerts = parseCsv(readFileSync(process.argv[2], "utf8"), ",").filter((r) => r.finished_at);
const last = day(Math.max(...alerts.slice(-1000).map((r) => Date.parse(r.started_at))) - 24 * HOUR);
const incursions = parseCsv(readFileSync(join(DIR, "airspace-violations.csv"), "utf8"), ",")
  .filter((r) => r.status === "entry" && ["drone", "missile"].includes(r.kind) && ["RU", "?"].includes(r.by) && r.date >= FROM && r.date <= last);

const days: string[] = [];
for (let t = Date.parse(FROM); day(t) <= last; t += 24 * HOUR) days.push(day(t));
const result = Object.fromEntries(Object.entries(NEXT_TO).map(([c, oblasts]) => {
  const nights = new Map<string, [number, number][]>();
  for (const r of alerts) {
    if (!oblasts.some((o) => r.oblast === `${o} oblast`)) continue;
    const [a, b] = [Date.parse(r.started_at), Date.parse(r.finished_at)];
    // An alert that was never called off says nothing about the night.
    if (b - a > 24 * HOUR) continue;
    const k = day(a + 12 * HOUR);
    nights.set(k, [...(nights.get(k) ?? []), [a, b]]);
  }
  const hours = new Map([...nights].map(([k, list]) => {
    let [sum, end] = [0, 0];
    for (const [a, b] of list.sort((x, y) => x[0] - y[0])) {
      sum += Math.max(0, b - Math.max(a, end));
      end = Math.max(end, b);
    }
    return [k, sum / HOUR] as const;
  }));
  const cut = days.map((d) => hours.get(d) ?? 0).sort((a, b) => b - a)[Math.floor(days.length / 10)];
  const heavy = (d: string) => (hours.get(d) ?? 0) >= cut;
  const hit = (d: string) => heavy(d) || heavy(day(Date.parse(d) + 24 * HOUR));
  const cases = [...new Set(incursions.filter((r) => r.countries.split(" ").includes(c)).map((r) => r.date))];
  return [c, { cases: cases.length, hits: cases.filter(hit).length, chance: Math.round((days.filter(hit).length / days.length) * 100) / 100, hours: Math.round(cut * 10) / 10 }];
}));
writeFileSync(join(DIR, "attack-nights.json"), `${JSON.stringify({ from: FROM, to: last, ...result }, null, 2)}\n`);
console.log(last, result);
