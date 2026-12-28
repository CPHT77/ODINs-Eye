/**
 * How much an item matters, by fixed rules per layer: 3 high, 2 elevated, 1 routine, 0 for data that is not an event
 * (stations, prices, routes). Shared by the build, which stores the level with each position, and the browser, which
 * asks for the reason when it shows an item. Old news is never high: every rule has a time after which it is routine.
 */
export type Level = 0 | 1 | 2 | 3;
export interface Impact { level: Level; why: string }
export const LEVELS = ["Other data", "Routine", "Elevated", "High"] as const;

type Props = Record<string, any>;
interface Rule {
  /** After this many days an item is routine. Without it the age does not count: the item is in force until it goes. */
  days?: number;
  /** A count, or an item whose time is that of the last reading or of its end: rated on the map, but nothing that just happened. */
  tally?: true;
  rate(p: Props, x: Record<string, any>): Level | [Level, string];
  why: string;
}
const val = (p: Props) => (typeof p.value === "number" ? p.value : 0);
const says = (p: Props, r: RegExp) => r.test(`${p.title ?? ""} ${p.label ?? ""}`);

const quake: Rule = {
  days: 3,
  rate: (p) => {
    const m = val(p) || Number(String(p.label ?? "").match(/M\s?(\d+(\.\d+)?)/)?.[1] ?? 0);
    if (m >= 6) return [3, "At magnitude 6 or more, an earthquake can badly damage buildings near the epicentre, and at sea it can raise a tsunami."];
    if (m >= 4.5) return [2, "At this size people feel it widely, and weak buildings close by can be damaged. Aftershocks are likely."];
    // Hardly anybody feels smaller ones.
    return m >= 2.5 ? 1 : 0;
  },
  why: "Small earthquakes rarely cause damage. Many in one place can show that a fault or a volcano is active.",
};

