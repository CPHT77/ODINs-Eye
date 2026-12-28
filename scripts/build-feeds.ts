/**
 * Packs the feeds that a visitor can add to the map (`npm run collect -- --extra`) like the site's own layers, into
 * feeds.json and the same m/ and d/ folders. They are outside shared/focus.ts, so they never count as events, stories or
 * statistics. A feed that has stopped is left out, and nothing in here may stop the site from being published.
 */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { GROUPS } from "../collector/lib/groups.ts";
import type { Manifest } from "../collector/lib/manifest.ts";
import { mergeFeatures, planLayers } from "../shared/catalogue.ts";
import { boxOf, type FeedEntry, isAlive } from "../shared/feeds.ts";
import { FOCUS, inFocus } from "../shared/focus.ts";
import { DETAIL_CHUNK, encodeLayer, type Feature } from "../shared/mapdata.ts";

const ROOT = join(import.meta.dirname, "..");
const DATA = join(process.env.DATA_DIR ?? join(ROOT, "data"), "extra");
const OUT = process.env.OUT_DIR ?? join(ROOT, "web", "public", "data");
const read = (f: string) => JSON.parse(readFileSync(f, "utf8"));

const feeds: FeedEntry[] = [];
let readAt = "";
let left = 0;
if (existsSync(join(DATA, "manifest.json"))) {
  const manifest: Manifest = read(join(DATA, "manifest.json"));
  readAt = manifest.generatedAt;
  const focus = inFocus(GROUPS);
  const others = manifest.sources.filter((s) => !focus(s.id));
  manifest.sources = others.filter((s) => isAlive(s, Date.now()) && existsSync(join(DATA, `${s.id}.geojson`)));
  left = others.length - manifest.sources.length;
  for (const layer of planLayers(manifest, GROUPS)) {
    try {
      const all = mergeFeatures(layer.sources.map((s): Feature[] => read(join(DATA, `${s.id}.geojson`)).features), GROUPS.find((g) => g.id === layer.id)?.dedupe);
      if (!all.features.length) continue;
      // The site has a layer of the same kind, with the sources that matter to it.
      if (FOCUS[layer.id]) Object.assign(layer, { id: `other-${layer.id}`, name: `${layer.name}, other places` });
      const times = all.features.map((f) => Math.round(Date.parse(f.properties?.time ?? "") / 60_000) || 0);
      const file = { ...encodeLayer(all.features, all.size, all.ranges, all.fresh), ...(times.some(Boolean) && { t: times }) };
      const details = all.features.map(({ properties }) => {
        const { firstSeen: _f, key: _k, ...rest } = properties ?? {};
        return rest;
      });
      // Read a few times a day, so what moves is not where it is "now".
      layer.name = layer.name.replace(/ (right )?now(?= \(|$)/, "");
      layer.count = all.features.length;
      layer.fresh = all.fresh.length;
      layer.v = createHash("sha256").update(JSON.stringify([file, details])).digest("hex").slice(0, 10);
      writeFileSync(join(OUT, "m", `${layer.id}.${layer.v}.json`), JSON.stringify(file));
      for (let n = 0; n * DETAIL_CHUNK < details.length; n++)
        writeFileSync(join(OUT, "d", `${layer.id}-${n}.${layer.v}.json`), JSON.stringify(details.slice(n * DETAIL_CHUNK, (n + 1) * DETAIL_CHUNK)));
      feeds.push({ ...layer, extra: true, box: boxOf(all.features) });
    } catch (e) {
      left++;
      console.warn(`feed ${layer.id} left out: ${e instanceof Error ? e.message : e}`);
    }
  }
}
writeFileSync(join(OUT, "feeds.json"), JSON.stringify({ readAt, feeds }));
console.log(`${feeds.length} feeds to add, ${left} sources left out because they have stopped or are empty`);
