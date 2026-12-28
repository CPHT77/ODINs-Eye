/**
 * How much an item matters, by fixed rules per layer: 3 high, 2 elevated, 1 routine, 0 for data that is not an event
 * (stations, prices, routes). Shared by the build, which stores the level with each position, and the browser, which
 * asks for the reason when it shows an item. Old news is never high: every rule has a time after which it is routine.
 *
 * The bar for high: somebody who works in defence would stop what they are doing to read it. Play shows nothing else.
 * When in doubt, an item is elevated. The reason says what is special about this item, from its own data only.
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

const count = (n: number) => n.toLocaleString("en-GB");

const quake: Rule = {
  days: 3,
  rate: (p) => {
    const m = val(p) || Number(String(p.label ?? "").match(/M\s?(\d+(\.\d+)?)/)?.[1] ?? 0);
    if (m >= 7) return [3, `Magnitude ${m} is a major earthquake. It can destroy buildings over a wide area, and at sea it can raise a tsunami.`];
    if (m >= 6) return [2, `At magnitude ${m} an earthquake can badly damage buildings near the epicentre.`];
    // Hardly anybody feels smaller ones.
    return m >= 2.5 ? 1 : 0;
  },
  why: "Small earthquakes rarely cause damage. Many in one place can show that a fault or a volcano is active.",
};

// ---------- war news: only headlines, so the rule looks for what was hit, who was killed and with what ----------
const NOT_AN_ATTACK = /protest|\briot|police|probe|recovery|condemn|\blying\b|settler|evacuat|clashes on front|funeral|sends .* politician|no strikes|\?$/i;
const VIOLENT = /kill|dead|strike|struck|\bhits?\b|attack|explo|blast|ablaze|on fire|caught? fire|launch|mines?\b|missile|drone|shell|\bdowns?\b|downed|shot down/i;
/** What an attack can concern, and why that is more than local news. */
const TARGETS: [RegExp, string][] = [
  [/nuclear|reactor/i, "A nuclear site is involved. Even without a leak, damage to its power or cooling is dangerous."],
  [/power (station|plant|grid|line)|energy (infra|facilit|site)|without power|loses power|substation|electricity/i, "It hit the power supply. Homes, hospitals and industry depend on it, and large equipment takes months to replace."],
  [/refiner|oil (terminal|depot|field)|gas (field|terminal|plant)|pipeline|fuel depot/i, "It hit oil or gas supply. That can move prices and leave both armies and civilians short of fuel."],
  [/tanker|vessel|cargo ship|\bships?\b|\bport\b/i, "It hit shipping. Attacks like this raise insurance and freight costs and can make companies avoid the route."],
  [/airport|air ?base|airfield/i, "An airport or air base is involved. That can stop flights and limit where aircraft can operate from."],
  [/warship|navy ship|frigate|submarine|military base|headquarters|radar|air defen[cs]e system/i, "It hit military assets directly. Such losses are hard to replace and change what the other side can do."],
  [/aerospace|(arms|weapons|drone|ammunition|defen[cs]e) (plant|factory|depot)/i, "It hit the arms industry. That can slow the supply of weapons for months."],
  [/\bbridge\b|railway|data cent|undersea cable/i, "It concerns transport or communications that supplies and the public depend on."],
];
const LEADER = /kill\w*[^.;]{0,60}\b(commander|chief|leader|general)\b|\b(commander|chief|leader|general)\b[^.;]{0,60}\bkilled/i;
const DOWNED = /\b(downs?|downed|shoots? down|shot down)\b[^.;]{0,30}\b(jet|fighter|aircraft|helicopter|drone)/i;
const WORDS: Record<string, number> = { five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, dozens: 24 };
/** Deaths the headline gives, 0 when it gives none. */
function deaths(title: string): number {
  const m = title.match(/kill(?:s|ed|ing)?\s+(?:at least\s+|more than\s+)?(\d+|[a-z]+)\b/i) ?? title.match(/(\d+|\b[a-z]+)\s+(?:\w+\s+)?(?:killed|dead)\b/i);
  return m ? (Number(m[1]) || WORDS[m[1].toLowerCase()] || 0) : 0;
}
function warNews(p: Props, x: Record<string, any>): Level | [Level, string] {
  const title = String(p.title ?? "");
  if (/reports? in 3 days$/.test(p.label ?? "")) return [val(p) >= 10 ? 2 : 1, "Many unverified reports from one place within three days. They show where the pressure is, not what exactly happened."];
  if (NOT_AN_ATTACK.test(title) || !VIOLENT.test(title) || p.label === "claim" || p.label === "diplomacy") return 1;
  const hit = TARGETS.find(([r]) => r.test(title))?.[1];
  const dead = deaths(title);
  const said: string[] = [];
  if (LEADER.test(title)) said.push("A senior figure was killed. That often brings retaliation, and it shows how far the attacker can see and reach.");
  if (DOWNED.test(title)) said.push("An aircraft or drone was shot down. It shows that air defences are active here, and it can raise tension between the states involved.");
  if (hit) said.push(hit);
  if (/ballistic|hypersonic|cruise missile/i.test(title) || p.label === "missile") said.push("Missiles were used here. They reach far behind any front line, and stopping them uses up scarce air defence.");
  if (dead >= 5) said.push(`The headline gives ${dead === 24 ? "dozens of" : dead} deaths, which makes this one of the heavier attacks.`);
  if (!said.length && (x.reports ?? 0) >= 10) said.push(`${x.reports} news reports cover this attack, which puts it among the most reported of the past days.`);
  const firm = /^(confirmed|marked confirmed)/.test(x.status ?? "");
  if (!said.length) return [2, "An attack in an ongoing war, without signs in the headline that it stands out."];
  if (!firm) return [2, `${said[0]} It is not confirmed yet, so treat it as one side's claim.`];
  return [3, said.slice(0, 2).join(" ")];
}
/** European countries outside the war in Ukraine. */
const EUROPE = /^(denmark|norway|sweden|finland|iceland|estonia|latvia|lithuania|poland|germany|netherlands|belgium|luxembourg|france|united kingdom|ireland|spain|portugal|italy|switzerland|austria|czech|slovakia|hungary|slovenia|croatia|romania|bulgaria|moldova|greece|cyprus|malta|t[uü]rk)/i;

