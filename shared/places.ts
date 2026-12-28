/** The countries and regions with a page of their own, in the order of the buttons. */
export interface Place {
  id: string;
  /** On the button. */
  name: string;
  /** In a sentence, after "in", "into" or "over". */
  long: string;
  /** ISO codes. More than one makes it a region. */
  c: string[];
  /** West, south, east, north, for the map. */
  box: [number, number, number, number];
  /** The hand-kept list of border violations covers it. Elsewhere a zero would only mean that nobody counted. */
  listed?: true;
  /** Its waters: names of seas in the list of attacks on ships, and the area in which events at sea count as here. */
  seas?: { names: string[]; box: [number, number, number, number] };
}
const BALTIC: Place["seas"] = { names: ["Baltic Sea"], box: [9, 53, 31, 66] };

export const PLACES: Place[] = [
  { id: "DK", name: "Denmark", long: "Denmark", c: ["DK"], box: [7.5, 54.3, 15.5, 58], listed: true, seas: BALTIC },
  { id: "nordics", name: "Nordics", long: "the Nordic countries", c: ["DK", "SE", "NO", "FI", "IS", "FO", "GL", "AX", "SJ"], box: [-25, 54, 32, 72], listed: true, seas: BALTIC },
  {
    id: "eu", name: "Europe (EU)", long: "EU countries", box: [-11, 35, 34, 66], listed: true, seas: BALTIC,
    c: ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "AX"],
  },
  { id: "DE", name: "Germany", long: "Germany", c: ["DE"], box: [5.5, 47, 15.5, 55.3], listed: true },
  { id: "PL", name: "Poland", long: "Poland", c: ["PL"], box: [13.5, 48.8, 25, 55.2], listed: true },
  { id: "UA", name: "Ukraine", long: "Ukraine", c: ["UA"], box: [22, 44, 41, 53], seas: { names: ["Black Sea"], box: [30.3, 42.5, 42, 47.5] } },
  { id: "FR", name: "France", long: "France", c: ["FR"], box: [-5.5, 41, 10, 51.5] },
  { id: "GB", name: "UK", long: "the UK", c: ["GB"], box: [-9, 49.5, 3, 61] },
  { id: "CA", name: "Canada", long: "Canada", c: ["CA"], box: [-141, 42, -52, 75] },
  { id: "US", name: "U.S.", long: "the United States", c: ["US"], box: [-126, 24, -66, 50] },
  {
    id: "middle-east", name: "Middle East", long: "the Middle East", c: ["IL", "PS", "LB", "SY", "IQ", "IR", "JO", "SA", "YE", "OM", "AE", "QA", "BH", "KW", "EG"], box: [25, 11, 63, 38],
    seas: { names: ["Persian Gulf", "Gulf of Oman", "Red Sea", "Gulf of Aden", "Arabian Sea"], box: [32, 10, 63, 31] },
  },
  {
    id: "apac", name: "APAC", long: "Asia-Pacific", box: [65, -45, 179, 50],
    c: ["JP", "KR", "KP", "CN", "TW", "HK", "MO", "MN", "SG", "MY", "ID", "PH", "VN", "TH", "MM", "KH", "LA", "BN", "TL", "IN", "PK", "BD", "LK", "NP", "BT", "MV", "AU", "NZ", "PG", "FJ", "SB", "VU", "WS", "TO", "NC", "PF"],
  },
];
export const placeById = (id: string) => PLACES.find((p) => p.id === id) ?? PLACES[0];

/** Whether something happened there. What happened at sea has no country and counts by where it was. */
export function isIn(p: Place, c: string | undefined, [x, y]: [number, number]): boolean {
  if (c) return p.c.includes(c);
  const b = p.seas?.box;
  return !!b && x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3];
}
