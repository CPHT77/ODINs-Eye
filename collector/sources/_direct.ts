/**
 * Sources of ODIN's EYE that come straight from their publisher instead of a GitHub repository. Their `repo` is the
 * publisher's address. The files are large and change at most once a day, so the last result is used again until then.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { GeoFeature } from "../lib/define.ts";

const DATA = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "data");

/** Runs `collect` only when `edition` differs from the one the last result was made from. */
export async function perEdition(id: string, edition: string, collect: () => Promise<GeoFeature[]>): Promise<GeoFeature[]> {
  const mark = join(DATA, `${id}.edition`);
  const file = join(DATA, `${id}.geojson`);
  if (existsSync(file) && existsSync(mark) && readFileSync(mark, "utf8") === edition)
    return JSON.parse(readFileSync(file, "utf8")).features;
  const features = await collect();
  if (features.length) writeFileSync(mark, edition);
  return features;
}

/** For data that is updated once a year: the week is the edition. The digit goes up when the source's code changes. */
export const thisWeek = (code: number) => `${code}:${Math.floor(Date.now() / (7 * 86_400_000))}`;

export const EMODNET = "https://emodnet.ec.europa.eu/en/human-activities";
export const emodnetLayer = (name: string) =>
  `https://ows.emodnet-humanactivities.eu/wfs?service=WFS&version=2.0.0&request=GetFeature&typeNames=emodnet:${name}&outputFormat=application/json&srsName=EPSG:4326`;

/** Field values such as "", "n/a" and "Unknown" say nothing. */
export const said = (v: unknown): string | undefined => {
  const s = v == null ? "" : String(v).trim();
  return s === "" || /^(n\/a|unknown|unknown value|undefined|null|unclassified)$/i.test(s) ? undefined : s;
};
