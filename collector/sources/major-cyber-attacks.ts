import { parseCsv } from "../lib/csv.ts";
import { compact, defineSource, num, point } from "../lib/define.ts";

const DAYS = 90;
/** Shops and coin exchanges lose data and money every day. Nobody depends on them the way they do on power or banks. */
const EVERYDAY = /retail|crypto/i;

/** The first country a region names: "US (17+ states)" and "Poland / Lithuania" have one, "Global" has none. */
export const firstCountry = (region: string) =>
  region.replace(/\(.*?\)/g, "").split(/\/|&|,/).map((s) => s.trim()).filter((s) => s && !/^(global|international|europe|asia|africa|south america)$/i.test(s))[0];

/** Whether a row is a large attack, and not an outage that the list also carries. */
export function major(r: Record<string, string>): boolean {
  const severity = num(r.severity) ?? 0;
  if (/not an attack/i.test(r.attack_type ?? "") || /not cyber|ruled out|software bug|router fail/i.test(r.event)) return false;
  if (EVERYDAY.test(r.sector)) return false;
  return severity >= (r.sector === "Infrastructure" ? 3 : 4);
}

/** The start of the text. Not just the name before its colon: that is sometimes who reported the attack, not who was hit. */
export const headline = (text: string) => (text.length <= 100 ? text : `${text.slice(0, 98).replace(/[\s,;:]+\S*$/, "")}…`);

export default defineSource({
  id: "major-cyber-attacks",
  name: "Major cyber attacks",
  repo: "johnnyhall81/track-the-hacks",
  category: "infrastructure",
  theme: "internet",
  description:
    "Large reported cyber attacks of the past 90 days, at the middle of the country that was hit, not at the victim. Attacks listed only as global have no place on the map.",
  unit: "severity (1 to 5, the list's own judgement)",
  color: "#c98be6",
  cadence: "daily",
  license: "unspecified",
  async collect(ctx) {
    const rows = parseCsv(await ctx.text(ctx.raw(this.repo, "main", "data/incidents.csv")));
    if (!rows.length || !("severity" in rows[0])) throw new Error("incidents.csv: other columns than expected");
    const since = new Date(Date.now() - DAYS * 86_400_000).toISOString().slice(0, 10);
    return compact(
      rows.map((r) => {
        if (!(r.date >= since) || !major(r)) return undefined;
        const place = ctx.gaz.country(firstCountry(r.region));
        if (!place) return undefined;
        return point(place.lon, place.lat, {
          title: headline(r.event),
          value: num(r.severity),
          label: [r.attack_type && !/unknown|other/i.test(r.attack_type) ? r.attack_type : "Cyber incident", r.sector].join(", "),
          time: r.date,
          url: r.url,
          key: r.url,
          extra: {
            what_happened: r.event,
            where: r.region,
            severity: `${r.severity} of 5`,
            attacker: r.attacker || null,
            reported_by: r.source,
          },
        });
      }),
    );
  },
});
