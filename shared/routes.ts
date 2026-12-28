/**
 * Where something flew, for the events where reports say so. Nobody publishes exact tracks of missiles and drones, so
 * every route is a straight line between places that officials named, and the site says that it is approximate.
 * Without such reports there is no route: then the animation stays at the place itself.
 */
export type Place = [lon: number, lat: number, name?: string];
export interface Route {
  /** Only the direction is known: drawn faintly, up to where the reported part begins. */
  from?: Place;
  /** Places that reports name, in order. The last one is where it ended. */
  via: Place[];
  end: "shot down" | "crashed" | "hit";
  /** What the line rests on. */
  basis: string;
  source?: { name: string; url: string };
  /** Better than the source's own words, once more is known. */
  title?: string;
  why?: string;
  watch?: string;
}

interface Known extends Route { layer: string; day: string; near: [number, number] }
/** Read from the reports by hand. */
const KNOWN: Known[] = [
  {
    layer: "drone-incidents", day: "2026-12-23", near: [25.6, 63.4],
    title: "Russian cruise missile shot down over Finland",
    from: [31, 60.8, "Lake Ladoga"], via: [[29.6, 61.55, "Near Parikkala, 11:18"], [25.86, 63.49, "Shot down 11:55"]], end: "shot down",
    basis: "Finland's air force chief said that it came from the direction of Lake Ladoga, crossed the border near Parikkala and flew in a straight line for about 280 km. The launch site has not been made public.",
    source: { name: "Kipinä", url: "https://kipina.tech/sparks/pihtipudas-ilmapuolustus/" },
    why: "Finnish F/A-18 fighters shot down what Finland calls very likely a Russian Kh-101 cruise missile, after 37 minutes in its airspace. A large ammunition depot at Haapajärvi lay about 30 km further along its line. A cruise missile this deep inside a NATO country is far more serious than a stray drone.",
    watch: "what Russia says about the launch, the results of the investigation, and more objects crossing the same border.",
  },
  {
    layer: "drone-incidents", day: "2026-12-26", near: [23.89, 50.8],
    title: "Russian drone crashed near Hrubieszów, Poland",
    from: [24.7, 50.67, "Volyn, Ukraine"], via: [[24.1, 50.66, "Border, 19:24"], [23.8175, 50.6594, "Crashed at Miętkie-Kolonia"]], end: "crashed",
    basis: "Polish officials said that it flew from east to west and covered about 20 km in Poland in two and a half minutes. The exact point where it crossed the border is estimated from that.",
    source: { name: "GSC Europe", url: "https://www.gscentre.eu/post/flashpoint-hrubieszow-russian-drone-2026-12-26" },
    why: "A Russian drone flew into Poland, a NATO country, during an attack on Ukraine and crashed in a field. The first explanation is that Ukrainian jamming pushed it off course. Even so, Poland had only about two and a half minutes to react.",
    watch: "what the wreck shows, and whether more drones cross the border during the next attacks on Ukraine.",
  },
];

/** The part of Yemen that the Houthis hold and fire from. */
const HOUTHI: Place = [44, 16.4, "Houthi-held Yemen"];

/** What was read from the reports by hand about this item, if anything. */
export function knownRoute(layer: string, p: Record<string, any>, at: [number, number]): Route | undefined {
  const day = String(p.time ?? "").slice(0, 10);
  return KNOWN.find((k) => k.layer === layer && k.day === day && Math.hypot(k.near[0] - at[0], k.near[1] - at[1]) < 0.5);
}
export function routeOf(layer: string, p: Record<string, any>, at: [number, number]): Route | undefined {
  const known = knownRoute(layer, p, at);
  if (known) return known;
  const title = String(p.title ?? "");
  // Fired across the border from the part of Yemen that they hold: the direction is known, the launch site is not.
  if (layer === "conflict-events" && /houthi/i.test(title) && /missile|drone|projectile/i.test(`${title} ${p.label}`) && /riyadh|jeddah|jazan|saudi/i.test(`${title} ${p.extra?.place}`) && at[1] > 17 && at[0] > 36)
    return {
      from: HOUTHI, via: [[at[0], at[1]]], end: /intercept|debris|shrapnel|downed/i.test(title) ? "shot down" : "hit",
      basis: "Only the direction is known: the Houthis fire from the part of Yemen that they hold. The launch site and the route have not been reported.",
    };
}