export const RULES: Record<string, Rule> = {
  earthquakes: quake,
  "live-usgs": quake,
  "drone-incidents": {
    days: 30,
    rate: (p, x) => {
      if (/airport|infrastructure|military/i.test(`${x.kinds ?? ""} ${p.title}`)) return [3, "Drones near airports, military sites or infrastructure can stop traffic, and show how well a site is protected. Who is behind them often stays unknown for weeks."];
      if (!/ukraine|russia/i.test(x.country ?? "") && /sho(o)?t down|airport|closes|closed/i.test(x.latest ?? "")) return [3, "A drone outside the war zone was shot down or stopped traffic. It shows how far the war or the testing of defences reaches."];
      return 2;
    },
    why: "Drone reports show where airspace is being tested or attacked. Early reports are often corrected later, so check the source.",
  },
  "drone-incidents-earlier": { rate: () => 1, why: "An earlier incident. Together they show which places are hit again and again." },
  "conflict-events": {
    days: 7,
    rate: (p, x) => {
      const firm = /^(confirmed|marked confirmed)/.test(x.status ?? "");
      if (/^(airstrike|missile|drone|artillery|naval|blast|mine|energy)$/.test(p.label ?? ""))
        return firm
          ? [3, "A confirmed attack. It shows where the fighting is now and what is being targeted, and it can close airspace, ports and roads nearby."]
          : [2, "A reported attack that is not confirmed yet. Treat the details as one side's claim until other sources agree."];
      return p.label === "claim" || p.label === "diplomacy" ? 1 : 2;
    },
    why: "A development in an armed conflict. It can change the risk for people, transport and supplies in the area.",
  },
  "merchant-ship-attacks": {
    days: 30,
    rate: () => [3, "A recent attack on a merchant ship. Attacks raise insurance and freight costs, and make shipping companies change routes."],
    why: "An earlier attack on a merchant ship. Clusters of them show which waters are dangerous.",
  },
  "gps-jamming": {
    days: 5,
    rate: (p, x) => {
      if (val(p) >= 90 && (x.aircraft ?? 0) >= 50) return [3, "Nearly every aircraft here loses reliable GPS. Crews must navigate by other means, and ships and drones in the area can be affected too."];
      return x.level === "high" ? 2 : 1;
    },
    why: "Some aircraft here report poor GPS. That points to jamming nearby, which also affects ships, drones and timing equipment.",
  },
  "shadow-fleet": {
    days: 7,
    rate: (p, x) => (x.sanctioned_by || p._s === 1 ? [2, "A ship on a sanctions list. Such tankers often sail with unclear insurance and may switch off or falsify their position, which raises the risk of spills and collisions."] : 1),
    why: "Radar saw a ship that sent no position signal. There can be harmless reasons, but it is also how ships hide.",
  },
  "navarea-military-warnings": {
    rate: (p) => (says(p, /mines|security threat|rocket or missile|gnss/i) ? [3, "An official warning of live danger at sea: missiles, mines, threats or lost navigation signals. Ships must keep clear or change course."] : 2),
    why: "An official warning that armed forces are using this sea area. Ships and aircraft must keep clear while it lasts.",
  },
  "navigation-warnings": {
    rate: (p) => (says(p, /gunnery|military|naval|mine\b|mines|drifting|hazardous|gnss/i) ? [2, "A warning of shooting, drifting objects or other direct danger. Ships must keep clear of the area while it is in force."] : 1),
    why: "An official notice to ships in this area, for example of work at sea or a light that is out.",
  },
  "airspace-notices": {
    days: 3,
    rate: (p, x) => (/CLSD|CLOSED|PROHIBITED/i.test(x.notice ?? "") ? [2, "Closed airspace makes flights take another route. Sudden closures can point to military activity, a launch or drones."] : 1),
    why: "An official notice to pilots about this area. It can mean detours or limits on flying.",
  },
  "airspace-warnings": {
    rate: (p) => (says(p, /prohibition|CZIB/i) ? 2 : 1),
    why: "An aviation authority advises airlines to avoid or take care in this airspace, usually because of conflict, missiles or jamming.",
  },
  "russia-airport-closures": {
    tally: true,
    rate: (p) => (val(p) >= 20 ? 2 : 1),
    why: "Russian airports often close when drones are reported. How often this one closes shows how exposed the area is.",
  },
  "airport-delays": {
    days: 1,
    rate: (p) => (val(p) >= 120 ? 2 : val(p) >= 15 ? 1 : 0),
    why: "Long delays at one airport spread to others, because aircraft and crews arrive late for their next flights.",
  },
  "power-outages": {
    days: 1,
    rate: (p) => {
      if (/restored|fixed|planned/i.test(p.label ?? "")) return 1;
      if (/h without power$/.test(p.label ?? ""))
        return val(p) >= 4 ? [val(p) >= 10 ? 3 : 2, "Power is cut here in turns because attacks have damaged the grid. The number is the average hours without power today."] : 1;
      const said = (p.label ?? "").match(/([\d.,]+) customers?/)?.[1];
      if (!said) return 1;
      const n = Number(said.replace(/[.,](?=\d{3}\b)/g, ""));
      if (n >= 10_000) return [3, "A large outage. Homes, traffic lights, phone masts, water pumps and shops in the area can all be affected."];
      return n >= 1_000 ? 2 : n >= 100 ? 1 : 0;
    },
    why: "Power is out for customers here. If it lasts, heating, phones and water supply can fail too.",
  },
  "major-cyber-attacks": {
    days: 14,
    rate: (p) =>
      val(p) >= 5 || (val(p) >= 4 && says(p, /infrastructure|government|health|banking|payments/i))
        ? [3, "A recent large attack on services that many people depend on. Services can stay down for days, and partners or suppliers can be affected too."]
        : 2,
    why: "A large cyber attack. Together they show which countries and sectors are being targeted. First reports are often corrected, so check the source.",
  },
  radiation: {
    tally: true,
    rate: (p) => (val(p) >= 0.4 ? [2, "This is above the usual background level. A single sensor can be wrong, so compare it with its neighbours."] : 0),
    why: "",
  },
  "internet-disruptions": {
    days: 2,
    rate: (_, x) => (/critical|major|severe|outage/i.test(x.tier ?? "") ? 3 : x.tier === "anomaly" ? 2 : 1),
    why: "Signals show trouble with the country's internet. Causes range from cable faults and power cuts to deliberate shutdowns.",
  },
  "submarine-cable-faults": {
    days: 60,
    rate: () => 2,
    why: "Subsea cables carry nearly all data between continents. A fault slows connections, and a repair can take weeks.",
  },
  "gdacs-disaster-alerts": {
    days: 14,
    rate: (_, x) => (x.alert === "red" ? 3 : x.alert === "orange" ? 2 : 1),
    why: "The UN and EU alert system rates the likely humanitarian impact: green is low, orange medium and red high.",
  },
  "copernicus-emergency-mapping": {
    days: 14,
    rate: () => [3, "Authorities asked the EU's emergency service for satellite maps. That happens when a disaster is large enough to need outside help."],
    why: "The EU's emergency service made satellite maps of this disaster at the request of authorities.",
  },
  wildfires: {
    days: 7,
    rate: (p, x) => {
      if (x.percent_contained === 100) return 1;
      return val(p) >= 10_000 ? 3 : val(p) >= 1_000 ? 2 : 1;
    },
    why: "A wildfire can threaten homes, roads and power lines, and its smoke affects air quality far away.",
  },
  "flood-warnings": {
    rate: (p) => (says(p, /severe|danger to life/i) ? 3 : says(p, /flood warning/i) ? 2 : says(p, /no alert/i) ? 0 : 1),
    why: "Flooding is possible or expected here. It can close roads and railways and reach homes near the water.",
  },
  "river-levels": {
    days: 2,
    rate: (p) => (says(p, /— major$/) ? 3 : says(p, /— moderate$/) ? 2 : says(p, /— (minor|action)$/) ? 1 : 0),
    why: "The river is at or above the level where flooding starts. Low roads and buildings close by are at risk.",
  },
  "us-weather-warnings": {
    days: 3,
    rate: (p, x) => (x.severity === "Extreme" || says(p, /tornado|hurricane|blizzard|flash flood warning|tsunami/i) ? 3 : says(p, /warning/i) ? 2 : 1),
    why: "The US weather service expects dangerous weather here. It can disrupt traffic, flights and power.",
  },
  "chile-weather-warnings": { days: 3, rate: (p) => (says(p, /alarma/i) ? 3 : says(p, /alerta/i) ? 2 : 1), why: "Chile's weather service expects weather here that can cause damage or disruption." },
  "indonesia-weather-nowcasts": { days: 1, rate: (_, x) => (/severe|extreme/i.test(x.severity ?? "") ? 2 : 1), why: "Heavy rain is expected within hours. In Indonesia it often brings floods and landslides." },
  "tropical-cyclones": { days: 5, rate: (p) => (val(p) >= 90 ? 3 : 2), why: "A tropical cyclone brings strong wind, high waves and heavy rain. Ships and flights avoid it, and coasts may be evacuated." },
  "volcano-alert-levels": {
    rate: (p) => (says(p, /level [45]|\bred\b|warning/i) ? 3 : says(p, /level 3|orange|watch/i) ? 2 : 1),
    why: "The volcano shows unrest. An eruption can force evacuations, and its ash can close airspace.",
  },
  "philippines-volcano-alerts": {
    rate: (p) => (val(p) >= 4 ? 3 : val(p) === 3 ? 2 : 1),
    why: "The alert level shows how restless the volcano is. From level 3, magma is rising and people nearby may have to leave.",
  },
  "ukraine-war": {
    days: 7,
    rate: (p) => (Number(String(p.label).match(/^(\d+) report/)?.[1] ?? 0) >= 5 ? 2 : p.label ? 1 : 0),
    why: "News reports of fighting or attacks here. Many reports at once usually mean something larger happened.",
  },
  "ukraine-air-raid-alerts": { tally: true, days: 3, rate: (p) => (val(p) >= 200 ? 2 : 1), why: "The number of air raid alerts shows which regions are under most pressure from missiles and drones." },
  "russian-equipment-losses": { days: 14, rate: () => 1, why: "A loss confirmed by photo. Together they show where the fighting is and what is being used." },
  "poland-rcb-alerts": { days: 7, rate: () => 2, why: "Poland's government sent a warning to phones in this region. Airspace alerts here often follow attacks on western Ukraine." },
  "brazil-disaster-reports": { days: 7, rate: (p) => (says(p, /emergency|calamity/i) ? 2 : 1), why: "Local news reports of a disaster. A state of emergency means the town needs help from outside." },
  "ecuador-rain-emergencies": { days: 7, rate: () => 1, why: "Heavy rain caused damage here. Blocked roads can cut off villages." },
  "us-disaster-declarations": { tally: true, days: 30, rate: () => 1, why: "The US government has released disaster aid for this state." },
  "rocket-launches": { days: 2, rate: () => 1, why: "A launch closes airspace and sea areas for a time, and puts new satellites or cargo into orbit." },
  "rocket-debris-zones": { rate: (_, x) => (x.active_or_upcoming ? 2 : 1), why: "Rocket parts may fall here. Aircraft and ships are told to stay out while the notice is active." },
  "us-sigmets": { tally: true, days: 1, rate: () => 2, why: "Pilots are warned of severe turbulence, ice or storms here. Flights may take another route." },
  "travel-warnings": { tally: true, days: 14, rate: (p) => (says(p, /level 4|avoid all travel|red:|do not travel/i) ? 2 : 1), why: "A government changed its advice for this country. That affects insurance, airlines and people already there." },
};

const DAY = 86_400_000;
export function impact(layer: string, p: Props, now = Date.now()): Impact {
  const rule = RULES[layer];
  if (!rule) return { level: 0, why: "" };
  const got = rule.rate(p, p.extra ?? {});
  let [level, why] = Array.isArray(got) ? got : ([got, rule.why] as const);
  const t = Date.parse(p.time ?? "");
  // Without a time, or when it is long ago, nobody can say that it matters today.
  if (rule.days && level > 1 && !(now - t <= rule.days * DAY)) [level, why] = [1, rule.why];
  return { level, why };
}
