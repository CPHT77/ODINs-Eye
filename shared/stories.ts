/**
 * Which events tell the same story, so that Play shows it once: ten headlines on one attack, a killing reported from two
 * towns, ships hit again and again in one strait. Works on what the items say themselves, by fixed rules.
 */
export interface Told { l: string; /** Minutes. */ t: number; at: [number, number]; p: Record<string, any> }

const DAY = 1440;
/** Words that half of all war headlines share say nothing about which story it is. */
const COMMON = new Set("the and for with from near over into after before amid says say said reports report reported reportedly claims claim least more than two three four five seven killed kills kill dead injured injuring wounded strike strikes struck attack attacks attacked hits hit airstrike israel israeli russia russian ukraine ukrainian iran iranian war army military news state cyberattack cyber attack systems incident hack hacked data breach breaches government service services company national ministry since december november january country people off out its his her their that this has have was were are been one all new latest live day days week across".split(" "));
const words = (p: Told["p"]) =>
  new Set(
    String(p.title ?? "").replace(/^[^:]{0,40}\b(live|latest)\b[^:]{0,10}:/i, "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
      .split(/[^a-z0-9]+/).map((w) => w.replace(/(?<=\w{3})s$/, "")).filter((w) => w.length > 2 && !COMMON.has(w) && !COMMON.has(`${w}s`)),
  );

type Kind = "sea" | "downed" | "land" | "cyber" | "jamming" | "drone" | "own";
function kindOf({ l, p }: Told): Kind {
  const title = String(p.title ?? "");
  if (l === "major-cyber-attacks") return "cyber";
  if (l === "gps-jamming") return "jamming";
  if (l === "drone-incidents") return "drone";
  if (l === "merchant-ship-attacks") return "sea";
  if (l === "navarea-military-warnings") return /gnss/i.test(title) ? "own" : "sea";
  if (l === "power-outages") return "land";
  if (l !== "conflict-events") return "own";
  if (/\b(downs?|downed|shoots? down|shot down)\b/i.test(title)) return "downed";
  return /tanker|vessel|\bships?\b|seafarer/i.test(title) || p.label === "naval" || p.label === "mine" ? "sea" : "land";
}

type Read = Told & { kind: Kind; words: Set<string>; country?: string };
const readAll = (all: Told[]): Read[] => all.map((e) => ({ ...e, kind: kindOf(e), words: words(e.p), country: e.p.extra?.country }));
/** Whether two reports tell of the same thing. */
const same = (a: Read, b: Read) => {
  const days = Math.abs(a.t - b.t) / DAY;
  const far = Math.hypot(a.at[0] - b.at[0], a.at[1] - b.at[1]);
  if (a.kind === b.kind) {
    // Attacks on ships in one strait are one story for as long as they go on.
    if (a.kind === "sea" && far < 1.9 && days < 7) return true;
    // Jamming is measured in squares of half a degree: one transmitter fills dozens of them.
    if (a.kind === "jamming") return far < 8 && days < 4;
    // "Moldova (place not given)" may well be the same drone as the one in a named town.
    if (a.kind === "drone") return days < 14 && (far < 0.7 || (a.country === b.country && /not given/.test(`${a.p.title}${b.p.title}${a.p.extra?.place}${b.p.extra?.place}`)));
    // A country's cyber attacks all sit in the middle of it, so there the place says nothing.
    if (a.kind !== "cyber" && far < 0.7 && days < 4) return true;
  }
  // Two places, one story. Headlines only: the titles of the other layers are names of places and ships.
  if (days > 5 || a.kind !== b.kind || a.l !== b.l || !/^(conflict-events|major-cyber-attacks)$/.test(a.l)) return false;
  const shared = [...a.words].filter((w) => b.words.has(w)).length;
  return shared >= 3 && shared > Math.min(a.words.size, b.words.size) / 2;
};
/** Gives every event the number of its story. */
export function stories(all: Told[]): number[] {
  const list = readAll(all);
  const parent = list.map((_, i) => i);
  const root = (i: number): number => (parent[i] === i ? i : (parent[i] = root(parent[i])));
  for (let i = 0; i < list.length; i++) for (let k = i + 1; k < list.length; k++) if (same(list[i], list[k])) parent[root(k)] = root(i);
  return list.map((_, i) => root(i));
}

/** Days after its first report in which another report can still be about the same event. */
const SPAN = 3;
/**
 * For counting: gives every report the number of its event. A story can go on for weeks, such as the attacks on ships in
 * one strait, but each attack counts. So here a report joins an event only within a few days of the event's first report,
 * and two ships on the list of attacked ships are two events. A headline about an attack on a listed ship adds none.
 */
export function incidents(all: Told[]): number[] {
  const list = readAll(all);
  const ship = (e: Read) => e.l === "merchant-ship-attacks";
  const order = list.map((_, i) => i).sort((a, b) => Number(ship(list[b])) - Number(ship(list[a])) || list[a].t - list[b].t);
  const groups: number[][] = [];
  const out: number[] = [];
  for (const i of order) {
    const e = list[i];
    const g = ship(e) ? -1 : groups.findIndex((g) => Math.abs(e.t - list[g[0]].t) <= SPAN * DAY && g.some((k) => same(list[k], e)));
    if (g < 0) groups.push([i]);
    else groups[g].push(i);
    out[i] = g < 0 ? groups.length - 1 : g;
  }
  return out;
}
