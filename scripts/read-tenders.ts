/** Asks TED, the EU's tender site, for open notices and keeps them in data/tenders.json. When TED does not answer, the last list stays. */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Notice } from "../shared/tenders.ts";

const DATA = process.env.DATA_DIR ?? join(import.meta.dirname, "..", "data");
/** Drones, military electronics, command systems, surveillance, radar and electronic warfare. */
const CPV = "35613000 35700000 35710000 35711000 35712000 35720000 35721000 35722000 35723000 35730000 38115000 38115100";
/** Protection against drones has no code of its own. */
const WORDS = [
  "counter-drone", "counter drone", "C-UAS", "CUAS", "counter-UAS", "anti-drone", "antidrone", "lutte anti-drones", "Drohnenabwehr", "Drohnendetektion",
  "antydronowy", "antydronowego", "antydronowych", "neutralizacji BSP", "droneforsvar", "antidron", "drone detection", "coastal radar", "electronic warfare",
];
const from = new Date(Date.now() - 90 * 86_400_000).toISOString().slice(0, 10).replaceAll("-", "");
const res = await fetch("https://api.ted.europa.eu/v3/notices/search", {
  method: "POST",
  headers: { "content-type": "application/json" },
  signal: AbortSignal.timeout(60_000),
  body: JSON.stringify({
    query: `(classification-cpv IN (${CPV}) OR ${WORDS.map((w) => `FT ~ "${w}"`).join(" OR ")}) AND publication-date>=${from} AND notice-type IN (cn-standard cn-social pin-only pin-rtl pin-tran) SORT BY publication-date DESC`,
    fields: [
      "publication-number", "notice-title", "buyer-name", "buyer-country", "publication-date", "deadline-receipt-tender-date-lot", "deadline-receipt-request-date-lot",
      "notice-type", "classification-cpv", "main-activity", "procedure-identifier", "estimated-value-proc", "estimated-value-cur-proc", "estimated-value-lot", "estimated-value-cur-lot",
    ],
    limit: 250,
    scope: "ACTIVE",
  }),
});
if (!res.ok) throw new Error(`TED answered ${res.status}: ${(await res.text()).slice(0, 300)}`);
const { notices } = (await res.json()) as { notices: Notice[] };
if (!notices?.length) throw new Error("TED returned no notices, so the last list stays");
mkdirSync(DATA, { recursive: true });
writeFileSync(join(DATA, "tenders.json"), JSON.stringify({ readAt: new Date().toISOString(), notices: notices.map(({ links: _l, ...n }) => n) }));
console.log(`${notices.length} notices from TED`);
