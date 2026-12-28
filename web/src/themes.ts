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

/** What lies or sails there every day: context for an event, not an event. Drawn faint, and in full next to an event that it bears on. */
export const BACKDROP = new Set([
  "ship-positions", "danish-waters-ships", "shadow-fleet", "chokepoint-transits", "subsea-pipelines", "subsea-cables",
  "offshore-wind-farms", "nuclear-power-plants", "radiation",
]);
/** Events that bear on ships and infrastructure around them, with how far that reaches in km. */
export const BEARS_ON: Record<string, number> = {
  "merchant-ship-attacks": 100, "submarine-cable-faults": 150, "gps-jamming": 120, "navarea-military-warnings": 100,
  "navigation-warnings": 60, "shadow-fleet": 40, "drone-incidents": 60, "power-outages": 80,
};

/** Ready-made views; the first one opens the site. Ids that are not in the catalogue are skipped. */
export interface Preset {
  id: string;
  name: string;
  layers?: string[];
  themes?: Theme[];
  /** Where the map goes: west, south, east, north. Without it the map stays where it is. */
  box?: [number, number, number, number];
  /** For a view that is about a region: Play, the lists and the numbers stay inside this area: west, south, east, north. */
  area?: [number, number, number, number];
  /** Of what lies in the area, on land only these countries. Things at sea have none and always count. */
  countries?: string[];
  /** What the region is called in a sentence. */
  region?: string;
}
/** Whether something belongs to the view's region. `c` is its country, when known. */
export function inRegion(p: Preset | undefined, [x, y]: [number, number], c?: string) {
  if (!p?.area) return true;
  const [w, s, e, n] = p.area;
  return x >= w && x <= e && y >= s && y <= n && (!c || !p.countries || p.countries.includes(c));
}
/** Around the Baltic Sea and Denmark. Russia is in: Kaliningrad and Saint Petersburg lie on it. */
const BALTIC = ["DK", "SE", "NO", "FI", "EE", "LV", "LT", "PL", "DE", "RU", "AX"];
/** For a view of one country: what happens in its air, networks and power supply. */
const HOME = [
  "drone-incidents", "drone-incidents-earlier", "gps-jamming", "airspace-warnings", "airspace-notices", "conflict-events",
  "poland-rcb-alerts", "major-cyber-attacks", "internet-disruptions", "submarine-cable-faults", "power-outages",
  "nuclear-power-plants", "subsea-pipelines", "subsea-cables", "offshore-wind-farms",
];
export const PRESETS: Preset[] = [
  {
    id: "baltic",
    name: "Baltic picture",
    box: [5, 53.8, 30, 65],
    area: [3, 53, 31, 72],
    countries: BALTIC,
    region: "around the Baltic Sea",
    layers: [
      "gps-jamming", "drone-incidents", "drone-incidents-earlier", "ship-positions", "danish-waters-ships", "shadow-fleet",
      "navigation-warnings", "navarea-military-warnings", "subsea-pipelines", "subsea-cables", "offshore-wind-farms",
    ],
  },
  {
    id: "poland",
    name: "Poland",
    box: [13.5, 48.8, 25, 55.2],
    area: [13.8, 48.9, 24.6, 55.6],
    countries: ["PL"],
    region: "in Poland",
    layers: HOME,
  },
  {
    id: "germany",
    name: "Germany",
    box: [5.5, 47, 15.5, 55.3],
    area: [5.5, 47, 15.3, 55.6],
    countries: ["DE"],
    region: "in Germany",
    layers: HOME,
  },
  {
    id: "ukraine",
    name: "Ukraine",
    box: [22, 44, 41, 53],
    area: [22, 43, 60, 60],
    countries: ["UA", "RU"],
    region: "in Ukraine and western Russia",
    layers: ["ukraine-war", "conflict-events", "ukraine-air-raid-alerts", "russian-equipment-losses", "drone-incidents", "power-outages"],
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
    id: "arctic",
    name: "Arctic",
    box: [-55, 58, 45, 80],
    area: [-75, 60, 70, 85],
    countries: ["GL", "IS", "FO", "SJ", "NO", "SE", "FI", "RU"],
    region: "in the Arctic",
    layers: [
      "navigation-warnings", "navarea-military-warnings", "gps-jamming", "drone-incidents", "conflict-events", "airspace-warnings", "airspace-notices",
      "ship-positions", "shadow-fleet", "subsea-pipelines", "subsea-cables", "submarine-cable-faults", "rocket-debris-zones", "military-flights",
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
    id: "cyber",
    name: "Cyber",
    box: [-125, -35, 150, 65],
    layers: ["major-cyber-attacks", "internet-disruptions", "submarine-cable-faults"],
  },
  { id: "all", name: "Everything" },
  { id: "none", name: "Clear", layers: [] },
];
