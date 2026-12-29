/** The Today screen: the few stories that matter most, short enough to read in a minute. What to pick is in shared/brief.ts. */
import { BRIEF_DAYS, news, pickBrief, sentences, type Story, sumUp, SURE } from "../../shared/brief.ts";
import { type Ahead, ahead, current, type Decision, decisionText, related, STAGES, THEMES_OF } from "../../shared/decisions.ts";
import { SUBJECTS, type Tender } from "../../shared/tenders.ts";
import { h, link } from "./dom.ts";
import { getJson, version } from "./store.ts";

export let stories: Story[] = [];
let byRef = new Map<string, Story>();
export let decisions: Decision[] = [];
let dates: Ahead[] = [];
let tenders: { readAt: string; list: Tender[] } | undefined;
export async function readStories() {
  const more = await getJson<{ decisions: Decision[]; ahead: Ahead[]; tenders?: typeof tenders }>(`decisions.${version}.json`).catch(() => ({ decisions: [], ahead: [], tenders: undefined }));
  const today = new Date().toISOString().slice(0, 10);
  decisions = current(more.decisions, today);
  dates = ahead(more.ahead, today);
  tenders = more.tenders && { ...more.tenders, list: more.tenders.list.filter((t) => !t.closes || t.closes >= today) };
  stories = await getJson<Story[]>(`stories.${version}.json`);
  byRef = new Map(stories.flatMap((s) => s.refs.map((r) => [`${r.l}/${r.i}`, s] as const)));
}
/** The story that an item of the map belongs to. */
export const storyOf = (l: string, i: number) => byRef.get(`${l}/${i}`);
export const storyByKey = (key: string) => stories.find((s) => s.keys.includes(key));

// ---------- what this reader has seen ----------
const KEY = "odins-eye:seen";
/** A reload soon after is the same visit: what was new stays marked. */
const VISIT = 30 * 60_000;
interface Seen { /** Reports known at the start of this visit. */ before?: string[]; /** When this visit last showed the brief. */ at: number; now: string[]; since?: number }
let seen: Seen | undefined;
function readSeen(): Seen {
  if (seen) return seen;
  let old: Seen | undefined;
  try { old = JSON.parse(localStorage.getItem(KEY) ?? "null") ?? undefined; } catch {}
  return (seen = !old ? { at: 0, now: [] } : Date.now() - old.at < VISIT ? old : { before: old.now, since: old.at, at: 0, now: old.now });
}
/** Only what was on screen counts as seen: the site opens on the map. */
export function keepSeen(what: "stories" | "decisions") {
  if (!stories.length) return;
  const s = readSeen();
  s.at = Date.now();
  // Only what the data still holds: older marks are of no use.
  const rest = s.now.filter((k) => k.startsWith("d:") === (what === "stories"));
  s.now = [...rest, ...(what === "stories" ? stories.flatMap((x) => x.keys) : decisions.map((x) => `d:${x.id}`))];
  try { localStorage.setItem(KEY, JSON.stringify(s)); } catch {}
}

const day = (t: number) => {
  const ms = t * 60_000;
  const days = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(new Date(ms).toISOString().slice(0, 10))) / 86_400_000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : `${days} days ago`;
};
/** How sure it is, in the same words and shape everywhere. */
export const sureLine = (s: Story) => h("p", { class: `sure ${s.sure}`, title: SURE[s.sure].means }, h("i", { "aria-hidden": true }), h("b", {}, SURE[s.sure].name), `: ${s.by}`);
const regions = new Intl.DisplayNames("en", { type: "region" });
export const placeOf = (s: Story) => (s.c ? regions.of(s.c) : "At sea");

