/**
 * Open public tenders for defence and for protection against drones, from TED, the EU's tender site. The selection is by
 * subject, for all of Europe, and made by rules: scripts/read-tenders.ts asks, `pickTenders` sorts out what does not fit.
 */
export interface Tender {
  /** TED's number of the latest notice. */
  id: string;
  subject: Subject;
  country: string;
  buyer: string;
  title: string;
  /** The buyer's own title, when `title` is a translation or only names the kind of purchase. */
  own?: string;
  published: string;
  /** Last day for bids, or for requests to take part. */
  closes?: string;
  /** Only the first round closes then: asking to take part. */
  first?: true;
  /** The buyer asks the market or announces a plan: there is nothing to bid on yet. */
  early?: true;
  value?: string;
}
export const SUBJECTS = {
  counter: "Counter-drone", ew: "Jamming and electronic warfare", radar: "Radar and surveillance", drones: "Drones", command: "Command and communications",
} as const;
type Subject = keyof typeof SUBJECTS;

/** What the search on TED returns, as far as it is used. */
export type Notice = Record<string, any> & { "publication-number": string };

const COUNTER = /neutrali[sz]\w*.*(bsp|bezza[łl]og|drone|uas)|(contracarare|combatere).*(aeronave|dron)|c-?uas\b|counter[ -]?(uas|uav|drone)|anti-?dron|drohnen(abwehr|detek)|drone detection|droneforsvar|lutte.*drone/i;
const NOT = /meteorolog|weather|avalanche|marine radar|camera|cámara|simulator|heating|gtb des b|nettoyage|propreté/i;
const MILITARY = /defen[cs]e|defensie|difesa|defensa|obron|obran|apărări|aparari|forsvar|försvar|puolustusv|bundeswehr|verteidigung|armed forces|defence forces|military|militär|border guard|grenzschutz/i;

/** English titles, written by hand, for what the buyers call things in their own language. */
const ENGLISH: [RegExp, string][] = [
  [/Detekcji i Neutralizacji BSP na obiektach KSE/i, "Threat detection and counter-drone systems for Poland's power grid"],
  [/neutralizacji Bezzałogowych.*PGE GiEK/i, "Drone detection and neutralisation for two coal mines and three power plants"],
  [/stacjonarnego urządzenia do detekcji i neutralizacji/i, "Fixed system to detect and stop drones"],
  [/SISTEM DE CONTRACARARE A AERONAVELOR F/i, "Counter-drone system for the border police"],
  [/Sistem pasiv C-UAS/i, "Passive counter-drone system"],
  [/Radar PSR\/MSSR Mode S Mihail Kog/i, "Air traffic radar near Constanța"],
  [/integrat de comunicatii pentru nava/i, "Communications system for a ship, delivered and installed"],
  [/electrono?.?optic și acustic de evaluare/i, "Optical and acoustic system to score firing and bombing practice"],
  [/Micro-UAS Procurement/i, "Small drones for the border guard"],
  [/FPV prostředky/i, "FPV drones for the defence ministry"],
  [/ISR og FPV droner/i, "Reconnaissance and FPV drones"],
  [/Kenya.*jammer/i, "14 jammers for Kenya's armed forces, under an EU support measure"],
  [/radars primaires pour la Navigation A/i, "Primary radars for air traffic control, with upkeep"],
  [/Kontrollsoftware für militärische Satelliten/i, "Control software for military satellites"],
];

const one = (v: any): any => (v && typeof v === "object" && !Array.isArray(v) ? one(v.eng ?? Object.values(v)[0]) : Array.isArray(v) ? v[0] : v);
const day = (v: any): string | undefined => one(v)?.slice(0, 10);

/** Which subject a notice belongs to, if any. */
export function subjectOf(n: Notice): Subject | undefined {
  const title = String(one(n["notice-title"]) ?? "");
  const cpv: string[] = n["classification-cpv"] ?? [];
  const has = (...codes: string[]) => cpv.some((c) => codes.some((x) => c.startsWith(x)));
  if (COUNTER.test(title)) return "counter";
  if (NOT.test(title)) return undefined;
  const military = (n["main-activity"] ?? []).includes("defence") || MILITARY.test(`${one(n["buyer-name"])} ${title}`);
  if (military && /satellit/i.test(title)) return "command";
  if (/jammer|electronic warfare/i.test(title)) return "ew";
  if (!military) return has("35722", "35723", "38115") ? "radar" : undefined;
  if (has("3573")) return "ew";
  if (has("3572", "38115")) return "radar";
  if (has("35613")) return "drones";
  if (has("3571", "35700")) return "command";
  return undefined;
}

/** The open tenders, soonest first; of several notices about one purchase only the latest. */
export function pickTenders(notices: Notice[], today: string): Tender[] {
  const seen = new Set<string>();
  const list: Tender[] = [];
  for (const n of [...notices].sort((a, b) => String(b["publication-date"]).localeCompare(a["publication-date"]))) {
    const [, kind = "", ...rest] = String(one(n["notice-title"]) ?? "").split(" – ");
    const own = rest.join(" – ").trim();
    const buyer = String(one(n["buyer-name"]) ?? "");
    const key = one(n["procedure-identifier"]) ?? `${buyer}|${own}`;
    if (seen.has(key) || seen.has(`${buyer}|${own}`)) continue;
    seen.add(key).add(`${buyer}|${own}`);
    const subject = subjectOf(n);
    if (!subject) continue;
    const bids = day(n["deadline-receipt-tender-date-lot"]);
    const asks = day(n["deadline-receipt-request-date-lot"]);
    const early = String(n["notice-type"]).startsWith("pin");
    const closes = bids ?? asks;
    const published = String(n["publication-date"]).slice(0, 10);
    if (closes ? closes < today : Date.parse(today) - Date.parse(published) > 60 * 86_400_000) continue;
    // A list that stays open for years is no tender with a deadline.
    if (closes && Date.parse(closes) - Date.parse(today) > 400 * 86_400_000) continue;
    const title = ENGLISH.find(([re]) => re.test(own))?.[1];
    const amount = Number(one(n["estimated-value-proc"]) ?? one(n["estimated-value-lot"]));
    const currency = one(n["estimated-value-cur-proc"]) ?? one(n["estimated-value-cur-lot"]);
    list.push({
      id: n["publication-number"], subject, country: String(one(n["buyer-country"]) ?? ""), buyer, published,
      title: title ?? kind, ...(own && own !== title && { own }), closes, ...(!bids && asks && { first: true as const }), ...(early && { early: true as const }),
      ...(amount > 0 && currency && { value: `${amount >= 1e6 ? `${(amount / 1e6).toFixed(1).replace(/\.0$/, "")} million` : Math.round(amount).toLocaleString("en-GB")} ${currency}` }),
    });
  }
  return list.sort((a, b) => (a.closes ?? "9").localeCompare(b.closes ?? "9"));
}
