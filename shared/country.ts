/** What a country's page on the Statistics screen says. Only sums and sentences: no DOM and no network here. */
import { count, type Event, type EventSet, FEW, shift } from "./history.ts";
import type { Place } from "./places.ts";
import type { Story } from "./brief.ts";

/** Daily squares of half a degree with poor GPS, per country: [10% of aircraft or more, half of them or more]. */
export interface Jamming { since: string; days: Record<string, Record<string, [number, number]>> }

/** Influence operations that public reports of the past year name each country as a target of. */
export type Targets = Record<string, { names: string; last: string; u?: string }>;

/** Counts and quotes by authorities, which see more than a list of public reports. */
export const OFFICIAL: Record<string, { set: "airspace" | "sightings"; text: string; url: string }[]> = {
  RO: [{ set: "airspace", text: "Romania's defence ministry counted 30 drone entries from January to 3 October 2026, against 9 in all of 2025.", url: "https://en.lb.ua/news/2026/10/03/43928_romania_records_84_russian_drone.html" }],
  PL: [{ set: "airspace", text: "Poland's National Security Bureau mapped 16 violations with drones and 16 with balloons from September to December 2025. It may count each object, where this list counts each event once.", url: "https://wpolityce.pl/polityka/749555-bbn-pokazalo-mapy-naruszen-naszej-przestrzeni-powietrznej" }],
  DE: [
    { set: "sightings", text: "Germany's Federal Criminal Police counted more than 1,000 suspicious drone flights in 2025, up to mid-December.", url: "https://www.airliners.de/bundeskriminalamt-erfasst-1000-verdaechtige-drohnenfluege/85082" },
    { set: "sightings", text: "From January to early September 2026 it counted 747 sightings with 1,068 flights, according to a confidential assessment that the press has reported on.", url: "https://www.leinetal24.de/welt/hybride-bedrohungen-bka-meldet-165-sabotagefaelle-im-jahr-2026-zr-94475552.html" },
  ],
  DK: [{ set: "sightings", text: "The Danish Defence received just under 200 reports of objects in the air from 22 September to 6 October 2025. It says that many were probably not drones, and that in several cases the evidence points to drones.", url: "https://www.forsvaret.dk/globalassets/fko---forsvaret/dokumenter/publikationer/-final-resume-af-evaluering-af-droneindsats-3.-juni-2026.pdf-.pdf" }],
};

const s = (n: number, one: string, many = `${one}s`) => `${n === 0 ? "no" : n} ${n === 1 ? one : many}`;
const dayText = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const cap = (x: string) => x[0].toUpperCase() + x.slice(1);
export const daysAgo = (d: string, today: string) => {
  const n = Math.round((Date.parse(today) - Date.parse(d)) / 86_400_000);
  return n === 0 ? "today" : n === 1 ? "yesterday" : `${n} days ago`;
};

/** The answer that a number gives, as a sentence, with what it can and cannot tell. */
export function answer(events: Event[], o: { one: string; many?: string; where: string; days: number; period: string; even: string; today: string }): string {
  const { now, before } = count(events, o.today, o.days, o.even);
  const first = `${cap(s(now, o.one, o.many))} ${o.where} in the past ${o.period}`;
  if (before === undefined) return `${first}. Earlier periods cannot be compared, because the source covered fewer events before ${dayText(o.even)}.`;
  const than = `, against ${before} in the ${o.period} before`;
  if (now === before) return `${first}, the same as in the ${o.period} before.`;
  return `${first}${than}.${now + before < FEW ? " That is too few to call a trend." : ""}`;
}

/** Map squares with poor GPS on one day, and those where it was at least half of the aircraft. */
export const squares = (day: Record<string, [number, number]>, codes: string[]): [number, number] =>
  codes.reduce<[number, number]>(([a, b], c) => [a + (day[c]?.[0] ?? 0), b + (day[c]?.[1] ?? 0)], [0, 0]);