export interface Doors { open(s: Story): void; play(list: Story[]): void; copy(text: string): void; decisions(): void }
export function drawToday(doors: Doors) {
  const top = pickBrief(stories);
  const { before, since } = readSeen();
  const known = before && new Set(before);
  const fresh = top.filter((s) => news(s, known)).length;
  const box = document.getElementById("today")!;
  const item = (s: Story) => {
    const n = news(s, known);
    const more = h("details", {}, h("summary", {}, "More"),
      s.what && sentences(s.what, 1) !== s.what && h("p", {}, s.what.slice(sentences(s.what, 1).length).trim()),
      sentences(s.why, 1) !== s.why && h("p", {}, h("b", {}, "Also: "), s.why.slice(sentences(s.why, 1).length).trim()),
      s.watch && h("p", {}, h("b", {}, "What to watch: "), s.watch),
      s.sources.length > 0 && h("p", { class: "src-line" }, "Sources: ", ...s.sources.flatMap((x, k) => [k ? ", " : "", x.u ? link(x.u, x.n) : x.n])));
    return h("li", {},
      h("button", { class: "story", onclick: () => doors.open(s) }, h("h3", {}, s.title)),
      h("p", { class: "meta" }, n && h("em", {}, n === "new" ? "New" : `${n} new ${n === 1 ? "report" : "reports"}`), `${placeOf(s)}, ${day(s.t)}`),
      s.what && h("p", {}, sentences(s.what, 1)),
      h("p", {}, h("b", {}, "Why it matters: "), sentences(s.why, 1), s.auto && h("small", {}, " Automatic text.")),
      sureLine(s),
      ...related(s, decisions).slice(0, 1).map((x) => h("p", { class: "rel" }, h("b", {}, "Decision on the same subject: "), h("button", { class: "row-link", onclick: () => showDecision(x.id) }, x.title), ` (${STAGES[x.stage].name.toLowerCase()})`)),
      more);
  };
  box.replaceChildren(
    h("h2", {}, "Today"),
    h("p", { class: "sum" }, sumUp(stories)),
    h("p", { class: "meta" }, known ? (fresh ? `${fresh} of ${top.length} ${fresh === 1 ? "has" : "have"} news since your last visit, ${ago(since!)}.` : `Nothing new here since your last visit, ${ago(since!)}.`) : `The most important stories of the past ${BRIEF_DAYS} days, by consequence.`),
    ...(top.length ? [
      h("button", { class: "go", onclick: () => doors.play(top) }, "Play today's brief"),
      h("ol", { class: "stories" }, ...top.map(item)),
    ] : [h("p", { class: "empty" }, "Nothing important today. That is a good answer too.")]),
    ...(decisions.length ? [h("h2", { class: "next only-phone" }, "Latest decision"),
      h("p", { class: "only-phone" }, h("button", { class: "row-link", onclick: () => showDecision(decisions[0].id) }, decisions[0].title), ` ${STAGES[decisions[0].stage].name}.`),
      h("p", { class: "only-phone" }, h("button", { class: "plain wide", onclick: doors.decisions }, "All decisions, tenders and dates"))] : []),
  );
  document.getElementById("decisions")!.replaceChildren(...decisionList(known, doors));
}
let theme = "";
let showDecision: (id: string) => void = () => {};
const dayOf = (d: string, year = false) => new Date(d).toLocaleDateString("en-GB", { day: "numeric", month: "short", ...(year && { year: "numeric" }), timeZone: "UTC" });
const when = (x: Ahead) => !x.to ? dayOf(x.d, true) : x.d.slice(0, 7) === x.to.slice(0, 7) ? `${Number(x.d.slice(8))} to ${dayOf(x.to, true)}` : `${dayOf(x.d)} to ${dayOf(x.to, true)}`;
/** One decision: the title and why it matters, the rest on request. */
export const decisionItem = (x: Decision, doors: Pick<Doors, "copy">, fresh = false) => h("li", { "data-d": x.id },
  h("h3", {}, x.title),
  h("p", { class: "meta" }, fresh && h("em", {}, "New"), `${x.who}, ${dayOf(x.d, !!x.keep)}`),
  h("p", {}, sentences(x.why, 1)),
  h("p", { class: "stage", title: STAGES[x.stage].means }, h("b", {}, STAGES[x.stage].name), `. ${STAGES[x.stage].means}`),
  h("details", {}, h("summary", {}, "More"),
    h("p", {}, h("b", {}, "The facts: "), x.what),
    sentences(x.why, 1) !== x.why && h("p", {}, h("b", {}, "Also: "), x.why.slice(sentences(x.why, 1).length).trim()),
    h("p", { class: "src-line" }, x.sources.length > 1 ? "Sources: " : "One source: ", ...x.sources.flatMap((s, k) => [k ? ", " : "", link(s.u, s.n)])),
    h("div", { class: "acts" }, h("button", { class: "plain", onclick: () => doors.copy(decisionText(x)) }, "Copy as brief"))));
