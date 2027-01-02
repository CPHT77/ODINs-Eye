/**
 * The brief: every story of the past weeks with what happened, why it matters and how sure that is, and the few that
 * matter most today. The build writes the stories, the browser ranks them, because rank depends on the time of reading.
 */
import { impactThen } from "./impact.ts";
import { type Note, NOTES, type Sure } from "./notes.ts";

export interface Source { n: string; u?: string }
export interface Story {
  /** Marks of its reports, newest first. A link to a story and the memory of what a reader has seen use these. */
  keys: string[];
  title: string;
  short: string;
  /** Facts. Only stories read by hand have them; otherwise the title is all that is known. */
  what?: string;
  why: string;
  watch?: string;
  /** The text comes from a rule, not from somebody who read the reports. */
  auto?: true;
  sure: Sure;
  by: string;
  sources: Source[];
  /** Country code, unless at sea. */
  c?: string;
  at: [number, number];
  /** Times of the newest and the oldest report, in minutes. */
  t: number;
  t0: number;
  /** How grave it is, before place and age count. */
  w: number;
  /** Its items, newest first. */
  refs: { l: string; i: number }[];
}
export interface Report { l: string; i: number; t: number; at: [number, number]; c?: string; key: string; p: Record<string, any> }

export const SURE: Record<Sure, { name: string; means: string }> = {
  authority: { name: "Confirmed by an authority", means: "An authority or the organisation that was hit has confirmed it." },
  several: { name: "Reported by several sources", means: "Different outlets report it in their own words. They may still build on the same first report." },
  one: { name: "Reported by one source", means: "Only one source so far, so treat it with care." },
  claim: { name: "Claimed by one side", means: "It rests on a statement by a party to the conflict." },
  measured: { name: "Measured", means: "It comes from measurements, not from a report. The cause is an interpretation." },
};

