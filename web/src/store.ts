/** The catalogue, the layers' data and which of them are on. No DOM in here. */
import type { LayerEntry } from "../../shared/catalogue.ts";
import { BACKDROP } from "./themes.ts";
import { DETAIL_CHUNK, decodeLayer, type Feature, type MapFile } from "../../shared/mapdata.ts";

const base = () => new URL("./data/", document.baseURI).href;
export async function getJson<T>(path: string, fresh = false): Promise<T> {
  const res = await fetch(base() + path, fresh ? { cache: "no-cache" } : undefined);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return res.json();
}

export interface Layer extends LayerEntry {
  /** Read straight from its publisher by the browser, see live.ts. */
  live?: { every: string; ok?: boolean; checked?: number };
}
export interface Loaded {
  features: Feature[];
  /** One position per feature: the point itself, or the first corner of a line or area. */
  lon: Float32Array;
  lat: Float32Array;
  time: number[];
  /** 0 to 3, see shared/impact.ts; empty when the layer has no events. */
  level: number[];
  /** Live layers carry their details; the others fetch them on demand. */
  details?: Record<string, any>[];
}

export let layers: Layer[] = [];
export const byId = new Map<string, Layer>();
export const active = new Set<string>();
export const loaded = new Map<string, Loaded>();
export let generatedAt = "";
/** Version of recent, events and stories, see shared/catalogue.ts. */
export let version = "";
const chunks = new Map<string, Promise<Record<string, any>[]>>();
const pending = new Map<string, Promise<void>>();

export function setCatalogue(at: string, v: string, list: Layer[]) {
  generatedAt = at;
  version = v;
  const live = layers.filter((l) => l.live);
  layers = [...live, ...list.filter((l) => l.sources.some((s) => s.count > 0))];
  byId.clear();
  for (const l of layers) byId.set(l.id, l);
}
export function addLayer(l: Layer) {
  layers = [l, ...layers];
  byId.set(l.id, l);
}

function first(c: any): [number, number] {
  while (Array.isArray(c[0])) c = c[0];
  return c;
}
export function put(id: string, features: Feature[], time: number[], details?: Record<string, any>[], level: number[] = []) {
  const n = features.length;
  const lon = new Float32Array(n);
  const lat = new Float32Array(n);
  // Everything the map needs to draw, filter and find an item again.
  const l = id;
  for (const f of features) {
    const p = f.properties as any;
    const i: number = p.i;
    const [x, y] = first(f.geometry.coordinates);
    lon[i] = x;
    lat[i] = y;
    f.properties = { l, i, v: p._v ?? p.v ?? 0.35, t: time[i] ?? 0, p: level[i] ?? 0, ...(BACKDROP.has(l) && { b: 1 }) };
  }
  loaded.set(id, { features, lon, lat, time, level, details });
}

export function load(id: string): Promise<void> {
  if (loaded.has(id) || byId.get(id)?.live) return Promise.resolve();
  // Nothing severe enough right now, such as a day without a major earthquake: there is no file.
  if (byId.get(id)?.count === 0) return Promise.resolve(put(id, [], []));
  const v = byId.get(id)?.v;
  const key = `${id}.${v}`;
  let p = pending.get(key);
  if (!p) {
    p = getJson<MapFile>(`m/${key}.json`)
      // A refresh may have come in between: then the new version is what counts.
      .then((m) => (byId.get(id)?.v === v ? put(id, decodeLayer(m).features, m.t ?? [], undefined, m.p) : load(id)))
      .finally(() => pending.delete(key));
    pending.set(key, p);
  }
  return p;
}

/** After a refresh of the site's data: forget what was read, except the live feeds. */
export function forget() {
  chunks.clear();
  for (const id of loaded.keys()) if (!byId.get(id)?.live) loaded.delete(id);
}

export async function details(id: string, i: number): Promise<Record<string, any>> {
  const own = loaded.get(id)?.details;
  if (own) return own[i] ?? {};
  const key = `${id}-${Math.floor(i / DETAIL_CHUNK)}.${byId.get(id)?.v}`;
  let c = chunks.get(key);
  if (!c) {
    c = getJson<Record<string, any>[]>(`d/${key}.json`);
    c.catch(() => chunks.delete(key));
    chunks.set(key, c);
  }
  return (await c)[i % DETAIL_CHUNK] ?? {};
}
