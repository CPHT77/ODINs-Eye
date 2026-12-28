/** The Statistics page: how often something happened, where, and whether that is changing. Sums are in shared/history.ts. */
import { choose, count, type Event, type EventSet, FEW, type HistoryFile, months, PERIODS, ranking, shift, typicalGap } from "../../shared/history.ts";
import { answer, type Jamming, OFFICIAL, type Targets } from "../../shared/country.ts";
import { placeById } from "../../shared/places.ts";
import { countryPage, type Extras } from "./country.ts";
import { getJson } from "./store.ts";
import type { Preset } from "./themes.ts";

const $ = (id: string) => document.getElementById(id)!;
/** Builds an element. Text always goes in as text, never as HTML. */
function el(tag: string, props: Record<string, any> = {}, ...kids: (Node | string | false | undefined)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  e.append(...kids.filter((k): k is Node | string => !!k));
  return e;
}
const link = (url: string, text: string) => el("a", { href: url, target: "_blank", rel: "noopener noreferrer" }, text);
const day = (d: string) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = (m: string, style: "short" | "long" = "long") => new Date(`${m}-01`).toLocaleDateString("en-GB", { month: style, year: "numeric", timeZone: "UTC" });
const regions = new Intl.DisplayNames("en", { type: "region" });
const placeName = (set: EventSet, c: string) => (set.place === "country" ? (regions.of(c) ?? c) : c);
const todayUtc = () => new Date().toISOString().slice(0, 10);

let sets: EventSet[] | undefined;
let jamming: Jamming | undefined;
let targets: Targets | undefined;
let loading: Promise<void> | undefined;
const pick = { set: "airspace", place: "PL", kind: "drone", days: 365, /** The country whose page shows, or "" for all numbers. */ page: "DK" };
let extras: Omit<Extras, "jamming" | "targets" | "all">;

function load() {
  loading ??= (async () => {
    const [file, log, jam, named] = await Promise.all([
      getJson<HistoryFile>("history.json", true),
      getJson<{ since: string; reports?: unknown[]; names: Record<string, string>; events: Event[] }>("log.json", true).catch(() => undefined),
      getJson<Jamming>("jamming.json", true).catch(() => undefined),
      getJson<Targets>("targets.json", true).catch(() => undefined),
    ]);
    jamming = jam;
    targets = named;
    sets = file.sets;
    if (log) sets.push({
      id: "log", name: "All high-impact events", unit: "events", kinds: log.names, place: "country", even: log.since,
      about: `Every event this site has rated high since ${day(log.since)}, when it began to keep them. Several reports about one event count once. Most sources forget events after days or weeks, so this record becomes useful with time. Events at sea have no country.`,
      source: { name: "ODIN's EYE", url: "https://github.com/CPHT77/ODINs-Eye", terms: "those of each source" },
      events: log.events,
    });
  })().catch((e) => {
    loading = undefined;
    throw e;
  });
  return loading;
}

/** A short answer on the dashboard, with the way in. */
export async function drawTeaser(open: () => void, view?: Preset) {
  try {
    await load();
  } catch {
    return;
  }
  const set = sets!.find((s) => s.id === "airspace")!;
  const all = choose(set, "", "drone");
  const own = view?.countries;
  const events = own ? all.filter((e) => e.c.some((c) => own.includes(c))) : all;
  const box = $("stats-teaser");
  // Ukraine is at war, so nothing there counts as an incursion.
  if (own && !events.length) return void (box.hidden = true);
  box.replaceChildren(
    el("h2", {}, own ? `Drone incursions ${view!.region}` : "Drone incursions, all countries"),
    el("div", { class: "st-mini" }, ...PERIODS.map((p) => el("div", {}, el("b", {}, String(count(events, todayUtc(), p.days, set.even).now)), el("span", {}, p.name)))),
    el("button", { class: "plain", onclick: open }, "Open the numbers"),
  );
  box.hidden = false;
}

export async function drawStats(more: typeof extras) {
  extras = more;
  const body = $("stats-body");
  try {
    await load();
  } catch {
    body.replaceChildren(el("p", { class: "empty" }, "The statistics could not be loaded. Check the connection and open this page again."));
    return;
  }
  draw(body);
}

const select = (label: string, value: string, options: [string, string][], change: (v: string) => void) =>
  el("label", {}, el("span", {}, label), el("select", { onchange: (e: any) => change(e.target.value) },
    ...options.map(([v, name]) => el("option", { value: v, selected: v === value }, name))));

