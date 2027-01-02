/**
 * Decisions that change defence and protection in Europe, picked and written by hand after reading the reports. An
 * incident shows what happened; this shows what governments, the EU and NATO do about it. It is a selection, not a
 * complete list. `what` holds facts from the sources listed, `why` is an assessment, and `stage` never goes further than
 * the sources do: a plan is not a contract, and a contract is not a system in use.
 */
import { sentences, type Story } from "./brief.ts";

export const STAGES = {
  assessment: { name: "Official assessment", means: "An authority's judgement. Nothing has been decided." },
  proposal: { name: "Proposed", means: "On the table. The final decision has not been made." },
  negotiating: { name: "Being negotiated", means: "The parties are still working out the terms." },
  agreed: { name: "Agreed in principle", means: "A declaration or memorandum. No order has been placed." },
  decided: { name: "Decided", means: "The decision is made. A signed contract has not been reported." },
  funded: { name: "Money set aside", means: "The money is approved or granted. Delivery comes later." },
  contract: { name: "Contract signed", means: "Ordered, but not yet delivered." },
  delivered: { name: "In use", means: "Delivered and working, according to the source." },
} as const;
export const THEMES_OF = {
  drones: "Counter-drone", infrastructure: "Sea and infrastructure", ew: "Jamming and electronic warfare", air: "Air defence",
  aircraft: "Aircraft", cyber: "Cyber", space: "Space", arctic: "Arctic", industry: "Budgets and industry",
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
  /** Days to keep it, for a programme that is still under way. */
  keep?: number;
}
/** A date ahead, with what happens then. */
export interface Ahead { d: string; to?: string; title: string; note: string; u: string }

