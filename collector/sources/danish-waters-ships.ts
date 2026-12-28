import { Readable } from "node:stream";
import { createInflateRaw } from "node:zlib";
import { defineSource, type GeoFeature, num, point } from "../lib/define.ts";
import { perEdition, said } from "./_direct.ts";

const BUCKET = "https://s3.eu-central-1.amazonaws.com/aisdata.ais.dk/";
/** Working ships only. Yachts, sailing boats and craft of unknown type are left out: their owners are private people. */
const KINDS = new Set([
  "Cargo", "Tanker", "Passenger", "HSC", "Military", "Law enforcement", "Dredging", "Tug", "Towing", "Towing long/wide",
  "SAR", "Pilot", "Anti-pollution", "Diving", "Port tender",
]);
// # Timestamp,Type of mobile,MMSI,Latitude,Longitude,Navigational status,ROT,SOG,COG,Heading,IMO,Callsign,Name,Ship type,…
const TIME = 0, MMSI = 2, LAT = 3, LON = 4, STATUS = 5, SPEED = 7, COURSE = 8, IMO = 10, NAME = 12, KIND = 13, LENGTH = 16, DEST = 19;

/** Splits a CSV line; a name or destination may be quoted and hold commas. */
const cells = (line: string) =>
  line.includes('"') ? [...line.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => m[1]?.replaceAll('""', '"') ?? m[2] ?? "") : line.split(",");

/** The CSV inside a zip with a single entry, unpacked while it downloads. */
async function* unzipped(url: string): AsyncGenerator<Buffer> {
  const res = await fetch(url, { signal: AbortSignal.timeout(220_000) });
  if (!res.ok || !res.body) throw new Error(`HTTP ${res.status} for ${url}`);
  async function* packed() {
    let head: Buffer | undefined = Buffer.alloc(0);
    for await (const part of Readable.fromWeb(res.body as any)) {
      if (!head) {
        yield part;
        continue;
      }
      head = Buffer.concat([head, part]);
      if (head.length < 30) continue;
      if (head.readUInt32LE(0) !== 0x04034b50 || head.readUInt16LE(8) !== 8) throw new Error("not a deflated zip");
      const start = 30 + head.readUInt16LE(26) + head.readUInt16LE(28);
      if (head.length < start) continue;
      yield head.subarray(start);
      head = undefined;
    }
  }
  const from = Readable.from(packed());
  const inflate = createInflateRaw({ chunkSize: 1 << 20 });
  from.on("error", (e) => inflate.destroy(e));
  yield* from.pipe(inflate) as AsyncIterable<Buffer>;
}

/** The last line of every large ship (class A) that has a position. */
export async function lastLines(chunks: AsyncIterable<Buffer>): Promise<Map<string, string>> {
  const last = new Map<string, Buffer>();
  let rest: Buffer = Buffer.alloc(0);
  const scan = (block: Buffer) => {
    const text = block.toString("latin1");
    const seen = new Map<string, [number, number]>();
    for (let a = 0; a < text.length; ) {
      let b = text.indexOf("\n", a);
      if (b < 0) b = text.length;
      // "25/12/2026 00:00:00,Class A,219031856,55.4…": the date has 19 characters.
      if (text.startsWith(",Class A,", a + 19)) {
        const comma = text.indexOf(",", a + 28);
        if (!text.startsWith("91.", comma + 1)) seen.set(text.slice(a + 28, comma), [a, b]);
      }
      a = b + 1;
    }
    for (const [mmsi, [a, b]] of seen) last.set(mmsi, Buffer.from(block.subarray(a, b)));
  };
  for await (const chunk of chunks) {
    const end = chunk.lastIndexOf(10);
    if (end < 0) {
      rest = Buffer.concat([rest, chunk]);
      continue;
    }
    scan(Buffer.concat([rest, chunk.subarray(0, end + 1)]));
    rest = Buffer.from(chunk.subarray(end + 1));
  }
  if (rest.length) scan(rest);
  return new Map([...last].map(([k, v]) => [k, v.toString("utf8").trimEnd()]));
}

export function ship(line: string): GeoFeature | undefined {
  const c = cells(line);
  if (!KINDS.has(c[KIND])) return undefined;
  const [, d, m, y, clock] = c[TIME].match(/^(\d\d)\/(\d\d)\/(\d{4}) (\d\d:\d\d:\d\d)$/) ?? [];
  if (!y) return undefined;
  const speed = num(c[SPEED]);
  const kind = c[KIND] === "HSC" ? "High-speed craft" : c[KIND] === "SAR" ? "Search and rescue" : c[KIND];
  return point(c[LON], c[LAT], {
    title: said(c[NAME]) ?? `${kind} ${c[MMSI]}`,
    label: [kind, speed !== undefined && `${speed} knots`].filter(Boolean).join(", "),
    time: `${y}-${m}-${d}T${clock}Z`,
    url: `https://www.vesselfinder.com/vessels/details/${c[MMSI]}`,
    key: c[MMSI],
    extra: {
      mmsi: c[MMSI],
      imo: said(c[IMO]) ?? null,
      status: said(c[STATUS]) ?? null,
      destination_broadcast: said(c[DEST]) ?? null,
      course_deg: num(c[COURSE]) ?? null,
      length_m: num(c[LENGTH]) ?? null,
    },
  });
}

export default defineSource({
  id: "danish-waters-ships",
  name: "Ships in Danish waters, about 3 days ago",
  repo: "https://www.dma.dk/safety-at-sea/navigational-information/ais-data",
  category: "transport",
  theme: "ships",
  description:
    "Where a working ship was last heard on the newest day that Denmark has published, usually two to three days back. Not live.",
  color: "#4dd8e6",
  cadence: "daily",
  license: "Contains data from the Danish Maritime Authority, free to reuse with this credit",
  async collect(ctx) {
    const month = (back: number) => {
      const d = new Date();
      d.setUTCDate(1);
      d.setUTCMonth(d.getUTCMonth() - back);
      return d.toISOString().slice(0, 7);
    };
    let key: string | undefined;
    for (const back of [0, 1]) {
      const list = await ctx.text(`${BUCKET}?list-type=2&prefix=aisdk-${month(back)}`);
      key ??= [...list.matchAll(/<Key>(aisdk-\d{4}-\d\d-\d\d\.zip)<\/Key>/g)].map((x) => x[1]).sort().at(-1);
    }
    if (!key) throw new Error("no daily file for this month or the last");
    return perEdition(this.id, `2:${key}`, async () =>
      [...(await lastLines(unzipped(BUCKET + key))).values()].map(ship).filter((f): f is GeoFeature => !!f),
    );
  },
});
