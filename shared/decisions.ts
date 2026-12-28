/**
 * Decisions that change defence and protection in Europe, picked and written by hand after reading the reports. An
 * incident shows what happened; this shows what governments, the EU and NATO do about it. It is a selection, not a
 * complete list. `what` holds facts from the sources listed, `why` is an assessment, and `stage` never goes further than
 * the sources do: a plan is not a contract, and a contract is not a system in use.
 */
import { sentences, type Story } from "./brief.ts";

export const STAGES = {
  assessment: { name: "Official assessment", means: "An authority's judgement. Nothing has been decided." },
  proposal: { name: "Proposed", means: "Somebody has asked for it. Nobody has agreed yet." },
  negotiating: { name: "Being negotiated", means: "The parties are still working out the terms." },
  agreed: { name: "Agreed in principle", means: "A declaration or memorandum. No order has been placed." },
  decided: { name: "Decided", means: "The decision is made. A signed contract has not been reported." },
  funded: { name: "Money set aside", means: "The money is approved or granted. Delivery comes later." },
  contract: { name: "Contract signed", means: "Ordered, but not yet delivered." },
  delivered: { name: "In use", means: "Delivered and working, according to the source." },
} as const;
export const THEMES_OF = {
  drones: "Counter-drone", air: "Air defence", infrastructure: "Infrastructure", cyber: "Cyber", navigation: "GPS and navigation",
  space: "Space", arctic: "Arctic", industry: "Industry and funding",
} as const;
export interface Decision {
  id: string;
  /** The day it was decided, signed or published. */
  d: string;
  /** Countries, as ISO codes; none for the EU or NATO as a whole. */
  c: string[];
  /** Decided by the EU, or together with it. */
  eu?: true;
  who: string;
  themes: (keyof typeof THEMES_OF)[];
  stage: keyof typeof STAGES;
  title: string;
  what: string;
  why: string;
  sources: { n: string; u: string }[];
}
/** A date ahead, with what happens then. */
export interface Ahead { d: string; to?: string; title: string; note: string; u: string }

