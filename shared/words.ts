/**
 * Turns what the sources call things into words for people: one title per item, wherever the site shows it, and no field
 * names or codes. Used by the build, so that every list, card and statistic says the same.
 */
import { knownRoute } from "./routes.ts";

/** Kinds of war news, as the trackers label them. */
const KINDS: Record<string, string> = {
  air: "Air strike", airstrike: "Air strike", missile: "Missile attack", drone: "Drone attack", naval: "Attack at sea", mine: "Sea mine",
  ground: "Ground fighting", blast: "Explosion", artillery: "Shelling", claim: "Claim", diplomacy: "Diplomacy", strike: "Strike",
};
/** What a field is called on the card. Fields that say nothing to a reader are not listed in it but in HIDDEN. */
const FIELDS: Record<string, string> = {
  outlet: "Published by", theatre: "Conflict", reports: "News reports", reported_by: "Published by", what_happened: "What happened",
  sanctioned_by: "Sanctioned by", destination_broadcast: "Destination sent", length_m: "Length in metres", source: "Based on", sources: "Sources",
  percent_of_customers: "Share of customers, %", aircraft: "Aircraft that passed", affected: "With poor GPS", imo: "IMO number", mmsi: "MMSI number",
  hours_without_power: "Hours without power",
};
const HIDDEN = new Set(["level", "latest_kind", "kinds", "location_precision", "position", "queues", "may_be_off_hours", "schedule_source", "status", "latest", "severity", "tier", "day"]);

/** The rows of the card, with names a reader knows and without empty or technical ones. */
export function fields(extra: Record<string, unknown> = {}): [string, string][] {
  return Object.entries(extra)
    .filter(([k, v]) => !HIDDEN.has(k) && v !== null && v !== undefined && !/^(\?|)$/.test(String(v)))
    .map(([k, v]) => {
      const name = FIELDS[k] ?? k.replaceAll("_", " ");
      return [name[0].toUpperCase() + name.slice(1), String(v)];
    });
}

type Props = Record<string, any>;
/** Names an item for people. `near` gives the nearest town. The impact rules read the result, so what they need stays. */
export function tidy(layer: string, p: Props, at: [number, number] | undefined, near: (at: [number, number]) => string): Props {
  const known = at && knownRoute(layer, p, at);
  if (layer === "gps-jamming" && at) {
    const town = near(at);
    return { ...p, title: `GPS jamming near ${town}`, label: `${Math.round(p.value)}% of ${p.extra?.aircraft} aircraft had poor GPS` };
  }
  if (layer === "drone-incidents" || layer === "drone-incidents-earlier") {
    const place = String(p.title);
    const title = known?.title ?? p.extra?.latest ?? place;
    return { ...p, title, extra: { place, ...p.extra, ...(known?.title && { latest: known.title }) } };
  }
  if (layer === "conflict-events") {
    const place = p.extra?.place;
    return {
      ...p,
      // News sites leave spaces before commas, and their own name at the end.
      title: String(p.title ?? "").replace(/\s+([,;:.!?])(?=\s|$)/g, "$1").replace(/\s[–|]\s\w+\s?\.\s?com$/i, ""),
      extra: { ...p.extra, ...(typeof place === "string" && { place: place.replace(/(^|\s|-)\p{Ll}/gu, (s) => s.toUpperCase()) }) },
    };
  }
  return p;
}
/** The line under the title: a kind of attack in words, or the source's own value. */
export const kind = (layer: string, label: unknown) => (layer === "conflict-events" ? (KINDS[String(label)] ?? undefined) : label === undefined ? undefined : String(label).replace(/^\d{4}-\d\d-\d\d · /, ""));
