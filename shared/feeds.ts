/** The feeds a visitor can add: hundreds of sources that say little about defence, off until somebody picks them. */
import type { ManifestEntry } from "../collector/lib/manifest.ts";
import type { LayerEntry } from "./catalogue.ts";
import type { Feature } from "./mapdata.ts";

export type Box = [number, number, number, number];
export interface FeedEntry extends LayerEntry {
  extra: true;
  /** West, south, east, north, where most of it lies. */
  box?: Box;
}

/** Closest to what the site is about, so they are offered first. */
export const SUGGESTED = [
  "satellites", "rocket-launches", "space-debris", "us-rtk-gps-reliability", "nordic-aircraft", "live-aircraft", "travel-warnings", "protests",
  "ofac-sanctions-programs", "blocked-websites", "news-mood", "other-power-outages", "power-plant-output", "earthquakes", "tropical-cyclones",
  "wildfires", "us-weather-warnings", "gdacs-disaster-alerts",
];

const SLOW = new Set(["static", "yearly", "monthly"]);
const DAY = 86_400_000;
/** Whether a source still delivers. One that promises no slower pace and has not changed for two months has stopped. */
export function isAlive(s: Pick<ManifestEntry, "count" | "status" | "failingSince" | "upstreamAt" | "cadence">, now: number): boolean {
  if (!s.count || s.status === "empty") return false;
  if (s.status === "error" && now - Date.parse(s.failingSince ?? "") > 3 * DAY) return false;
  return !s.upstreamAt || SLOW.has(s.cadence ?? "") || now - Date.parse(s.upstreamAt) < 60 * DAY;
}

/** Where a feed's items lie, without the few that lie far from the rest. */
export function boxOf(features: Feature[]): Box | undefined {
  const at = features.map((f) => {
    let c: any = f.geometry?.coordinates;
    while (Array.isArray(c?.[0])) c = c[0];
    return c as [number, number];
  }).filter((c) => typeof c?.[0] === "number");
  if (!at.length) return undefined;
  const span = (k: 0 | 1) => {
    const v = at.map((c) => c[k]).sort((a, b) => a - b);
    return [v[Math.floor(v.length * 0.03)], v[Math.ceil(v.length * 0.97) - 1]];
  };
  const [w, e] = span(0);
  const [s, n] = span(1);
  const pad = 0.15;
  return [w - pad, s - pad, e + pad, n + pad].map((x) => Math.round(x * 100) / 100) as Box;
}