export const RULES: Record<string, Rule> = {
  earthquakes: quake,
  "live-usgs": quake,
  "drone-incidents": {
    days: 14,
    rate: (p, x) => {
      const kind = String(x.latest_kind ?? "");
      if (EUROPE.test(x.country ?? "") && /conflict|airport|infrastructure|military|maritime/i.test(kind)) {
        const what: Record<string, string> = { airport: "Drones at an airport stop flights within minutes.", infrastructure: "It concerns infrastructure, where a drone can map or damage a site.", military: "It concerns a military site, where even a small drone can gather intelligence.", maritime: "It happened at sea, where ports, ships and cables are hard to watch." };
        return [3, `A drone incident in ${x.country}, outside the war zone. ${what[kind] ?? "It shows that the war's drones, or the response to them, reach into Europe."} Who was behind it may not be known yet.`];
      }
      return [2, `${p.label ?? "Reports"} from this area in 90 days. A single report rarely says much here, but the number shows where drones are used most.`];
    },
    why: "Drone reports show where airspace is being tested or attacked. Early reports are often corrected later, so check the source.",
  },
  "drone-incidents-earlier": { rate: () => 1, why: "An earlier incident. Together they show which places are hit again and again." },
  "conflict-events": {
    days: 3,
    rate: warNews,
    why: "A development in an armed conflict, some days old or without signs that it stands out.",
  },
  "merchant-ship-attacks": {
    days: 14,
    rate: (_, x) => [3, `A merchant ship was attacked in the ${x.sea ?? "area"}${/drone/i.test(x.weapon ?? "") ? " with drones" : ""}. Such attacks make shipping companies change routes and raise the cost of insurance and freight.`],
    why: "An earlier attack on a merchant ship. Clusters of them show which waters are dangerous.",
  },
  "gps-jamming": {
    days: 5,
    rate: (p, x) => {
      if (val(p) >= 90 && (x.aircraft ?? 0) >= 50) return [3, `${Math.round(val(p))}% of the ${x.aircraft} aircraft that passed here in one day had poor GPS. Ships, drones and timing equipment in the area can be affected too.`];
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
    rate: (p, x) => {
      if (says(p, /security threat|piracy/i)) return [3, `Ships are warned of a security incident in the ${x.sea ?? "area"}. Others nearby may be at risk from the same attacker.`];
      if (says(p, /mines/i)) return [3, `Mines are reported in the ${x.sea ?? "area"}. One mine can close a shipping lane until the area has been swept.`];
      if (says(p, /gnss/i)) return [3, `Satellite navigation is disturbed in the ${x.sea ?? "area"}. Ships there can show false positions, which raises the risk of collisions.`];
      return /space debris|rocket launching/i.test(x.text ?? "") ? [1, "A planned rocket launch. Ships must keep out of the area where parts may fall."] : 2;
    },
    why: "An official warning that armed forces are using this sea area. Ships and aircraft must keep clear while it lasts.",
  },
  "navigation-warnings": {
    rate: (p) => (says(p, /gunnery|military|naval|mine\b|mines|gnss/i) ? [2, "A warning of shooting or a military exercise. Ships must keep clear of the area while it is in force."] : 1),
    why: "An official notice to ships in this area, for example of work at sea or a light that is out.",
  },
  "airspace-notices": {
    days: 3,
    rate: (p, x) => (/CLSD|CLOSED|PROHIBITED/i.test(x.notice ?? "") && val(p) >= 50 ? [2, "A large area of closed airspace makes flights take another route. Sudden closures can point to military activity, a launch or drones."] : 1),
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
    rate: (p, x) => {
      if (/restored|fixed|planned/i.test(p.label ?? "")) return 1;
      if (/h without power$/.test(p.label ?? "")) {
        const why = `Homes and firms here are without power for ${val(p)} hours today on average. Power is rationed because attacks have damaged the grid.`;
        return val(p) >= 12 ? [3, why] : val(p) >= 6 ? [2, why] : 1;
      }
      const said = (p.label ?? "").match(/([\d.,]+) customers?/)?.[1];
      if (!said) return 1;
      const n = Number(said.replace(/[.,](?=\d{3}\b)/g, ""));
      const share = typeof x.percent_of_customers === "number" ? `, ${Math.round(x.percent_of_customers)}% of all customers here` : "";
      const why = `${count(n)} homes and firms are without power${share}.`;
      if (n >= 100_000) return [3, `${why} At this size, phone networks, water supply and traffic are affected too.`];
      return n >= 25_000 ? [2, `${why} That is a serious outage, but usually a local one.`] : n >= 100 ? 1 : 0;
    },
    why: "A power cut of ordinary size. Most are repaired within hours.",
  },
  "major-cyber-attacks": {
    days: 14,
    rate: (p, x) => {
      const n = val(p);
      const [kind = "", sector = ""] = String(p.label ?? "").split(", ");
      const vital = /infrastructure|government|health|banking|payments|telecom/i.test(sector);
      const where = sector.toLowerCase().replace("infrastructure", "critical infrastructure");
      if (/reprimand/i.test(x.what_happened ?? "")) return [2, "News about an earlier attack, not a new one."];
      if (/state/i.test(kind) && n >= 4) return [3, "A state is said to be behind this attack. Such attackers look for secrets or for a way in that they can use later."];
      if (/disruption|ransom/i.test(kind) && n >= 4 && vital) return [3, `The attack stopped services in ${where}, not just stole data. People and firms that depend on them feel it at once.`];
      if (sector === "Infrastructure" && n >= 4) return [3, "Critical infrastructure was hit. Even when only office systems are reached, the attacker may learn how the plant or network is run."];
      if (n >= 5 && vital) return [3, `One of the largest recent attacks on ${where}. The list gives it its highest severity, 5 of 5.`];
      return [2, `A large attack on ${where || "an organisation"}, mainly about data as far as reported.`];
    },
    why: "An earlier large cyber attack. Together they show which countries and sectors are being targeted.",
  },
  radiation: {
    tally: true,
    rate: (p) => (val(p) >= 0.4 ? [2, "This is above the usual background level. A single sensor can be wrong, so compare it with its neighbours."] : 0),
    why: "",
  },
  "internet-disruptions": {
    days: 2,
    rate: (_, x) => (/critical|major|severe|outage/i.test(x.tier ?? "") ? [3, `A large part of the internet in ${x.country ?? "this country"} is down. That can be a cable fault, a power cut or a deliberate shutdown, and it cuts off news and payments.`] : x.tier === "anomaly" ? 2 : 1),
    why: "Signals show trouble with the country's internet. Causes range from cable faults and power cuts to deliberate shutdowns.",
  },
  "submarine-cable-faults": {
    days: 60,
    rate: () => 2,
    why: "Subsea cables carry nearly all data between continents. A fault slows connections, and a repair can take weeks.",
  },
  "gdacs-disaster-alerts": {
    days: 14,
    // Droughts last for months: they matter, but nothing happens on a given day.
    rate: (p, x) => (says(p, /drought/i) ? 0 : x.alert === "red" ? 3 : x.alert === "orange" ? 2 : 1),
    why: "The UN and EU alert system rates the likely humanitarian impact: green is low, orange medium and red high.",
  },
  "copernicus-emergency-mapping": {
    days: 14,
    rate: () => 2,
    why: "Authorities asked the EU's emergency service for satellite maps of this disaster. That happens when the damage is widespread.",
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
  "tropical-cyclones": { days: 5, rate: (p) => (Number(String(p.label).match(/(\d+) km\/h/)?.[1] ?? 0) >= 210 ? 3 : 2), why: "A tropical cyclone brings strong wind, high waves and heavy rain. Ships and flights avoid it, and coasts may be evacuated." },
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