function draw(body: HTMLElement) {
  const set = sets!.find((s) => s.id === pick.set)!;
  const today = todayUtc();
  const again = (change: Partial<typeof pick>) => () => {
    const focus = (document.activeElement as HTMLElement)?.dataset.k;
    Object.assign(pick, change);
    draw(body);
    if (focus) body.querySelector<HTMLElement>(`[data-k="${focus}"]`)?.focus();
  };
  const modes = el("div", { class: "modes", role: "group", "aria-label": "Show" },
    el("button", { "data-k": "mc", "aria-pressed": String(!!pick.page), onclick: again({ page: pick.page || "DK" }) }, "By place"),
    el("button", { "data-k": "ma", "aria-pressed": String(!pick.page), onclick: again({ page: "" }) }, "All numbers"));
  if (pick.page) {
    const parts = countryPage(placeById(pick.page), sets!, today, {
      ...extras, jamming, targets,
      all: (set, place) => { again({ page: "", set, place, kind: "" })(); $("stats").scrollTop = 0; },
    }, (c) => again({ page: c })());
    const strip = body.querySelector(".chips")?.scrollLeft ?? 0;
    body.replaceChildren(modes, ...parts.filter((p): p is Node => !!p));
    body.querySelector(".chips")!.scrollLeft = strip;
    return;
  }
  const places = [...new Set(set.events.flatMap((e) => e.c))].map((c): [string, string] => [c, placeName(set, c)]).sort((a, b) => a[1].localeCompare(b[1]));
  if (!places.some(([c]) => c === pick.place)) pick.place = "";
  const kinds = Object.entries(set.kinds).filter(([k]) => set.events.some((e) => e.k === k));
  if (!kinds.some(([k]) => k === pick.kind)) pick.kind = "";

  const events = choose(set, pick.place, pick.kind);
  const where = pick.place ? placeName(set, pick.place) : set.place === "country" ? "all countries" : "all seas";
  const kindName = pick.kind && kinds.length > 1 ? set.kinds[pick.kind] : "";
  const period = PERIODS.find((p) => p.days === pick.days)!;
  const from = shift(today, -pick.days);
  const inPeriod = events.filter((e) => e.d > from && e.d <= today);

  const tiles = el("div", { class: "st-tiles", role: "group", "aria-label": "Period" }, ...PERIODS.map((p) => {
    const { now, before } = count(events, today, p.days, set.even);
    return el("button", { "data-k": `p${p.days}`, "aria-pressed": String(p.days === pick.days), onclick: again({ days: p.days }) },
      el("span", {}, `Past ${p.name}`), el("b", {}, String(now)),
      el("small", {}, before === undefined ? "Too little data to compare" : `${before} in the ${p.name} before`));
  }));

  const bars = months(events, today, 24);
  const ranked = ranking(choose(set, "", pick.kind), today, pick.days);
  const open = set.events.filter((e) => e.open && e.d > from && (!pick.place || e.c.includes(pick.place)) && (!pick.kind || e.k === pick.kind));
  const official = set.id === "airspace" && (!pick.kind || pick.kind === "drone") ? (OFFICIAL[pick.place] ?? []) : [];

  const parts = [
    modes,
    el("div", { class: "st-tools" },
      select("Events", set.id, sets!.map((s) => [s.id, s.name]), (v) => again({ set: v, kind: v === "airspace" ? "drone" : "" })()),
      select(set.place === "country" ? "Country" : "Sea", pick.place, [["", set.place === "country" ? "All countries" : "All seas"], ...places], (v) => again({ place: v })()),
      kinds.length > 1 && select("Type", pick.kind, [["", "All types"], ...kinds], (v) => again({ kind: v })())),
    el("h3", { class: "st-title" }, `${set.name}, ${where}${kindName ? `: ${kindName.toLowerCase()}` : ""}`),
    el("p", { class: "st-answer" }, answer(events, { one: set.unit.replace(/s$/, ""), many: set.unit, where: pick.place ? `${set.place === "sea" ? "in the" : "in"} ${where}` : `across ${where}`, days: pick.days, period: period.name, even: set.even, today })),
    tiles,
    el("div", { class: "st-cols" },
      el("div", {},
        el("h3", {}, "By month, past two years"),
        chart(bars, set),
        el("h3", {}, "Patterns"),
        el("ul", { class: "st-facts" }, ...facts(set, events, inPeriod, bars, today).map((f) => el("li", {}, f))),
        kinds.length > 1 && byKind(set, kinds, today)),
      el("div", {},
        el("h3", {}, `${set.place === "country" ? "Countries" : "Seas"}, past ${period.name}`),
        ranked.length ? el("div", { class: "st-rank" }, ...ranked.slice(0, 12).map(([c, n]) => {
          const bar = el("i");
          bar.style.width = `${(n / ranked[0][1]) * 100}%`;
          return el("button", { "data-k": `c${c}`, "aria-pressed": String(c === pick.place), onclick: again({ place: c === pick.place ? "" : c }) },
            el("span", {}, placeName(set, c)), el("span", {}, String(n)), bar);
        })) : el("p", { class: "empty" }, "None in this period."),
        el("h3", {}, "About these numbers"),
        el("p", { class: "prov" }, set.about),
        ...official.map((o) => el("p", { class: "prov" }, o.text, " ", link(o.url, "Source"))),
        el("p", { class: "prov" }, "Source: ", link(set.source.url, set.source.name), `. Terms: ${set.source.terms}.`, set.checked ? ` List checked ${day(set.checked)}.` : "")),
    ),
    el("h3", {}, `Events, past ${period.name}`),
    list(set, inPeriod, "None in this period."),
    open.length > 0 && el("h3", {}, "Reported, not counted"),
    open.length > 0 && el("p", { class: "prov" }, "Nobody has confirmed yet that a border was crossed."),
    open.length > 0 && list(set, open, ""),
    el("button", { class: "plain", onclick: () => download(set, events) }, `Download all ${events.length} as CSV`),
  ];
  body.replaceChildren(...parts.filter((p) => p !== false));
}