export const DECISIONS: Decision[] = [
  {
    id: "pl-border-drones", d: "2026-12-22", c: ["PL"], who: "Poland", themes: ["drones", "infrastructure"], stage: "funded",
    title: "Poland extends drone detection along its whole eastern border",
    what: "The interior ministry sets aside 200 million zloty, about 48 million dollars, to watch for low-flying drones along nearly 1,200 km of border with Russia, Belarus and Ukraine. The equipment goes on 26 towers of the border guard. The aim is to finish by the end of 2027.",
    why: "Small drones that fly low are hard to see on ordinary radar, and one has just crashed near Hrubieszów. The money is for finding drones. The reports say nothing about who stops them.",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2026/12/27/poland-to-extend-drone-detection-network-along-entire-eastern-border/" }, { n: "Defence Matters", u: "https://defencematters.eu/poland-border-guard-drone-detection-expansion-200-million/" }],
  },
  {
    id: "eu-edip-first", d: "2026-12-21", c: [], eu: true, who: "European Union", themes: ["industry", "air", "drones"], stage: "funded",
    title: "EU pays for the first joint weapons purchases under its new defence programme",
    what: "The Commission grants 61.2 million euros to five joint purchases by 16 member states and Norway. It expects them to lead to orders of at least 11.2 billion euros for missiles, counter-drone systems, torpedoes and naval mines. Denmark, Germany, Poland and the Baltic states each take part in at least one.",
    why: "The grants are small, but they decide who buys together, and countries that buy together tend to stay with the same system for decades. The next round also covers air defence, ships, command systems and space.",
    sources: [{ n: "European Commission", u: "https://defence-industry-space.ec.europa.eu/commission-allocates-eur612-million-boost-europes-common-procurement-under-european-defence-industry-2026-12-21_en" }, { n: "Defence Industry Europe", u: "https://defence-industry.eu/eu-awards-first-e61-2-million-in-joint-procurement-grants-expecting-at-least-e11-22-billion-in-weapons-purchases/" }],
  },
  {
    id: "dk-sampt", d: "2026-12-18", c: ["DK"], who: "Denmark", themes: ["air", "industry"], stage: "decided",
    title: "Denmark buys more long-range air defence",
    what: "The government and the parties behind the defence agreement buy more SAMP/T systems and missiles for about 8 billion kroner from 2026 to 2035. The number of systems and the delivery dates are secret. Denmark and France also declare an ambition to make and maintain the missiles in Denmark.",
    why: "It adds to the protection against ballistic missiles that Denmark chose in 2025, with the first systems due from 2028. Making missiles in Denmark is an ambition so far, not an agreement to build anything.",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2026/12/19/denmark-to-buy-more-samp-t-systems-to-counter-ballistic-missiles/" }, { n: "Nordisk Post", u: "https://www.nordiskpost.com/2026/12/19/denmark-air-defence-more-samp-t-systems/" }],
  },
  {
    id: "de-committee-dec", d: "2026-12-16", c: ["DE"], who: "Germany", themes: ["industry", "air", "drones", "space"], stage: "decided",
    title: "Germany clears 20.7 billion euros of defence purchases in one day",
    what: "The Bundestag's budget committee approved 15 projects, among them early-warning satellites against missiles, work on the Patriot systems, Taurus Neo missiles, Leopard 2 tanks, rocket artillery and counter-drone systems for about 100 million euros. It turned down most of a set of projects for sensors and defence in space.",
    why: "Contracts above 25 million euros can only be signed once this committee has agreed, so its last meeting of the year shows what Germany will buy next. Counter-drone systems get about 100 million of the 20.7 billion.",
    sources: [{ n: "German defence ministry", u: "https://www.bmvg.de/de/presse/investitionen-materieller-aufwuchs-streitkraefte-6184386" }, { n: "Defence24", u: "https://defence24.com/defence-policy/space-deep-strike-capability-and-modernisation-of-the-patriot-systems-eur20-billion-in-bundeswehr-procurement" }],
  },
  {
    id: "eu-ua-industry", d: "2026-12-17", c: ["UA"], eu: true, who: "European Union and Ukraine", themes: ["industry", "drones", "air"], stage: "agreed",
    title: "EU and Ukraine agree to build drone and missile defences together",
    what: "Ursula von der Leyen and Volodymyr Zelensky signed a memorandum on joint production of defences against drones and missiles. The Commission moves 1 billion euros from loans into grants that help industry make more, and wants Ukraine to get equipment in 2027.",
    why: "Ukraine knows what works against drones, and Europe has the money and the factories. A memorandum is not an order, so the first grants will show how much of it is real.",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2026/12/17/eu-ukraine-defense-industry-pact/" }],
  },
  {
    id: "dk-threat-2026", d: "2026-12-16", c: ["DK"], who: "Denmark's Defence Intelligence Service", themes: ["infrastructure", "cyber", "arctic"], stage: "assessment",
    title: "Danish intelligence expects more sabotage and rising tension in the Baltic",
    what: "The yearly assessment still calls a limited Russian attack on a NATO country unlikely, but says that the risk is rising. It expects more sabotage and destructive cyber attacks, and more friction in the Arctic. This comes from press reports, not from the assessment itself.",
    why: "It is the official Danish view, so it is likely to weigh on budgets and laws in the coming year. The wording matters: \"unlikely but rising\" is easily turned into a forecast of war, which it is not.",
    sources: [{ n: "Latin Times, citing Ritzau and Europa Press", u: "https://www.latintimes.com/denmark-warns-rising-baltic-russia-nato-tensions-602966" }],
  },
  {
    id: "eu-iris2-launches", d: "2026-12-10", c: [], eu: true, who: "European Union", themes: ["space", "cyber"], stage: "negotiating",
    title: "EU reserves 22 rocket launches for its own secure satellite network",
    what: "The Commission has signed a first letter with Arianespace for 22 launches of the IRIS² network. The final contracts are still being negotiated. The 348 satellites are due to go up from 2029 to 2032.",
    why: "Governments and armed forces in Europe lean on American satellites for secure links. IRIS² is meant to change that, but not before the end of the decade.",
    sources: [{ n: "European Spaceflight", u: "https://europeanspaceflight.com/eu-preparing-to-award-arianespace-22-launch-contract-for-iris2/" }],
  },
  {
    id: "de-budget-2027", d: "2026-11-27", c: ["DE"], who: "Germany", themes: ["industry"], stage: "funded",
    title: "Germany passes a 139 billion euro defence budget for 2027",
    what: "The Bundestag passed the budget with about 139.4 billion euros for defence, of which 29.6 billion come from the special fund for the armed forces. More than 60 billion go to equipment, and 11.6 billion to support for Ukraine.",
    why: "With the money settled before the year begins, orders can start in January. What slows Germany down now is factories, staff and approvals more than money.",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2026/11/28/germany-budget-defense-spending/" }],
  },
  {
    id: "gl-nato-mission", d: "2026-12-09", c: ["GL"], who: "Greenland", themes: ["arctic"], stage: "proposal",
    title: "Greenland wants a permanent NATO mission",
    what: "Prime minister Jens-Frederik Nielsen told Reuters that his government is working on having a NATO mission on the island. NATO declined to comment, and there had been no discussion in the alliance of a permanent one.",
    why: "It would make the defence of Greenland a task for all allies instead of a matter between Copenhagen and Washington. NATO decides by consensus, so every ally would have to agree.",
    sources: [{ n: "Reuters, in WHTC", u: "https://whtc.com/2026/12/09/exclusive-greenland-seeks-nato-mission-as-us-yet-to-give-timeline-for-new-bases/" }, { n: "The Defense Post", u: "https://thedefensepost.com/2026/12/11/greenland-permanent-nato-mission/" }],
  },
];

