/** Counting events over time: the records behind the Statistics page and the sums it shows. No DOM and no network here. */
export interface Event {
  /** Day, as YYYY-MM-DD. */
  d: string;
  /** Where: ISO codes of countries, or names of seas. An event that touched several counts once in each. */
  c: string[];
  /** Kind, a key of the set's `kinds`. */
  k: string;
  /** What happened. */
  t: string;
  /** Source. */
  u?: string;
  /** Who did it, as an ISO code, when an authority or most reports say so. */
  by?: string;
  /** Not counted: reported but not confirmed. */
  open?: true;
  /** Number of reports about it, when more than one. */
  n?: number;
}
export interface EventSet {
  id: string;
  name: string;
  /** What one event is, in the plural. */
  unit: string;
  /** Kind by its name in the plural. */
  kinds: Record<string, string>;
  place: "country" | "sea";
  /** From this day on, the source covers events evenly enough to compare periods. */
  even: string;
  /** What is counted, and what is not. */
  about: string;
  source: { name: string; url: string; terms: string };
  /** The last day that the list was checked for new events, for lists kept by hand. */
  checked?: string;
  events: Event[];
}
export interface HistoryFile {
  generatedAt: string;
  sets: EventSet[];
}

const DAY = 86_400_000;
export const PERIODS: { days: number; name: string }[] = [
  { days: 30, name: "30 days" },
  { days: 183, name: "6 months" },
  { days: 365, name: "12 months" },
];
export const shift = (day: string, by: number) => new Date(Date.parse(day) + by * DAY).toISOString().slice(0, 10);

/** The counted events of one place ("" is everywhere) and kind ("" is all). */
export const choose = (set: EventSet, place: string, kind: string) =>
  set.events.filter((e) => !e.open && (!place || e.c.includes(place)) && (!kind || e.k === kind));

/** How many fell in the `days` up to and including today, and in the same length of time before that. */
export function count(events: Event[], today: string, days: number, even: string): { now: number; before?: number } {
  const from = shift(today, -days);
  const earlier = shift(from, -days);
  return {
    now: events.filter((e) => e.d > from && e.d <= today).length,
    // Thin coverage would make any comparison look like a rise.
    before: earlier >= even ? events.filter((e) => e.d > earlier && e.d <= from).length : undefined,
  };
}

/** Counts per calendar month, oldest first, ending with the month of `today`. */
export function months(events: Event[], today: string, n: number): { m: string; n: number }[] {
  const per = new Map<string, number>();
  for (const e of events) per.set(e.d.slice(0, 7), (per.get(e.d.slice(0, 7)) ?? 0) + 1);
  const [y, m] = today.split("-").map(Number);
  return Array.from({ length: n }, (_, i) => {
    const key = new Date(Date.UTC(y, m - n + i, 1)).toISOString().slice(0, 7);
    return { m: key, n: per.get(key) ?? 0 };
  });
}

/** Places by number of events in the period, most first. */
export function ranking(events: Event[], today: string, days: number): [string, number][] {
  const from = shift(today, -days);
  const per = new Map<string, number>();
  for (const e of events) if (e.d > from && e.d <= today) for (const c of e.c) per.set(c, (per.get(c) ?? 0) + 1);
  return [...per].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Below this many events, a pattern can be chance. */
export const FEW = 10;
/** The middle number of days between one event and the next, or undefined when there are too few to say. */
export function typicalGap(events: Event[]): number | undefined {
  const days = [...new Set(events.map((e) => e.d))].sort();
  if (days.length < FEW) return undefined;
  const gaps = days.slice(1).map((d, i) => (Date.parse(d) - Date.parse(days[i])) / DAY).sort((a, b) => a - b);
  return gaps[Math.floor(gaps.length / 2)];
}
