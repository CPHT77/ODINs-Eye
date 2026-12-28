/**
 * What the site shows: war, attacks, drones, jamming, major cyber attacks and the infrastructure at risk. The collector
 * can read hundreds of other sources (fuel prices, river levels, bear sightings); their code stays in
 * collector/sources. To bring a layer back, add its id here: the id of its group in collector/lib/groups.ts, or else of
 * its source.
 */
import type { Group } from "../collector/lib/groups.ts";
import type { Theme } from "../collector/lib/themes.ts";
import type { Level } from "./impact.ts";

interface Focus {
  /** Leaves out items that matter less than this (shared/impact.ts). */
  least?: Level;
  /** Of a group, reads just these sources. */
  only?: string[];
  /** Lists the layer elsewhere than its source says. */
  theme?: Theme;
}

export const FOCUS: Record<string, Focus> = {
  // War and attacks
  "conflict-events": { least: 2 },
  "ukraine-war": {},
  "ukraine-air-raid-alerts": {},
  "russian-equipment-losses": {},
  "gaza-west-bank-casualties": {},
  "poland-rcb-alerts": {},
  "drone-incidents": {},
  "drone-incidents-earlier": {},

  // Airspace
  "gps-jamming": { least: 2 },
  "airspace-warnings": {},
  "airspace-notices": { least: 2 },
  "russia-airport-closures": {},
  "military-flights": {},
  "rocket-debris-zones": { least: 2, theme: "flights" },

  // Sea
  "merchant-ship-attacks": {},
  "navarea-military-warnings": {},
  "navigation-warnings": { least: 2 },
  "shadow-fleet": {},
  "ship-positions": { only: ["world-cargo-ships", "taiwan-strait-ships", "chokepoint-ais-vessels"] },
  "danish-waters-ships": {},
  "chokepoint-transits": {},

  // Cyber and internet
  "major-cyber-attacks": {},
  "internet-disruptions": { least: 2 },
  "submarine-cable-faults": {},

  // Critical infrastructure
  "power-outages": { least: 2 },
  "nuclear-power-plants": {},
  radiation: { theme: "energy" },
  "subsea-cables": {},
  "subsea-pipelines": {},
  "offshore-wind-farms": {},

  // Disasters, only the severe ones
  earthquakes: { least: 2, only: ["usgs-earthquakes"] },
  "gdacs-disaster-alerts": { least: 2 },
  "copernicus-emergency-mapping": { least: 2 },
  "tropical-cyclones": { least: 2 },
  "volcano-alert-levels": { least: 2 },
};

/** Whether the site needs this source. */
export function inFocus(groups: Group[]): (source: string) => boolean {
  const groupOf = new Map(groups.flatMap((g) => g.members.map((m) => [m, g.id] as const)));
  return (id) => {
    const f = FOCUS[groupOf.get(id) ?? id];
    return !!f && (!f.only || f.only.includes(id));
  };
}