export const DECISIONS: Decision[] = [
  {
    id: "fi-drone-radar", d: "2026-12-29", c: ["FI"], who: "Finland", themes: ["drones"], stage: "decided",
    title: "Finland's government approves the purchase of radars against drones",
    what: "The government has authorised a purchase worth about 80 million euros from the Dutch company Robin Radar Systems. It is part of the programme to develop Finland's air defence. The number of radars and the delivery dates are not public.",
    why: "Small drones are hard to see for radars built to find aircraft. Finland has a long border with Russia, and in the week before it shot down a Russian cruise missile over its own territory.",
    sources: [{ n: "Army Technology", u: "https://www.army-technology.com/news/finland-drones-radar-acquisition/" }],
  },
  {
    id: "pl-passive-radars", d: "2026-12-29", c: ["PL"], who: "Poland", themes: ["air"], stage: "contract",
    title: "Poland buys radars that listen instead of sending",
    what: "The Armament Agency has signed a contract worth 89 million zloty, about 21 million dollars, with the Polish company XY-Sensing. The radars use radio and television signals that bounce off aircraft, to find small objects that fly low over the eastern border. They are due in service in early 2028.",
    why: "A radar that sends nothing is hard to find and attack. It can fill gaps at low altitude, where drones cross the border.",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2026/12/30/poland-xy-sensing-passive-radars/" }],
  },
  {
    id: "jp-budget-2027", d: "2026-12-25", c: ["JP"], who: "Japan", themes: ["drones", "industry"], stage: "proposal",
    title: "Japan's Cabinet approves a record defence budget with more for drones",
    what: "The draft for the year from April is more than 13.4 trillion yen, about 77 billion euros. Of that, 400 billion yen is for developing and mass-producing drones for reconnaissance, targeting and attack. The navy gets a new unit for uncrewed vehicles.",
    why: "Japan wants drones in large numbers, to deter China. It is still a draft budget.",
    sources: [{ n: "Euronews", u: "https://www.euronews.com/2026/12/25/japan-approves-a-record-773-billion-defence-budget" }],
  },
  {
    id: "pl-narew-radars", d: "2026-12-23", c: ["PL"], who: "Poland", themes: ["air"], stage: "contract",
    title: "Poland orders 46 radars for its short-range air defence",
    what: "The contract is worth about 8.3 billion zloty, around 2 billion euros. The Polish company PIT-RADWAR makes the radars, which guide missiles to their targets in the Narew programme. Deliveries are expected from 2030 to 2036.",
    why: "Radars decide how many targets an air defence can handle at once, and this order stays with Polish industry. The first of them are still years away.",
    sources: [{ n: "Defence Matters", u: "https://defencematters.eu/poland-hanna-radar-narew-air-defence-contract/" }],
  },
  {
    id: "ua-ew-drones-2026", d: "2026-12-22", c: ["UA"], who: "Ukraine", themes: ["ew", "drones"], stage: "contract",
    title: "Ukraine tripled its orders for electronic warfare in 2026",
    what: "The defence ministry says that its procurement agency ordered three times as many electronic warfare systems as in 2025, five times as many interceptor drones and 3.3 times as many drones steered through a fibre-optic cable. It gives no numbers or sums.",
    why: "It shows what the front asks for: more jamming, more drones that hunt drones, and more drones that cannot be jammed. What Ukraine buys today is often what other countries ask for later.",
    sources: [{ n: "Ministry of Defence of Ukraine", u: "https://mod.gov.ua/en/news/ukraine-drone-procurement-doubled-2026" }, { n: "The Defense Post", u: "https://thedefensepost.com/2026/12/23/ukraine-drone-procurement-2026/" }],
  },
  {
    id: "us-ndaa-2027", d: "2026-12-20", c: ["US"], who: "United States", themes: ["industry"], stage: "proposal",
    title: "U.S. Congress ends the year without a defence policy law",
    what: "The House rejected the compromise text of the yearly defence act on 16 December. The Senate failed on 20 December to open debate on its own version. A stopgap law keeps most agencies funded until 19 March 2027.",
    why: "New rules and programmes that need the act have to wait until Congress agrees.",
    sources: [{ n: "NDAA tracker", u: "https://ndaa.ai/updates/2026-12-08" }],
  },
  {
    id: "sa-missile-warning", d: "2026-12-18", c: ["SA"], who: "United States and Saudi Arabia", themes: ["space", "air"], stage: "proposal",
    title: "U.S. clears a possible 12 billion dollar missile warning system for Saudi Arabia",
    what: "The State Department told Congress about a possible sale of satellites that spot ballistic missile launches, with ground stations and secure links. No supplier has been chosen; there will be a competition.",
    why: "Few countries can see missile launches from space themselves. Saudi Arabia faces missiles from Iran and has been attacked by the Houthis.",
    sources: [{ n: "Defence Industry Europe", u: "https://defence-industry.eu/u-s-state-department-approves-possible-12-billion-sale-of-space-based-missile-warning-system-to-saudi-arabia/" }],
  },
  {
    id: "gb-drone-powers", d: "2026-12-18", c: ["GB"], who: "United Kingdom", themes: ["drones"], stage: "decided",
    title: "British forces get the power to stop drones at defence sites",
    what: "The Armed Forces Act 2026 lets defence personnel use approved equipment to detect and defeat drones that threaten defence sites, property and activities anywhere in the country. Airspace closed to drones grows from 44 defence sites by another 155.",
    why: "Seeing a drone is of little use if nobody on the base may stop it. The law settles who may.",
    sources: [{ n: "Unmanned Airspace", u: "https://www.unmannedairspace.info/counter-uas-systems-and-policies/new-c-uas-policy-to-protect-military-sites-becomes-law-in-the-uk/" }],
  },
  {
    id: "nato-patriot-interceptors", d: "2026-12-15", c: ["DE", "NL", "ES", "SE"], who: "Germany, the Netherlands, Spain and Sweden", themes: ["air", "industry"], stage: "contract",
    title: "Four countries order Patriot interceptors through NATO",
    what: "NATO's procurement agency has signed a contract worth 2.42 billion euros with COMLOG, a joint venture of Raytheon and MBDA. The missiles will be made at a new plant in Schrobenhausen, Bavaria. The reports give no delivery dates.",
    why: "Interceptors are scarce, and a plant in Germany makes Europe less dependent on deliveries from the United States. It is the first order under a five-year agreement, so more can follow.",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2026/12/15/nato-patriot-interceptors/" }, { n: "European Pravda", u: "https://www.eurointegration.com.ua/eng/news/2026/12/15/7252159/" }],
  },
  {
    id: "ee-defence-plan", d: "2026-12-15", c: ["EE"], who: "Estonia", themes: ["air", "aircraft"], stage: "proposal",
    title: "Estonia wants to put off defence against ballistic missiles",
    what: "The defence minister's new plan to 2035 sets aside about 27 billion euros. It postpones the choice between Patriot, SAMP/T and David's Sling, adds radars and a brigade for short- and medium-range air defence, and proposes six light fighters. The government has not approved it yet.",
    why: "It shows what a small country on Russia's border puts first when money is short: more radars and defence at short and medium range before protection against ballistic missiles.",
    sources: [{ n: "Grosswald", u: "https://www.grosswald.org/signal-no-211-estonia-postpones-ballistic-missile-defence-six-light-fighters-proposed/" }],
  },
  {
    id: "fr-interceptors", d: "2026-12-14", c: ["FR"], who: "France", themes: ["drones"], stage: "funded",
    title: "France picks eight teams to develop drones that stop drones",
    what: "The procurement agency, DGA, has set aside 18.7 million euros for light interceptor drones. Eight teams are in the first phase, five of them led by French companies. Tests are planned for 2027, and an order can follow.",
    why: "France says what it has today falls short in both numbers and cost. More than one team can win, and one of them was founded only last year.",
    sources: [{ n: "Zone Militaire (in French)", u: "https://www.opex360.com/2026/12/14/le-ministere-des-armees-met-huit-industriels-en-concurrence-pour-developper-un-drone-intercepteur/" }],
  },
  {
    id: "pl-f16-ew", d: "2026-12-08", c: ["PL"], who: "Poland and seven other countries", themes: ["ew", "aircraft"], stage: "contract",
    title: "More F-16s get a new system against radar and missiles",
    what: "L3Harris says it has a contract worth 544 million dollars from Lockheed Martin for more Viper Shield systems, which protect F-16s by jamming radar and missiles. Eight countries have chosen it, among them Poland, and 279 systems are now on order.",
    why: "Protection against modern air defence decides whether older fighters stay useful. The figures come from the maker.",
    sources: [{ n: "Defence Industry Europe", u: "https://defence-industry.eu/l3harris-says-it-won-544-million-contract-for-f-16-viper-shield-electronic-warfare-systems/" }],
  },
  {
    id: "eu-cyber-act", d: "2026-12-03", c: [], eu: true, who: "European Union", themes: ["cyber"], stage: "negotiating",
    title: "EU countries want to vet risky technology suppliers one by one",
    what: "A new compromise text for the revised Cybersecurity Act drops the power to label whole countries as high risk. The Commission would judge single suppliers instead. The member states have not agreed yet, and Parliament still has to take its position.",
    why: "It decides which suppliers may stay in Europe's networks. Talks go on in 2027, so nobody has to change anything yet.",
    sources: [{ n: "The European Post", u: "https://theeuropeanpost.eu/policy-gazette/cybersecurity-act-revision-swaps-high-risk-country-labels-for-vetting/" }],
  },
  {
    id: "se-baltic-drones", d: "2026-10-22", c: ["SE"], who: "Sweden", themes: ["infrastructure"], stage: "delivered", keep: 365,
    title: "Sweden hires uncrewed boats to watch the Baltic Sea",
    what: "Four Saildrone vessels with radar and cameras watch shipping for the Swedish navy for a year. The American company runs them, and the navy decides where they go.",
    why: "Sweden buys surveillance as a service instead of buying ships. The Baltic is where cables and pipelines have been damaged.",
    sources: [{ n: "Baltic Sentinel", u: "https://balticsentinel.eu/8575204/sweden-hires-u-s-private-company-to-patrol-the-baltic-sea" }],
  },
  {
    id: "de-net-interceptors", d: "2026-10-15", c: ["DE"], who: "Germany", themes: ["drones"], stage: "contract", keep: 365,
    title: "Germany orders drones that catch other drones with a net",
    what: "The armed forces confirm the contract but not the price. The trade site hartpunkt puts the first order at about 165 million euros, in a framework that can pass 1.1 billion. The first systems are due in 2027.",
    why: "A net brings the drone down with less risk of falling debris, and leaves it whole for investigators. The systems are meant to protect military sites.",
    sources: [{ n: "Adria Defense", u: "https://www.adriadefense.com/germany-signs-counter-drone-contract-approves-patriot-units/" }],
  },
  {
    id: "ca-arctic-radar", d: "2026-06-22", c: ["CA"], who: "Canada", themes: ["arctic", "air"], stage: "contract", keep: 365,
    title: "Canada buys a long-range radar for the Arctic from Australia",
    what: "Canada signed an agreement with Australia worth 2.5 billion Canadian dollars. The radar sees beyond the horizon, and a first version should work in December 2029.",
    why: "It gives early warning from the U.S. border to the Arctic Circle and replaces much of the old chain of radar stations in the north.",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2026/12/20/norad-modernization-canadas-arctic-defense-overhaul-explained/" }],
  },
  {
    id: "dk-f35", d: "2026-04-21", c: ["DK"], who: "Denmark", themes: ["aircraft"], stage: "contract", keep: 365,
    title: "Denmark's order for 16 more F-35s is settled",
    what: "The order brings the fleet to 43 aircraft by 2030. Eight come in production lot 20, six in lot 21 and two in lot 22.",
    why: "It settles the size of the Danish fighter fleet. Denmark's National Audit Office said in June that the project costs nearly 1.91 billion euros more than first estimated.",
    sources: [{ n: "Militarnyi", u: "https://militarnyi.com/en/news/denmark-expand-f-35a-fleet-43-fighter-jets/" }],
  },
  {
    id: "se-satellites", d: "2026-01-12", c: ["SE"], who: "Sweden", themes: ["space"], stage: "contract", keep: 365,
    title: "Sweden buys its own reconnaissance satellites",
    what: "The Swedish armed forces order about ten satellites with radar and cameras from the Finnish company ICEYE and the American company Planet Labs, with the first due in 2026. Sweden will own and run them.",
    why: "Sweden gets its own view from space, years before its first target of 2030.",
    sources: [{ n: "FlightGlobal", u: "https://www.flightglobal.com/defence/swedish-military-to-field-first-space-based-isr-capability-this-year/165930.article" }],
  },
  {
    id: "pl-border-drones", d: "2026-12-22", c: ["PL"], who: "Poland", themes: ["drones"], stage: "funded",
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
    what: "Ursula von der Leyen and Volodymyr Zelensky signed a memorandum on joint production of defences against drones and missiles. The Commission moves 1 billion euros from loans into grants that help industry make more, and wants Ukraine to get equipment in 2027. Ukraine's government has since approved the draft agreement on how the money is used.",
    why: "Ukraine knows what works against drones, and Europe has the money and the factories. A memorandum is not an order, so the first grants will show how much of it is real.",
    sources: [{ n: "The Defense Post", u: "https://thedefensepost.com/2026/12/17/eu-ukraine-defense-industry-pact/" }, { n: "Defence Industry Europe", u: "https://defence-industry.eu/ukraine-will-spend-e1-billion-of-its-eu-defence-loan-on-drones-missiles-and-air-defence-production/" }],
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
  { d: "2027-01-06", to: "2027-01-08", title: "Planned truce in Ukraine for the Orthodox Christmas", note: "The third of three holiday truces of 48 hours. Some reports let it begin on the evening of 5 January.", u: "https://www.abc.net.au/news/2027-01-01/russia-ukraine-truce-accusations-pows-new-year/107549294" },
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
  all.filter((x) => x.d <= today && Date.parse(today) - Date.parse(x.d) <= (x.keep ?? KEEP_DAYS) * DAY).sort((a, b) => b.d.localeCompare(a.d));
export const ahead = (all: Ahead[], today: string) => all.filter((x) => (x.to ?? x.d) >= today).sort((a, b) => a.d.localeCompare(b.d));

const ABOUT: [keyof typeof THEMES_OF, RegExp][] = [
  ["drones", /drone/i], ["air", /missile|air defence|airspace/i], ["cyber", /cyber|hack|ransom/i], ["ew", /\bGPS\b|jamming/i],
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
