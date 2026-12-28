import { compact, defineSource, num, point } from "../lib/define.ts";

/** Circles of 250 nautical miles, the most the API gives, that cover Denmark to the North Cape and the Baltic. */
const CENTRES = [[55.8, 10.5], [56.5, 20.5], [60.5, 9.5], [61.5, 23], [66.5, 17], [70, 26]];
const MILITARY = 1, HIDDEN = 4 | 8;

export default defineSource({
  id: "nordic-aircraft",
  name: "Aircraft over the Nordics and the Baltic",
  repo: "https://www.adsb.lol/docs/open-data/api/",
  category: "transport",
  theme: "flights",
  description:
    "An airliner, cargo, military or state aircraft where volunteers' receivers heard it at the last refresh of this site. Small private aircraft are left out.",
  color: "#7fd1ff",
  unit: "feet",
  cadence: "daily",
  license: "ODbL 1.0, adsb.lol",
  async collect(ctx) {
    const found = new Map<string, any>();
    for (const [lat, lon] of CENTRES) {
      const d = await ctx.json(`https://api.adsb.lol/v2/lat/${lat}/lon/${lon}/dist/250`);
      for (const a of d.ac ?? []) found.set(a.hex, { ...a, at: d.now - (a.seen_pos ?? 0) * 1000 });
    }
    return compact(
      [...found.values()].map((a) => {
        const flags = a.dbFlags ?? 0;
        const military = (flags & MILITARY) !== 0;
        // Large and heavy classes, and military ones. Aircraft whose owner asked not to be shown stay out.
        if (a.alt_baro === "ground" || flags & HIDDEN || !(military || /^A[345]$/.test(a.category ?? ""))) return undefined;
        const feet = num(a.alt_baro);
        return point(a.lon, a.lat, {
          title: a.flight?.trim() || a.r || a.hex,
          label: [military && "Military", a.t, feet !== undefined && `${feet.toLocaleString("en-US")} ft`].filter(Boolean).join(", "),
          value: feet,
          time: new Date(a.at).toISOString(),
          url: `https://adsb.lol/?icao=${a.hex}`,
          key: a.hex,
          extra: {
            military,
            registration: a.r ?? null,
            aircraft_type: a.t ?? null,
            speed_kt: num(a.gs) !== undefined ? Math.round(a.gs) : null,
            heading_deg: num(a.track) !== undefined ? Math.round(a.track) : null,
          },
        });
      }),
    );
  },
});