const host = (u?: string) => { try { return new URL(u!).hostname.replace(/^(www|en|edition|live|amp)\./, ""); } catch { return ""; } };
const NAMES: Record<string, string> = {
  "aljazeera.com": "Al Jazeera", "bbc.co.uk": "BBC", "theguardian.com": "The Guardian", "washingtontimes.com": "Washington Times", "middleeasteye.net": "Middle East Eye", "mehrnews.com": "Mehr News (Iranian state media)",
  "kyivindependent.com": "Kyiv Independent", "npr.org": "NPR", "reuters.com": "Reuters", "euronews.com": "Euronews", "bleepingcomputer.com": "BleepingComputer", "aa.com.tr": "Anadolu", "channelnewsasia.com": "CNA", "pravda.com.ua": "Ukrainska Pravda",
  "droneincidents.com": "DroneLedger", "gpsjam.org": "gpsjam.org", "arabnews.com": "Arab News", "bloomberg.com": "Bloomberg", "al-monitor.com": "Al-Monitor", "usnews.com": "US News",
};
const outlet = (r: Report): string => NAMES[host(r.p.url)] ?? r.p.extra?.outlet ?? r.p.extra?.reported_by ?? (host(r.p.url) || "the source");
/** Sites that carry the same headline carry the same report. */
const headline = (r: Report) => String(r.p.title ?? "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** Different outlets with headlines of their own. */
function independent(rs: Report[]): Report[] {
  const seen = new Set<string>();
  return rs.filter((r) => {
    const [a, b] = [`o:${outlet(r)}`, `h:${headline(r)}`];
    const twin = seen.has(a) || seen.has(b);
    seen.add(a).add(b);
    return !twin;
  });
}
const CLAIM = /\b(claims?|says? it|army says|navy says|irgc|idf says|reportedly|reports? say)\b|state media/i;

/** How sure a story is, by what its reports say of themselves. When in doubt, less sure. */
export function sureness(rs: Report[]): { sure: Sure; by: string } {
  const first = rs[0];
  if (first.l === "gps-jamming") return { sure: "measured", by: "GPS quality sent by passing aircraft, one day" };
  if (/^(navarea|navigation)-/.test(first.l)) return { sure: "authority", by: "an official warning to ships" };
  if (first.l === "power-outages") return { sure: "authority", by: "the grid operator's published schedule" };
  const ship = rs.find((r) => r.l === "merchant-ship-attacks" && /officials confirmed|UKMTO/i.test(String(r.p.extra?.weapon)));
  if (ship) return { sure: "authority", by: /UKMTO/i.test(ship.p.extra.weapon) ? "the British maritime agency UKMTO" : "officials" };
  const apart = independent(rs);
  // The list of cyber attacks names every outlet it read.
  const named = String(first.p.extra?.reported_by ?? "").split(/;\s*/).filter(Boolean).length;
  if (named >= 2 && !CLAIM.test(String(first.p.title))) return { sure: "several", by: `${named} outlets` };
  if (apart.length >= 2 && !apart.every((r) => CLAIM.test(`${r.p.title} ${r.p.extra?.outlet}`))) return { sure: "several", by: `${apart.length} outlets with their own headlines` };
  if (CLAIM.test(`${first.p.title} ${first.p.extra?.outlet}`)) return { sure: "claim", by: outlet(first) };
  return { sure: "one", by: outlet(first) };
}

/** NATO and EU countries outside the war, where an incident is more than another day of it. */
const ALLIED = new Set("DK SE NO FI EE LV LT PL DE NL BE LU FR GB IE ES PT IT AT CZ SK HU SI HR RO BG GR IS CY MT TR CH".split(" "));
const LEADER = /\b(commander|chief|leader|general)\b.*\bkill|\bkill\w*\b.*\b(commander|chief|leader|general)\b/i;
/** How grave a story is, 0 to 100, from what it is about. */
export function weight(rs: Report[]): number {
  const of = (r: Report): number => {
    const title = String(r.p.title ?? "");
    const x = r.p.extra ?? {};
    switch (r.l) {
      case "drone-incidents": return ALLIED.has(r.c ?? "") ? (/missile/i.test(title) ? 85 : /conflict/i.test(x.latest_kind) ? 62 : 48) : 40;
      case "conflict-events": return LEADER.test(title) ? 66 : /power|energy|refiner|pipeline|nuclear|tanker|vessel|\bships?\b/i.test(title) ? 54 : /missile/i.test(`${title} ${r.p.label}`) ? 52 : 45;
      case "merchant-ship-attacks": return 50;
      case "major-cyber-attacks": return (r.p.value >= 5 ? 56 : 46) + (/state/i.test(String(r.p.label)) ? 6 : 0);
      case "power-outages": return 48;
      // It is measured every day in the same places. Near Denmark it would be news.
      case "gps-jamming": return 20;
      default: return 44;
    }
  };
  // A claim by one side weighs less than something that others saw.
  return Math.round(Math.max(...rs.map(of)) - (sureness(rs).sure === "claim" ? 6 : 0) + Math.min(12, 4 * Math.log2(independent(rs).length)));
}

const noteFor = (rs: Report[]): Note | undefined =>
  NOTES.find((n) => rs.some((r) => {
    const day = new Date(r.t * 60_000).toISOString().slice(0, 10);
    return (!n.layer || r.l === n.layer) && day >= n.from && day <= n.to && n.match.test(String(r.p.title));
  }) && new Date(rs[0].t * 60_000 - 3 * 86_400_000).toISOString().slice(0, 10) <= n.to);

export function makeStory(reports: Report[]): Story {
  // A schedule or a measurement is newest on most days, but a report says more about what happened.
  const rs = [...reports].sort((a, b) => b.t - a.t);
  const lead = rs.find((r) => r.l !== "power-outages" && !CLAIM.test(String(r.p.title))) ?? rs[0];
  const note = noteFor(rs);
  const rated = impactThen(lead.l, lead.p);
  const words = String(lead.p.title);
  const place = lead.p.extra?.where ?? lead.p.extra?.sea;
  const title = lead.l === "merchant-ship-attacks" ? `${rs.length > 1 ? `${rs.length} ships attacked` : `Ship attacked: ${words}`}${place ? `, ${place}` : ""}` : lead.l === "power-outages" ? `Power rationed in ${words}: ${lead.p.label}` : words;
  const apart = independent([lead, ...rs.filter((r) => r !== lead)]);
  return {
    keys: rs.map((r) => r.key),
    title: note?.title ?? title,
    short: note?.short ?? title,
    // The list of cyber attacks describes each one itself.
    ...((note || lead.p.extra?.what_happened) && { what: note?.what ?? `${String(lead.p.extra.what_happened).replace(/[.\s]+$/, "")}.` }),
    why: note?.why ?? rated.why,
    watch: note?.watch ?? rated.watch,
    ...(!note && { auto: true as const }),
    ...(note ? { sure: note.sure, by: note.by } : sureness([lead, ...rs.filter((r) => r !== lead)])),
    sources: [...(note?.sources ?? []), ...apart.filter((r) => r.p.url && !note?.sources.some((s) => host(s.u) === host(r.p.url))).sort((a, b) => Number(host(b.p.url) in NAMES) - Number(host(a.p.url) in NAMES)).map((r) => ({ n: outlet(r).split(";")[0], u: String(r.p.url) }))].slice(0, 6),
    c: lead.c ?? rs.find((r) => r.c)?.c,
    at: lead.at,
    t: rs[0].t,
    t0: rs.at(-1)!.t,
    w: note?.w ?? weight(rs),
    refs: [lead, ...rs.filter((r) => r !== lead)].map((r) => ({ l: r.l, i: r.i })),
  };
}

// ---------- in the browser ----------
/** The regions that come first, in order: a story there needs less to make the brief. */
const NEAR: { name: string; plus: number; c: string[]; box?: [number, number, number, number]; /** Few reports reach the site from there, so silence says nothing. */ thin?: true }[] = [
  { name: "Denmark", plus: 32, c: ["DK"], box: [7, 54.4, 13, 58] },
  { name: "the Baltic region", plus: 26, c: ["SE", "NO", "FI", "EE", "LV", "LT"], box: [9, 53.6, 30.5, 66] },
  { name: "Poland", plus: 26, c: ["PL"] },
  { name: "Germany", plus: 22, c: ["DE"] },
  { name: "Ukraine", plus: 12, c: ["UA"] },
  { name: "the Arctic", plus: 20, c: ["GL", "IS", "FO", "SJ"], box: [-75, 62, 60, 85], thin: true },
];
export function regionOf(s: Pick<Story, "c" | "at">) {
  // Only things at sea go by position: on land the country decides.
  return NEAR.find((r) => (s.c ? r.c.includes(s.c) : r.box && s.at[0] >= r.box[0] && s.at[0] <= r.box[2] && s.at[1] >= r.box[1] && s.at[1] <= r.box[3]));
}
const DAY = 1440;
export const BRIEF_DAYS = 7;
const MOST = 5;
/** Below this, a story is not worth a place even on a quiet day. */
const BAR = 48;
export const rankOf = (s: Story, now: number) => s.w + (regionOf(s)?.plus ?? (ALLIED.has(s.c ?? "") ? 6 : 0)) - ((now - s.t) / DAY) * 5;
/** Rationed power after a strike on the grid is part of that story, not a second one. */
function apart(all: Story[], now: number): Story[] {
  const strikes = all.filter((s) => s.refs[0].l !== "power-outages" && /power|energy|grid/i.test(`${s.title} ${s.what ?? ""}`) && now - s.t <= 4 * DAY);
  return all.filter((s) => s.refs[0].l !== "power-outages" || !strikes.some((x) => x.c === s.c));
}
/** The stories worth a minute today: at most five, by consequence. `now` in minutes. */
export function pickBrief(all: Story[], now = Date.now() / 60_000): Story[] {
  return apart(all, now).filter((s) => s.t <= now && now - s.t <= BRIEF_DAYS * DAY && rankOf(s, now) >= BAR).sort((a, b) => rankOf(b, now) - rankOf(a, now)).slice(0, MOST);
}
/** The first `n` sentences. */
export const sentences = (x: string, n: number) => (x.match(/[^.!?]+(?:[.!?](?!\s|$)[^.!?]*)*[.!?]+(?=\s|$)/g) ?? [x]).slice(0, n).join("").trim();
const list = (x: string[], and = "and") => (x.length < 2 ? (x[0] ?? "") : `${x.slice(0, -1).join(", ")} ${and} ${x.at(-1)}`);
/** The situation in the regions that come first, in a sentence or two. */
export function sumUp(all: Story[], now = Date.now() / 60_000): string {
  const week = all.filter((s) => s.t <= now && now - s.t <= BRIEF_DAYS * DAY);
  // An event this grave belongs here wherever it happens.
  const own = apart(week, now).filter((s) => (regionOf(s) || s.w >= 90) && rankOf(s, now) >= BAR).sort((a, b) => rankOf(b, now) - rankOf(a, now));
  const quiet = NEAR.filter((r) => !r.thin && !week.some((s) => regionOf(s) === r)).map((r) => r.name);
  const none = quiet.length ? ` ${own.length ? "Nothing" : "This week, nothing"} high-impact was reported in ${list(quiet, "or")}.` : "";
  if (!own.length) return none ? none.trim() : "Nothing important happened in these regions this week.";
  // A whole headline does not fit into the sentence. It is only used when there is nothing else.
  const brief = own.filter((s) => s.short.length <= 70);
  return `The past week brought ${list((brief.length ? brief : own).slice(0, 3).map((s) => s.short))}.${none}`;
}
/** What is new in a story for somebody who has seen these reports before. */
export function news(s: Story, seen: Set<string> | undefined): "new" | number {
  if (!seen) return 0;
  const n = s.keys.filter((k) => !seen.has(k)).length;
  return n === s.keys.length ? "new" : n;
}
/** A story as text to paste into a message. */
export function asText(s: Story, link: string, now = Date.now()): string {
  const day = new Date(s.t0 * 60_000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const what = s.what ? sentences(s.what, 2) : `First reported on ${day}.`;
  return [
    s.title, "",
    `${what} ${sentences(s.why, 1)}`, "",
    `How sure: ${SURE[s.sure].name.toLowerCase()} (${s.by}).${s.auto ? " The assessment is automatic." : ""}`,
    ...(s.sources.length ? ["Sources:", ...s.sources.slice(0, 3).map((x) => `${x.n}: ${x.u}`)] : []),
    link, `As of ${new Date(now).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" })} UTC`,
  ].join("\n");
}