function decisionList(known: Set<string> | undefined, doors: Doors): Node[] {
  if (!decisions.length && !dates.length) return [];
  const box = h("div", { class: "decisions" });
  const draw = (all: boolean) => {
    const list = decisions.filter((x) => !theme || x.themes.includes(theme as keyof typeof THEMES_OF));
    const chips = Object.entries(THEMES_OF).filter(([k]) => decisions.some((x) => x.themes.includes(k as keyof typeof THEMES_OF)));
    const pick = (t: string) => () => { theme = t; draw(false); };
    box.replaceChildren(
      h("div", { class: "chips", role: "group", "aria-label": "Theme" }, h("button", { "aria-pressed": String(!theme), onclick: pick("") }, "All"), ...chips.map(([k, name]) => h("button", { "aria-pressed": String(k === theme), onclick: pick(k) }, name))),
      h("ol", { class: "stories" }, ...(all ? list : list.slice(0, 5)).map((x) => decisionItem(x, doors, !!known && !known.has(`d:${x.id}`)))),
      ...(!all && list.length > 5 ? [h("button", { class: "plain wide", onclick: () => draw(true) }, `Show all ${list.length}`)] : []),
    );
  };
  draw(false);
  showDecision = (id) => {
    doors.decisions();
    theme = "";
    draw(true);
    const li = box.querySelector<HTMLElement>(`[data-d="${id}"]`)!;
    li.querySelector("details")!.open = true;
    li.tabIndex = -1;
    li.focus({ preventScroll: true });
    li.scrollIntoView({ block: "start" });
  };
  const list = h("ol", { class: "ahead" });
  const drawDates = (all: boolean) => list.replaceChildren(...dates.slice(0, all ? undefined : 4).map((x) => h("li", {},
    h("time", {}, when(x)), h("div", {}, link(x.u, x.title), h("p", {}, x.note)))));
  drawDates(false);
  return [
    h("h2", {}, "Decisions"),
    h("p", { class: "meta" }, "What governments, the EU and NATO decide on defence, and how far each has come. Picked by hand, not a complete list."),
    box,
    ...tenderList(),
    ...(dates.length ? [h("h2", { class: "next" }, "Dates ahead"), list,
      h("div", { class: "acts" },
        dates.length > 4 && h("button", { class: "plain", onclick: (e: Event) => { drawDates(true); (e.currentTarget as HTMLElement).remove(); } }, `Show all ${dates.length} dates`),
        h("a", { class: "plain", href: new URL("data/dates.ics", location.href).href.replace(/^https?:/, "webcal:") }, "Subscribe in your calendar")),
      h("p", { class: "prov" }, "The calendar adds new dates by itself. Check with the organiser before you travel.")] : []),
  ];
}
const country = (iso3: string) => ISO3[iso3] ?? iso3;
/** TED names countries by three letters. */
const ISO3: Record<string, string> = {
  AUT: "Austria", BEL: "Belgium", BGR: "Bulgaria", CHE: "Switzerland", CYP: "Cyprus", CZE: "Czechia", DEU: "Germany", DNK: "Denmark", ESP: "Spain", EST: "Estonia",
  FIN: "Finland", FRA: "France", GRC: "Greece", HRV: "Croatia", HUN: "Hungary", IRL: "Ireland", ISL: "Iceland", ITA: "Italy", LTU: "Lithuania", LUX: "Luxembourg",
  LVA: "Latvia", MLT: "Malta", NLD: "Netherlands", NOR: "Norway", POL: "Poland", PRT: "Portugal", ROU: "Romania", SVK: "Slovakia", SVN: "Slovenia", SWE: "Sweden",
};
function deadline(t: Tender) {
  if (!t.closes) return "Question to the market, no bids yet";
  const left = Math.round((Date.parse(t.closes) - Date.parse(new Date().toISOString().slice(0, 10))) / 86_400_000);
  return `${t.early ? "Answers" : t.first ? "Requests to take part" : "Bids"} due ${dayOf(t.closes, true)} (${left < 1 ? "today" : left === 1 ? "tomorrow" : `in ${left} days`})`;
}
function tenderList(): Node[] {
  if (!tenders?.list.length) return [];
  const all = tenders.list;
  const list = h("ol", { class: "tenders" });
  const more = h("button", { class: "plain wide", onclick: () => { fill(all); more.remove(); } }, `Show all ${all.length} tenders`);
  const fill = (some: Tender[]) => list.replaceChildren(...some.map((t) => h("li", {},
    h("h3", {}, link(`https://ted.europa.eu/en/notice/-/detail/${t.id}`, t.title)),
    h("p", { class: "meta" }, `${country(t.country)}, ${SUBJECTS[t.subject].toLowerCase()}`),
    h("p", {}, h("b", {}, deadline(t)), t.value && `. Estimated at ${t.value}`),
    h("p", { class: "meta" }, t.own ? `${t.buyer}: ${t.own}` : t.buyer))));
  fill(all.slice(0, 5));
  return [
    h("h2", { class: "next" }, "Open tenders"),
    h("p", { class: "meta" }, `Public tenders in Europe for counter-drone, radar, electronic warfare and command systems, soonest deadline first. Picked by fixed rules from TED, the EU's tender site, ${ago(Date.parse(tenders.readAt))}. Smaller and classified purchases are usually not published there.`),
    list, ...(all.length > 5 ? [more] : []),
  ];
}
const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60_000);
  return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};