function list(set: EventSet, events: Event[], none: string) {
  if (!events.length) return el("p", { class: "empty" }, none);
  const row = (e: Event) => el("li", {}, el("time", {}, day(e.d)), el("span", {}, e.t,
    el("small", {}, [e.c.map((c) => placeName(set, c)).join(", "), Object.keys(set.kinds).length > 1 && set.kinds[e.k], e.by && `from ${placeName(set, e.by)}`, e.n && `${e.n} reports`].filter(Boolean).join(" · "), e.u ? " · " : "", e.u ? link(e.u, "Source") : "")));
  const box = el("ol", { class: "st-list" }, ...events.slice(0, 20).map(row));
  if (events.length <= 20) return box;
  const more = el("button", { class: "plain", onclick: () => { more.remove(); box.append(...events.slice(20).map(row)); } }, `Show all ${events.length}`);
  return el("div", {}, box, more);
}

function byKind(set: EventSet, kinds: [string, string][], today: string) {
  const rows = kinds.map(([k, name]) => {
    const of = choose(set, pick.place, k);
    return el("tr", {}, el("th", { scope: "row" }, name), ...PERIODS.map((p) => el("td", {}, String(count(of, today, p.days, set.even).now))));
  });
  return el("table", { class: "st-table" }, el("caption", {}, "By type"),
    el("thead", {}, el("tr", {}, el("td"), ...PERIODS.map((p) => el("th", { scope: "col" }, p.name)))), el("tbody", {}, ...rows));
}

/** What the numbers show, in words, and when they are too few to show anything. */
function facts(set: EventSet, events: Event[], inPeriod: Event[], bars: { m: string; n: number }[], today: string): string[] {
  const out: string[] = [];
  const past = events.filter((e) => e.d <= today);
  if (!past.length) return ["Nothing recorded here."];
  const ago = Math.round((Date.parse(today) - Date.parse(past[0].d)) / 86_400_000);
  out.push(`The latest was ${ago === 0 ? "today" : ago === 1 ? "yesterday" : `${ago} days ago`}, on ${day(past[0].d)}.`);
  const top = bars.reduce((a, b) => (b.n > a.n ? b : a));
  const year = past.filter((e) => e.d > shift(today, -365));
  if (year.length < FEW) {
    out.push(`${year.length === 0 ? "None" : `Only ${year.length}`} in the past 12 months. That is too few to call a pattern: one or two events more would change the picture.`);
    return out;
  }
  const evenly = set.even <= shift(today, -365);
  if (!evenly) out.push(`The source covered fewer events before ${day(set.even)}, so a rise since then says little.`);
  if (evenly && bars.filter((b) => b.n === top.n).length === 1) out.push(`The busiest month was ${month(top.m)}, with ${top.n}.`);
  const gap = evenly && typicalGap(year);
  if (gap) out.push(`In the past 12 months, the usual time from one day with ${set.unit} to the next was ${gap} ${gap === 1 ? "day" : "days"}.`);
  const half = count(events, today, 183, set.even);
  if (half.before !== undefined && half.before >= FEW) {
    const change = Math.round(((half.now - half.before) / half.before) * 100);
    out.push(Math.abs(change) < 15 ? "The past 6 months are about level with the 6 months before." : `The past 6 months had ${Math.abs(change)}% ${change > 0 ? "more" : "fewer"} than the 6 months before.`);
  }
  const known = inPeriod.filter((e) => e.by);
  if (known.length >= FEW) {
    const by = new Map<string, number>();
    for (const e of known) by.set(e.by!, (by.get(e.by!) ?? 0) + 1);
    const [who, n] = [...by].sort((a, b) => b[1] - a[1])[0];
    out.push(`${n} of the ${inPeriod.length} in the chosen period are attributed to ${placeName(set, who)}${inPeriod.length > known.length ? `, and ${inPeriod.length - known.length} to nobody` : ""}.`);
  }
  return out;
}