/** The first thing a country's page says. */
export function lead(p: Place, sets: { airspace: EventSet; sightings: EventSet }, stories: Pick<Story, "title" | "t" | "w">[], today: string): string {
  if (p.id === "UA") return "Ukraine is at war, so nothing there counts as an incursion. This page shows the most serious events, jamming and cyber attacks.";
  const name = p.long;
  if (!p.listed) {
    const top = [...stories].sort((a, b) => b.w - a.w || b.t - a.t)[0];
    if (!top) return `No event of high impact in ${name} in this site's sources for the past 30 days.`;
    return `${cap(s(stories.length, "event"))} of high impact in ${name} in the past 30 days. The most serious was ${daysAgo(new Date(top.t * 60_000).toISOString().slice(0, 10), today)}: ${top.title}${/[.…]$/.test(top.title) ? "" : "."}`;
  }
  const here = (e: Event) => e.c.some((c) => p.c.includes(c));
  const crossed = sets.airspace.events.filter((e) => !e.open && e.k === "drone" && here(e));
  const reports = sets.sightings.events.filter(here);
  const seen = count(reports, today, 365, sets.sightings.even).now;
  if (!count(crossed, today, 365, sets.airspace.even).now)
    return `No confirmed drone incursion into ${name} is on the public list for the past 12 months. ${seen ? `There ${seen === 1 ? "is" : "are"} ${s(seen, "report")} of drones seen, but none is known to have crossed the border.` : reports.length ? `The latest report of drones seen in this source is from ${dayText(reports[0].d)}.` : "This source has no report of drones seen there."}`;
  return `${answer(crossed, { one: "confirmed drone incursion", where: `into ${name}`, days: 365, period: "12 months", even: sets.airspace.even, today })} The latest was ${daysAgo(crossed[0].d, today)}.`;
}

/** What is different from the 30 days before, only where the source covered both evenly. */
export function changes(codes: string[], sets: EventSet[], jam: Jamming | undefined, today: string): string[] {
  const out: string[] = [];
  for (const set of sets) {
    const { now, before } = count(set.events.filter((e) => !e.open && e.c.some((c) => codes.includes(c))), today, 30, set.even);
    if (before === undefined || (!now && !before)) continue;
    out.push(`${set.name}: ${now} in the past 30 days, ${before} in the 30 days before.${now + before < FEW ? " Too few to call a trend." : ""}`);
  }
  const days = Object.keys(jam?.days ?? {}).sort();
  const [last, week] = [days.at(-1), days.length && shift(days.at(-1)!, -7)];
  if (last && week && jam!.days[week]) out.push(`GPS jamming: ${squares(jam!.days[last], codes)[0]} map squares on the latest day, ${squares(jam!.days[week], codes)[0]} a week earlier.`);
  return out;
}

export interface Nights { from: string; to: string; PL: Tally; RO: Tally }
interface Tally { cases: number; hits: number; chance: number; hours: number }
/** Whether incursions come with heavy attacks next door, in plain words. Below FEW cases it does not say. */
export function withAttacks(n: Nights, c: "PL" | "RO", name: string): { says: string; how: string } {
  const t = n[c];
  const by = Math.round(t.cases * t.chance);
  const where = c === "PL" ? "western Ukraine" : "the Odesa region";
  return {
    says: t.cases < FEW ? `Only ${t.cases} incursions into ${name} since ${n.from.slice(0, 4)}. That is too few to test.`
      : `Incursions into ${name} come mostly with heavy attacks next door`.replace("come mostly", t.hits / t.cases > 0.5 ? "come mostly" : "come more often than chance") + `: ${t.hits} of ${t.cases} since ${n.from.slice(0, 4)} fell on or next to one of the heaviest nights in ${where}. By chance it would be about ${by}.`,
    how: `Heavy means the tenth of nights with the most hours under air raid alert there: ${t.hours} hours or more. ${t.cases < 20 ? `${t.cases} cases are few, so one or two more would change the share. ` : ""}It does not prove a cause: the same drones that cross the border also set off alerts. Covers ${n.from} to ${n.to}.`,
  };
}
