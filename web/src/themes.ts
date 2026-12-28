import type { Theme } from "../../collector/lib/themes.ts";

export const THEMES: Record<Theme, { name: string; color: string }> = {
  security: { name: "War, attacks and drones", color: "#f0503a" },
  flights: { name: "Airspace and jamming", color: "#7cc8f5" },
  ships: { name: "Ships and seaways", color: "#4a9be0" },
  hazards: { name: "Major disasters", color: "#ff8f4a" },
  internet: { name: "Cyber and internet", color: "#c98be6" },
  energy: { name: "Energy and infrastructure", color: "#f2cf4d" },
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
  /** Play stays inside this area, for a view that is about a region: west, south, east, north. */
  area?: [number, number, number, number];
}
export const PRESETS: Preset[] = [
  {
    id: "baltic",
    name: "Baltic picture",
    box: [5, 53.8, 30, 65],
    area: [3, 53, 31, 72],
    layers: [
      "gps-jamming", "drone-incidents", "drone-incidents-earlier", "ship-positions", "danish-waters-ships", "shadow-fleet",
      "navigation-warnings", "navarea-military-warnings", "subsea-pipelines", "subsea-cables", "offshore-wind-farms",
    ],
  },
  {
    id: "world",
    name: "World events",
    box: [-100, -30, 140, 65],
    layers: [
      "conflict-events", "ukraine-war", "drone-incidents", "merchant-ship-attacks", "navarea-military-warnings",
      "poland-rcb-alerts", "major-cyber-attacks", "internet-disruptions", "submarine-cable-faults", "power-outages",
      "earthquakes", "live-usgs", "gdacs-disaster-alerts", "copernicus-emergency-mapping", "tropical-cyclones", "volcano-alert-levels",
    ],
  },
  {
    id: "drones",
    name: "Drones and airspace",
    box: [-10, 36, 45, 68],
    layers: [
      "drone-incidents", "drone-incidents-earlier", "gps-jamming", "airspace-warnings", "airspace-notices",
      "russia-airport-closures", "military-flights",
    ],
  },
  {
    id: "sea",
    name: "Sea and infrastructure",
    box: [-12, 28, 60, 68],
    layers: [
      "ship-positions", "shadow-fleet", "merchant-ship-attacks", "navarea-military-warnings", "submarine-cable-faults",
      "power-outages", "internet-disruptions", "nuclear-power-plants", "danish-waters-ships", "subsea-pipelines",
      "subsea-cables", "offshore-wind-farms", "chokepoint-transits", "radiation",
    ],
  },
  {
    id: "ukraine",
    name: "Ukraine",
    box: [22, 44, 41, 53],
    area: [22, 43, 60, 60],
    layers: ["ukraine-war", "conflict-events", "ukraine-air-raid-alerts", "russian-equipment-losses", "drone-incidents", "power-outages"],
  },
  {
    id: "cyber",
    name: "Cyber",
    box: [-125, -35, 150, 65],
    layers: ["major-cyber-attacks", "internet-disruptions", "submarine-cable-faults"],
  },
  { id: "all", name: "Everything" },
  { id: "none", name: "Clear", layers: [] },
];