const NS = "http://www.w3.org/2000/svg";
function svg(tag: string, props: Record<string, string | number>, text?: string) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(props)) e.setAttribute(k, String(v));
  if (text !== undefined) e.textContent = text;
  return e;
}
/** Columns per month. Months that the source covers thinly are paler. */
function chart(bars: { m: string; n: number }[], set: EventSet) {
  const [W, H, L, B, T] = [600, 200, 30, 24, 18];
  const max = Math.max(...bars.map((b) => b.n), 1);
  const step = max <= 4 ? 1 : max <= 10 ? 2 : max <= 20 ? 5 : max <= 50 ? 10 : max <= 100 ? 25 : Math.ceil(max / 4 / 50) * 50;
  const top = Math.ceil(max / step) * step;
  const y = (n: number) => T + (1 - n / top) * (H - T - B);
  const slot = (W - L) / bars.length;
  const root = svg("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": `Per month, from ${month(bars[0].m)} to ${month(bars.at(-1)!.m)}. The table below the chart has every number.` });
  for (let n = 0; n <= top; n += step) root.append(svg("line", { x1: L, x2: W, y1: y(n), y2: y(n), class: "grid" }), svg("text", { x: L - 8, y: y(n) + 4, "text-anchor": "end" }, String(n)));
  const thin = (m: string) => m < set.even.slice(0, 7);
  const tip = el("div", { class: "st-tip", hidden: true });
  const box = el("div", { class: "st-chart" }, root, tip);
  const peak = bars.findIndex((b) => b.n === max);
  bars.forEach((b, i) => {
    const x = L + i * slot;
    const w = Math.min(slot - 4, 18);
    const cx = x + slot / 2;
    const h = H - B - y(b.n);
    const r = Math.min(4, h);
    if (b.n) root.append(svg("path", { class: thin(b.m) ? "bar thin" : "bar", d: `M${cx - w / 2} ${H - B}v${-(h - r)}q0 ${-r} ${r} ${-r}h${w - 2 * r}q${r} 0 ${r} ${r}v${h - r}z` }));
    if (b.n && i === peak) root.append(svg("text", { x: cx, y: y(b.n) - 5, "text-anchor": "middle", class: "peak" }, String(b.n)));
    if (b.m.endsWith("-01") || i === 0 || b.m.endsWith("-07")) root.append(svg("text", { x: cx, y: H - 6, "text-anchor": i === 0 ? "start" : "middle" }, i === 0 && bars[1].m.endsWith("-01") ? "" : month(b.m, "short")));
    const hit = svg("rect", { x, y: 0, width: slot, height: H - B, fill: "transparent" });
    hit.addEventListener("pointerenter", () => {
      tip.textContent = `${month(b.m)}: ${b.n}${thin(b.m) ? " (thin coverage)" : ""}${i === bars.length - 1 ? " so far" : ""}`;
      tip.style.left = `${Math.min(Math.max((cx / W) * 100, 14), 86)}%`;
      tip.hidden = false;
    });
    root.append(hit);
  });
  root.addEventListener("pointerleave", () => (tip.hidden = true));
  const numbers = el("details", { class: "st-numbers" }, el("summary", {}, "Show as a table"),
    el("table", { class: "st-table" }, el("tbody", {}, ...[...bars].reverse().map((b) => el("tr", {}, el("th", { scope: "row" }, month(b.m)), el("td", {}, `${b.n}${thin(b.m) ? " (thin coverage)" : ""}`))))));
  return el("div", {}, box, bars.some((b) => thin(b.m)) && el("p", { class: "prov st-key" }, el("i"), `Before ${day(set.even)} the source covered fewer events`), numbers);
}

function download(set: EventSet, events: Event[]) {
  // A leading = or + would run as a formula in a spreadsheet.
  const cell = (s: string) => `"${(/^[=+\-@\t]/.test(s) ? `'${s}` : s).replaceAll('"', '""')}"`;
  const lines = events.map((e) => [e.d, e.c.map((c) => placeName(set, c)).join("; "), set.kinds[e.k] ?? e.k, e.by ? placeName(set, e.by) : "", e.t, e.u ?? set.source.url].map(cell).join(","));
  const a = el("a", { href: URL.createObjectURL(new Blob([`\ufeffdate,place,type,attributed_to,what,source\n${lines.join("\n")}\n`], { type: "text/csv" })), download: `odins-eye-${set.id}${pick.place ? `-${pick.place.toLowerCase().replaceAll(" ", "-")}` : ""}.csv` }) as HTMLAnchorElement;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
