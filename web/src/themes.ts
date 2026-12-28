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

/** Ready-made views; the first one opens the site. Ids that are not in the catalogue are skipped. */
export interface Preset {
  id: string;
  name: string;
  layers?: string[];
  themes?: Theme[];
  /** Where the map goes: west, south, east, north. Without it the map stays where it is. */
  box?: [number, number, number, number];
}
export const PRESETS: Preset[] = [
  {
    id: "baltic",
    name: "Baltic picture",
    box: [5, 53.8, 30, 65],
    layers: [
      "gps-jamming", "drone-incidents", "drone-incidents-earlier", "ship-positions", "danish-waters-ships", "shadow-fleet",
      "navigation-warnings", "navarea-military-warnings", "subsea-pipelines", "subsea-cables", "offshore-wind-farms",
    ],
  },
  {
    id: "drones",
    name: "Drones and airspace",
    box: [-10, 36, 45, 68],
    layers: [
      "drone-incidents", "drone-incidents-earlier", "gps-jamming", "airspace-warnings", "airspace-notices",
      "russia-airport-closures", "military-flights", "nordic-aircraft", "major-airports",
    ],
  },
  {
    id: "sea",
    name: "Sea and infrastructure",
    box: [-12, 28, 60, 68],
    layers: [
      "ship-positions", "shadow-fleet", "merchant-ship-attacks", "navarea-military-warnings", "submarine-cable-faults",
      "power-outages", "internet-disruptions", "nuclear-power-plants", "danish-waters-ships", "subsea-pipelines",
      "subsea-cables", "offshore-wind-farms",
    ],
  },
  {
    id: "ukraine",
    name: "Ukraine",
    box: [22, 44, 41, 53],
    layers: ["ukraine-war", "conflict-events", "ukraine-air-raid-alerts", "russian-equipment-losses", "drone-incidents"],
  },
  {
    id: "space",
    name: "Space",
    box: [-60, -30, 90, 75],
    layers: ["satellites", "space-debris", "rocket-launches", "rocket-debris-zones", "radar-interference", "aurora-forecast"],
  },
  { id: "disaster", name: "Disasters", themes: ["hazards"] },
  { id: "cyber", name: "Cyber", themes: ["internet"] },
  { id: "all", name: "Everything" },
  { id: "none", name: "Clear", layers: [] },
];
