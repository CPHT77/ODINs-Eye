import type { Theme } from "../../collector/lib/themes.ts";

export const THEMES: Record<Theme, { name: string; color: string }> = {
  security: { name: "Conflict and safety", color: "#f0503a" },
  flights: { name: "Flights and airspace", color: "#7cc8f5" },
  ships: { name: "Ships and seaways", color: "#4a9be0" },
  hazards: { name: "Quakes, fires and floods", color: "#ff8f4a" },
  internet: { name: "Internet and tech", color: "#c98be6" },
  energy: { name: "Power and charging", color: "#f2cf4d" },
  space: { name: "Space and sky", color: "#a99bf5" },
  weather: { name: "Weather, water and snow", color: "#4fc4b8" },
  environment: { name: "Air, land and farming", color: "#8fbf5f" },
  wildlife: { name: "Wildlife", color: "#d9a35c" },
  transit: { name: "Rail, road and city transit", color: "#aebdc4" },
  economy: { name: "Prices, money and jobs", color: "#e6b8a2" },
  health: { name: "Health", color: "#f29bbb" },
  culture: { name: "City life and oddities", color: "#d8d48a" },
};

/** Ready-made views. Ids that are not in the catalogue are skipped. */
export const PRESETS: { id: string; name: string; layers?: string[]; themes?: Theme[] }[] = [
  {
    id: "watch",
    name: "Watch",
    layers: [
      "gps-jamming", "airspace-warnings", "russia-airport-closures", "military-flights", "drone-incidents",
      "shadow-fleet", "merchant-ship-attacks", "navarea-military-warnings", "submarine-cable-faults",
      "ukraine-war", "conflict-events", "ukraine-air-raid-alerts", "protests", "influence-operations",
      "internet-disruptions", "power-outages", "live-usgs", "live-events",
    ],
  },
  { id: "airsea", name: "Air and sea", themes: ["flights", "ships"] },
  { id: "disaster", name: "Disasters", themes: ["hazards"] },
  { id: "cyber", name: "Cyber", themes: ["internet"] },
  { id: "all", name: "Everything" },
  { id: "none", name: "Clear", layers: [] },
];