export const AHEAD: Ahead[] = [
  { d: "2026-12-31", title: "EU countries should have begun the move to encryption that quantum computers cannot break", note: "A recommendation from the Commission and the member states. Critical infrastructure should be done by the end of 2030.", u: "https://industrialcyber.co/regulation-standards-and-compliance/eu-begins-coordinated-effort-for-member-states-to-switch-critical-infrastructure-to-quantum-resistant-encryption-by-2030/" },
  { d: "2027-01-20", to: "2027-01-21", title: "NATO's chiefs of defence meet in Brussels", note: "On readiness, digital warfare and support for Ukraine. Press conference on the second day.", u: "https://www.nato.int/en/news-and-events/events/media-advisories/2026/12/18/military-committee-in-chiefs-of-defence-session" },
  { d: "2027-02-16", title: "Deadline for the EU's next round of joint purchases", note: "150 million euros for air defence, ships, vehicles, command systems and space.", u: "https://defence-industry-space.ec.europa.eu/commission-allocates-eur612-million-boost-europes-common-procurement-under-european-defence-industry-2026-12-21_en" },
  { d: "2027-03-01", to: "2027-03-03", title: "Enforce Tac, Nuremberg", note: "Trade fair for armed forces and police, closed to the public. Some reports still give 2 to 4 March.", u: "https://www.enforcetac.com/en/press/press-releases/2026/leading-fair-gains-strategic" },
  { d: "2027-03-09", to: "2027-03-12", title: "DSEI Germany, Hanover", note: "First edition of a new defence fair.", u: "https://www.hannover.de/Wirtschaft-Wissenschaft/Messen-Kongresse/Top-Messen/DSEI-Germany-2027" },
  { d: "2027-06-14", to: "2027-06-20", title: "Paris Air Show, Le Bourget", note: "Governments and makers often announce orders here.", u: "https://www.siae.fr/en/practical-info" },
  { d: "2027-07-05", to: "2027-07-09", title: "Bundestag's last sitting week before the summer", note: "Large German defence contracts need a vote in its budget committee. The next sitting week starts on 6 September.", u: "https://dserver.bundestag.de/btd/21/048/2104850.pdf" },
  { d: "2027-08-31", to: "2027-09-03", title: "MSPO, Kielce", note: "Poland's main defence fair.", u: "https://www.gov.uk/government/publications/defence-event-and-exhibition-support/defence-export-exhibition-event-calendar" },
  { d: "2027-09-07", to: "2027-09-10", title: "DSEI UK, London", note: "One of Europe's largest defence fairs.", u: "https://www.dsei.co.uk/exhibit" },
];

/** What has to happen before a country can buy, so that a reader can tell a plan from an order. */
export const POWER: Record<string, { steps: string[]; note: string; sources: { n: string; u: string }[] }> = {
  DK: {
    steps: ["The Chief of Defence recommends what to buy.", "The government and the parties behind the defence agreement decide.", "Parliament's Finance Committee approves the money.", "The defence ministry's procurement agency, FMI, buys it."],
    note: "Urgent purchases can be paid from the Acceleration Fund: 50 billion kroner for 2025 and 2026, then 10 billion a year until 2033. That means more direct orders and fewer tenders.",
    sources: [{ n: "Danish government", u: "https://regeringen.dk/aktuelt/nyheder/2025/forsvarsforligskredsen-enige-om-historisk-investering-i-jordbaserede-luft-og-missilforsvarssystemer/" }, { n: "DLA Piper", u: "https://denmark.dlapiper.com/en/news/acceleration-fund-new-billion-kroner-fund-strengthen-danish-armed-forces-combat-capabilities" }],
  },
  PL: {
    steps: ["The defence ministry decides what is needed.", "A foreign supplier may have to agree to invest in Poland, called offset. The Cabinet approves that agreement.", "The Armament Agency signs the order, after the offset agreement is in force."],
    note: "Much of the money now comes as EU loans, 43.7 billion euros in all, paid out each April and October until 2030. The government wants almost 90% of it spent in Poland.",
    sources: [{ n: "Lexology", u: "https://www.lexology.com/library/detail.aspx?g=4b69b089-bf79-44d7-a2b5-778421f97e77" }, { n: "MILMAG", u: "https://milmag.pl/en/safe-contracts-for-medium-satellite-terminals-and-additional-lotr-kleszcz-systems/" }, { n: "Notes from Poland", u: "https://notesfrompoland.com/2026/05/08/poland-signs-agreement-with-eu-for-e44-billion-in-safe-defence-loans/" }],
  },
  DE: {
    steps: ["The procurement office, BAAINBw, prepares the purchase and the defence ministry checks it.", "Above 25 million euros, the Bundestag's budget committee has to agree.", "Only then can the contract be signed."],
    note: "Drones over Germany are a shared task: the states' police in general, the Federal Police at airports, and the armed forces at their own sites.",
    sources: [{ n: "German defence ministry", u: "https://www.bmvg.de/de/beschaffung-25-millionen-euro-vorlagen" }, { n: "OSW, August 2026", u: "https://www.osw.waw.pl/en/publikacje/analyses/2026-08-06/armed-drone-found-leipzig-airport" }],
  },
  UA: {
    steps: ["The Defence Procurement Agency signs up makers and lists their products in an online marketplace, DOT-Chain Defence.", "Units at the front choose what they need from it.", "The state pays once it has been delivered."],
    note: "This covers drones and similar equipment, not everything Ukraine buys. Goods in stock took about 10 days to arrive, the ministry said in March 2026.",
    sources: [{ n: "Ukraine's defence ministry", u: "https://mod.gov.ua/en/news/combat-brigades-received-500-000-items-including-drones-ground-robotic-systems-and-other-equipment-through-dot-chain-defence" }],
  },
};

