/** The Today screen: the few stories that matter most, short enough to read in a minute. What to pick is in shared/brief.ts. */
import { BRIEF_DAYS, news, pickBrief, sentences, type Story, sumUp, SURE } from "../../shared/brief.ts";
import { h, link } from "./dom.ts";
import { getJson, version } from "./store.ts";

export let stories: Story[] = [];
let byRef = new Map<string, Story>();
export async function readStories() {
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
function keepSeen() {
  const s = readSeen();
  s.at = Date.now();
  // Only what the data still holds: older marks are of no use.
  s.now = stories.flatMap((x) => x.keys);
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

export interface Doors { open(s: Story): void; play(list: Story[]): void }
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
  );
  keepSeen();
}
const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60_000);
  return m < 60 ? `${m} min ago` : m < 48 * 60 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} days ago`;
};
