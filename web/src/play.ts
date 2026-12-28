/** Play: flies from one recent event to the next. Knows nothing of the page; main.ts gives it what it needs. */
import type * as maplibregl from "maplibre-gl";

export interface Event { l: string; i: number; t: number; p: number; at: [number, number]; /** Number of the story it tells (shared/stories.ts). */ s?: number; /** Country. */ c?: string }
/** A stop stands for its whole story: `more` counts the other reports of it in the same period. */
export type Stop = Event & { more: number };
/** `of` counts the stories that would qualify, `list` holds those that are played. */
export interface Round { list: Stop[]; hours: number; of: number }

/** Hours, tried in turn until there is enough to see, when the visitor has not chosen a time frame. */
const WINDOWS = [1, 6, 24, 72, 168, 720];
const ENOUGH = 5;
const MOST = 25;
/** The high-impact events of the past `hours`, one per story; without `hours`, of the shortest window with enough. */
export function pickRound(all: Event[], hours = 0, now = Date.now()): Round {
  if (!hours) {
    let round = pickRound(all, WINDOWS[0], now);
    for (const w of WINDOWS.slice(1)) {
      if (round.list.length >= ENOUGH) break;
      const longer = pickRound(all, w, now);
      // Looking further back for nothing would only make the window sound longer than what is shown.
      if (longer.list.length > round.list.length) round = longer;
    }
    return round;
  }
  const minute = now / 60_000;
  const stops: Stop[] = [];
  for (const e of all.filter((e) => e.p === 3 && e.t <= minute && e.t > minute - hours * 60).sort((a, b) => b.t - a.t)) {
    // Midnight or noon sharp is a date without a time of day: fine for "the past day", a false claim for "the past hour".
    if (hours < 24 && e.t % 720 === 0) continue;
    // The newest report tells the story. Live feeds carry no story number: there, one place within a day is one story.
    const same = stops.find((o) => (e.s !== undefined || o.s !== undefined ? o.s === e.s : Math.abs(o.t - e.t) < 1440 && Math.hypot(o.at[0] - e.at[0], o.at[1] - e.at[1]) < 0.7));
    if (same) same.more++;
    else stops.push({ ...e, more: 0 });
  }
  // Each layer gives its newest in turn, so that the war news does not crowd out the rest.
  const perLayer = new Map<string, Stop[]>();
  for (const e of stops) perLayer.set(e.l, [...(perLayer.get(e.l) ?? []), e]);
  const list: Stop[] = [];
  for (let k = 0; list.length < Math.min(MOST, stops.length); k++)
    for (const l of perLayer.values()) if (l[k] && list.length < MOST) list.push(l[k]);
  return { list: list.sort((a, b) => b.t - a.t), hours, of: stops.length };
}

export interface Stage {
  map: maplibregl.Map;
  round(): Round;
  /** Opens the event's card; false when it could not be shown. */
  open(e: Stop): Promise<boolean>;
  close(): void;
  /** Where to look for this event, and from how near. */
  view(e: Stop): Promise<{ at: [number, number]; zoom: number }>;
  /** Pixels to move the event up, where the card covers the lower part of the map. */
  lift(): number;
  still(): boolean;
  tell(s: { on: boolean; paused: boolean; k: number; of: number; hours: number; part: number }): void;
  /** Says that a round is cut short. */
  more(played: number, of: number): void;
  /** The round is over. */
  done(shown: number): void;
  none(): void;
}
const FAR = 1.9;
export const NEAR = 5.6;
const SHOW_MS = 10_000;

export function createPlayer(s: Stage) {
  /** Goes up with every start and stop, so that an older run ends itself. */
  let run = 0;
  let paused = false;
  let skip = false;
  let stale = false;
  let home: { center: maplibregl.LngLat; zoom: number } | undefined;
  let now = { on: false, paused: false, k: 0, of: 0, hours: 1, part: 0 };
  const tell = (x: Partial<typeof now>) => s.tell((now = { ...now, paused, ...x }));

  const move = (go: () => void, ms: number) =>
    new Promise<void>((done) => {
      const end = () => { clearTimeout(timer); s.map.off("moveend", end); done(); };
      const timer = setTimeout(end, ms + 1500);
      s.map.once("moveend", end);
      go();
    });
  async function fly({ at, zoom }: { at: [number, number]; zoom: number }) {
    const { map } = s;
    const offset: [number, number] = [0, -s.lift()];
    if (s.still()) return void map.jumpTo({ center: at, zoom });
    const me = run;
    if (map.getZoom() > FAR + 0.3) await move(() => map.easeTo({ zoom: FAR, duration: 1300 }), 1300);
    if (me !== run) return;
    await move(() => map.easeTo({ center: at, zoom: FAR, duration: 1700 }), 1700);
    if (me !== run) return;
    await move(() => map.easeTo({ center: at, zoom, offset, duration: 1900 }), 1900);
  }
  /** Counts only the time that is not paused. */
  const hold = (me: number) =>
    new Promise<void>((done) => {
      let spent = 0;
      let last = performance.now();
      const tick = () => {
        const at = performance.now();
        // A long gap means that the page was in the background.
        if (!paused) spent += Math.min(at - last, 250);
        last = at;
        if (me !== run || skip || spent >= SHOW_MS) return done();
        tell({ part: spent / SHOW_MS });
        setTimeout(tick, 60);
      };
      tick();
    });

  async function start() {
    if (now.on) return;
    const me = ++run;
    paused = skip = false;
    home = { center: s.map.getCenter(), zoom: s.map.getZoom() };
    while (me === run) {
      stale = false;
      const { list, hours, of } = s.round();
      if (!list.length) {
        stop();
        return s.none();
      }
      if (of > list.length) s.more(list.length, of);
      let shown = 0;
      for (let k = 0; k < list.length && me === run && !stale; k++) {
        skip = false;
        s.close();
        tell({ on: true, k, of: list.length, hours, part: 0 });
        const view = await s.view(list[k]);
        if (me !== run || stale) break;
        await fly(view);
        if (me !== run || stale) break;
        if (!(await s.open(list[k]))) continue;
        shown++;
        if (me !== run) break;
        await hold(me);
      }
      // New data came in: start over with it. Otherwise once through is enough, nobody wants to see the same again.
      if (me !== run || stale) continue;
      stop();
      return shown ? s.done(shown) : s.none();
    }
  }
  function stop() {
    if (!now.on) return;
    run++;
    // Somebody who paused to look around stays where they are.
    const back = !paused && home;
    paused = false;
    s.map.stop();
    s.close();
    tell({ on: false, part: 0 });
    if (back) s.still() ? s.map.jumpTo(back) : s.map.flyTo({ ...back, duration: 1800 });
  }
  return {
    start,
    stop,
    next() { skip = true; paused = false; tell({}); },
    pause(to = !paused) { if (now.on && paused !== to) { paused = to; tell({}); } },
    /** The site's data has been replaced, so the numbers in the list no longer hold. */
    renew() { stale = true; skip = true; },
    get on() { return now.on; },
  };
}