const DAY = 86_400_000;
export const KEEP_DAYS = 45;
/** Those recent enough to show, newest first. */
export const current = (all: Decision[], today: string) =>
  all.filter((x) => x.d <= today && Date.parse(today) - Date.parse(x.d) <= KEEP_DAYS * DAY).sort((a, b) => b.d.localeCompare(a.d));
export const ahead = (all: Ahead[], today: string) => all.filter((x) => (x.to ?? x.d) >= today).sort((a, b) => a.d.localeCompare(b.d));

const ABOUT: [keyof typeof THEMES_OF, RegExp][] = [
  ["drones", /drone/i], ["air", /missile|air defence|airspace/i], ["cyber", /cyber|hack|ransom/i], ["navigation", /\bGPS\b|jamming/i],
  ["infrastructure", /cable|pipeline|power|grid|refinery|port\b|airport/i],
];
/** Decisions on the same subject by or about the country where something happened, newest first. It does not say that one led to the other. */
export function related(s: Pick<Story, "c" | "title" | "short">, all: Decision[]): Decision[] {
  const on = ABOUT.filter(([, re]) => re.test(`${s.title} ${s.short}`)).map(([t]) => t);
  return all.filter((x) => s.c && x.c.includes(s.c) && x.stage !== "assessment" && x.themes.some((t) => on.includes(t)));
}

/** The dates as a calendar that a phone can subscribe to. */
export function calendar(all: Ahead[], stamp: string): string {
  const plain = (d: string) => d.replaceAll("-", "");
  const esc = (t: string) => t.replace(/[\\;,]/g, "\\$&").replace(/\n/g, "\\n");
  // Lines are at most 75 bytes; a longer one goes on after a line break and a space.
  const fold = (line: string) => {
    const out = [""];
    for (const ch of line) {
      if (new TextEncoder().encode(out.at(-1) + ch).length > 74) out.push("");
      out[out.length - 1] += ch;
    }
    return out.join("\r\n ");
  };
  const next = (d: string) => new Date(Date.parse(d) + DAY).toISOString().slice(0, 10);
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//ODIN's EYE//Dates ahead//EN", "X-WR-CALNAME:ODIN's EYE", "REFRESH-INTERVAL;VALUE=DURATION:P1D", "X-PUBLISHED-TTL:P1D",
    ...all.flatMap((x) => ["BEGIN:VEVENT", `UID:${plain(x.d)}-${x.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 40)}@odins-eye`, `DTSTAMP:${stamp.replace(/[-:]|\.\d+/g, "")}`,
      `DTSTART;VALUE=DATE:${plain(x.d)}`, `DTEND;VALUE=DATE:${plain(next(x.to ?? x.d))}`, `SUMMARY:${esc(x.title)}`, `DESCRIPTION:${esc(`${x.note}\n${x.u}`)}`, `URL:${x.u}`, "TRANSP:TRANSPARENT", "END:VEVENT"]),
    "END:VCALENDAR", ""].map(fold).join("\r\n");
}

/** A decision as text to paste into a message. */
export function decisionText(x: Decision): string {
  const day = new Date(x.d).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  return [x.title, "", `${sentences(x.what, 2)} ${sentences(x.why, 1)}`, "", `Stage: ${STAGES[x.stage].name.toLowerCase()}. ${STAGES[x.stage].means}`, `Date: ${day}`, "Sources:", ...x.sources.map((s) => `${s.n}: ${s.u}`)].join("\n");
}
