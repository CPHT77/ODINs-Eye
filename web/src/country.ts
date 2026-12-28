/** One country's page on the Statistics screen: the answer first, then the numbers behind it. */
import nights from "../../collector/history/attack-nights.json";
import type { Story } from "../../shared/brief.ts";
import { answer, changes, daysAgo, lead, type Jamming, OFFICIAL, type Targets, squares, withAttacks } from "../../shared/country.ts";
import { POWER } from "../../shared/decisions.ts";
import { count, type Event, type EventSet, PERIODS, ranking } from "../../shared/history.ts";
import { isIn, type Place, PLACES } from "../../shared/places.ts";
import { h, link } from "./dom.ts";

const names = new Intl.DisplayNames("en", { type: "region" });
export const nameOf = (c: string) => names.of(c) ?? c;
export interface Extras {
  jamming?: Jamming;
  targets?: Targets;
  stories: Story[];
  open(s: Story): void;
  /** Decisions about this place, ready to show. */
  decisions(p: Place): Node[];
  /** Shows the place on the map. */
  map(p: Place): void;
  /** Shows every number of a set, for one country or with "" for all. */
  all(set: string, c: string): void;
}
const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export function countryPage(p: Place, sets: EventSet[], today: string, x: Extras, choose: (c: string) => void): (Node | false | undefined)[] {
  const name = p.long;
  const only = p.c.length === 1 ? p.c[0] : "";
  const has = (codes: string[]) => codes.some((c) => p.c.includes(c));
  const set = (id: string) => sets.find((s) => s.id === id)!;
  const [airspace, sightings, cyber] = [set("airspace"), set("sightings"), set("cyber")];
  const here = (s: EventSet) => s.events.filter((e) => !e.open && has(e.c));
  const crossed = here(airspace);
  const row = (label: string, mark: string, s: EventSet, events: Event[]) => h("tr", {},
    h("th", { scope: "row" }, h("i", { class: `sq ${mark}`, "aria-hidden": true }), label),
    ...PERIODS.map((p) => h("td", {}, String(count(events, today, p.days, s.even).now), p.days > 30 && s.even > new Date(Date.parse(today) - p.days * 86_400_000).toISOString().slice(0, 10) && h("sup", {}, "*"))));
  const kinds = Object.entries(airspace.kinds).filter(([k]) => crossed.some((e) => e.k === k));
  const near = x.stories.filter((s) => isIn(p, s.c, s.at) && s.t > Date.parse(today) / 60_000 - 30 * 1440);
  const listed = [...crossed.slice(0, 5).map((e) => ({ e, sure: "Confirmed" })), ...here(sightings).slice(0, 5).map((e) => ({ e, sure: "Not confirmed" }))].sort((a, b) => b.e.d.localeCompare(a.e.d));
  const attacks = here(cyber);
  const vital = attacks.filter((e) => e.k !== "all" && e.k !== "other");
  const days = Object.entries(x.jamming?.days ?? {}).sort(([a], [b]) => a.localeCompare(b));
  const last = days.at(-1);
  const [poor, half] = last ? squares(last[1], p.c) : [0, 0];
  const top = Math.max(1, ...days.map(([, d]) => squares(d, p.c)[0]));
  const more = changes(p.c, [...(p.listed ? [airspace] : []), cyber], x.jamming, today);
  /** Whose incursions can be tested against attacks next door; Romania has no page of its own. */
  const neighbour = p.id === "PL" ? "PL" : p.id === "eu" ? "RO" : undefined;
  const war = p.id === "UA";
  const decided = x.decisions(p);
  const power = POWER[only];
  const named = p.c.flatMap((c) => (x.targets?.[c] ? [{ c, ...x.targets[c] }] : [])).sort((a, b) => b.last.localeCompare(a.last)).slice(0, 5);
  const ships = set("ships");
  const atSea = ships.events.filter((e) => !e.open && e.c.some((c) => p.seas?.names.includes(c)));
  const part = (s: EventSet, events: Event[]) => ranking(events, today, 365).filter(([c]) => p.c.includes(c)).slice(0, 6).map(([c, n]) => `${nameOf(c)} ${n}`).join(", ");
  const split = only ? [] : ([["Confirmed incursions", p.listed ? part(airspace, crossed) : ""], ["Drones seen, not confirmed", part(sightings, here(sightings))], ["Major cyber attacks", part(cyber, attacks)]] as const).filter(([, t]) => t);
  const worst = last && !only ? p.c.map((c) => [c, last[1][c]?.[0] ?? 0] as const).filter(([, n]) => n).sort((a, b) => b[1] - a[1]).slice(0, 4) : [];
  const serious = [...near].sort((a, b) => b.w - a.w || b.t - a.t).slice(0, 5);
  return [
    h("div", { class: "chips", role: "group", "aria-label": "Country or region" }, ...PLACES.map((f) => h("button", { "data-k": `f${f.id}`, "aria-pressed": String(f === p), onclick: () => choose(f.id) }, f.name))),
    h("p", { class: "st-answer" }, lead(p, { airspace, sightings }, near, today)),
    h("div", { class: "acts" }, h("button", { class: "plain", onclick: () => x.map(p) }, `Show ${name} on the map`)),

    h("h3", {}, "Most serious, past 30 days"),
    serious.length ? h("ol", { class: "st-list" }, ...serious.map((s) => h("li", {}, h("time", {}, daysAgo(new Date(s.t * 60_000).toISOString().slice(0, 10), today)), h("button", { class: "row-link", onclick: () => x.open(s) }, s.title)))) : h("p", { class: "empty" }, `Nothing of high impact reported in ${name}.`),

    decided.length > 0 && h("h3", {}, "Decisions"),
    decided.length > 0 && h("ol", { class: "stories" }, ...decided),
    power && h("h3", {}, "Who decides on defence purchases"),
    power && h("ol", { class: "steps" }, ...power.steps.map((t) => h("li", {}, t))),
    power && h("p", {}, power.note),
    power && h("p", { class: "prov" }, "In short, and rules change. Sources: ", ...power.sources.flatMap((s, k) => [k ? ", " : "", link(s.u, s.n)])),

    !war && h("h3", {}, "Drones and airspace"),
    !war && h("table", { class: "st-table st-two" },
      h("thead", {}, h("tr", {}, h("td"), ...PERIODS.map((p) => h("th", { scope: "col" }, p.name)))),
      h("tbody", {},
        ...(!p.listed ? [] : kinds.length ? kinds : [["drone", "Drones"] as [string, string]]).map(([k, label]) => row(`${label}, crossed the border`, "full", airspace, crossed.filter((e) => e.k === k))),
        row("Drones seen, not confirmed", "", sightings, here(sightings)),
        p.seas && row(`Attacks on ships, ${p.seas.names.length > 1 ? "in its seas" : `in the ${p.seas.names[0]}`}`, "full", ships, atSea))),
    war && h("h3", {}, "Attacks on ships"),
    war && h("p", {}, answer(atSea, { one: "attack on a ship", many: "attacks on ships", where: "in the Black Sea", days: 30, period: "30 days", even: ships.even, today })),
    p.seas && p.seas.names.length > 1 && h("p", { class: "prov" }, `Its seas: ${p.seas.names.map((n) => n.replace(/^(?=Red|Persian|Arabian|Gulf)/, "the ")).join(", ")}.`),
    !p.listed && !war && h("p", { class: "prov" }, "The list of drones that crossed a border covers the countries near Russia and Ukraine, so there is no such count here."),
    !war && h("p", { class: "prov" }, `* Reports of drones seen are complete only since ${day(sightings.even)}, so earlier months look quieter than they were. A report does not prove that there was a drone.`),
    ...p.c.filter((c) => only || !PLACES.some((q) => q.id === c)).flatMap((c) => OFFICIAL[c] ?? []).map((o) => h("p", { class: "official" }, h("b", {}, "Official count: "), o.text, " ", link(o.url, "Source"))),
    ["DK", "DE"].includes(only) && h("p", { class: "prov" }, `${name} publishes no open list of incidents, so confirmed cases may be missing here.`),
    !war && h("button", { class: "plain", onclick: () => x.all(p.listed && crossed.length ? "airspace" : "sightings", only) }, only ? "By month and as a list" : "By month and country"),

    split.length > 0 && h("h3", {}, "By country, past 12 months"),
    split.length > 0 && h("ul", { class: "st-facts" }, ...split.map(([t, list]) => h("li", {}, h("b", {}, `${t}: `), list))),

    named.length > 0 && h("h3", {}, "Influence operations"),
    named.length > 0 && h("p", { class: "prov" }, "Campaigns that public reports of the past year name as aimed here. Collected by machine, so a report may be missing or misread."),
    named.length > 0 && h("ol", { class: "st-list" }, ...named.map((n) => h("li", {}, h("time", {}, day(n.last)), h("span", {}, only ? n.names : `${nameOf(n.c)}: ${n.names}`, n.u && h("small", {}, link(n.u, "Latest report")))))),

    neighbour && h("h3", {}, "Do they follow attacks on Ukraine?"),
    ...(neighbour ? [h("p", {}, withAttacks(nights, neighbour, nameOf(neighbour)).says), h("p", { class: "prov" }, withAttacks(nights, neighbour, nameOf(neighbour)).how, " Alerts: ", link("https://github.com/Vadimkin/ukrainian-air-raid-sirens-dataset", "Ukrainian air raid sirens dataset"), ".")] : []),

    h("h3", {}, "GPS jamming"),
    last ? h("p", {}, poor ? `On ${day(last[0])}, at least a tenth of passing aircraft had poor GPS in ${poor} map ${poor === 1 ? "square" : "squares"} over ${name}${half ? `. In ${half} of them it was at least half` : ""}.${worst.length > 1 ? ` Most of them: ${worst.map(([c, n]) => `${nameOf(c)} ${n}`).join(", ")}.` : ""}` : `No map square over ${name} had notable jamming on ${day(last[0])}.`) : h("p", { class: "empty" }, "No figures yet."),
    days.length >= 7 && h("div", { class: "days", role: "img", "aria-label": `Squares per day, ${days.slice(-60).map(([d, v]) => `${d}: ${squares(v, p.c)[0]}`).join(", ")}` }, ...days.slice(-60).map(([d, v]) => {
      const bar = h("i", { title: `${day(d)}: ${squares(v, p.c)[0]}` });
      bar.style.height = `${(squares(v, p.c)[0] / top) * 100}%`;
      return bar;
    })),
    war && h("p", { class: "prov" }, "Ukraine's airspace is closed to airliners, so hardly any aircraft pass to measure it. The real jamming there is far heavier than this figure."),
    h("p", { class: "prov" }, `A square is half a degree wide, roughly 30 by 55 km here. ${days.length < 7 ? `This site has kept daily figures since ${day(days[0]?.[0] ?? today)}. A chart appears after a week.` : `Kept daily since ${day(days[0][0])}.`}`),

    h("h3", {}, "Major cyber attacks"),
    h("p", {}, attacks.length ? `${answer(attacks, { one: "major attack", where: only ? `with ${name} named first` : `on ${name}`, days: 365, period: "12 months", even: cyber.even, today })} ${vital.length ? `${vital.length} of the ${attacks.length} on record hit infrastructure, government, health or telecom.` : "None on record hit infrastructure, government, health or telecom."}` : only ? `None on record with ${name} named first.` : `None on record in ${name}.`),
    vital.length > 0 && h("ol", { class: "st-list" }, ...vital.slice(0, 3).map((e) => h("li", {}, h("time", {}, day(e.d)), h("span", {}, e.t, h("small", {}, cyber.kinds[e.k], e.u && " · ", e.u && link(e.u, "Source")))))),

    !war && h("h3", {}, "Latest drone and airspace reports"),
    !war && (listed.length ? h("ol", { class: "st-list" }, ...listed.slice(0, 6).map(({ e, sure }) => h("li", {}, h("time", {}, day(e.d)), h("span", {}, e.t, h("small", {}, h("i", { class: `sq ${sure === "Confirmed" ? "full" : ""}`, "aria-hidden": true }), sure, e.u && " · ", e.u && link(e.u, "Source")))))) : h("p", { class: "empty" }, "None.")),

    h("h3", {}, "What changed"),
    more.length ? h("ul", { class: "st-facts" }, ...more.map((t) => h("li", {}, t))) : h("p", { class: "empty" }, "Nothing that can be compared fairly yet."),
  ];
}
