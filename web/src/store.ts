/** The catalogue, the layers' data and which of them are on. No DOM in here. */
import type { LayerEntry } from "../../shared/catalogue.ts";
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
  /** Live layers carry their details; the others fetch them on demand. */
  details?: Record<string, any>[];
}

export let layers: Layer[] = [];
export const byId = new Map<string, Layer>();
export const active = new Set<string>();
export const loaded = new Map<string, Loaded>();
export let generatedAt = "";
const chunks = new Map<string, Promise<Record<string, any>[]>>();
const pending = new Map<string, Promise<void>>();

export function setCatalogue(at: string, list: Layer[]) {
  generatedAt = at;
  const live = layers.filter((l) => l.live);
  layers = [...live, ...list.filter((l) => l.count > 0)];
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
export function put(id: string, features: Feature[], time: number[], details?: Record<string, any>[]) {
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
    f.properties = { l, i, v: p._v ?? p.v ?? 0.35, t: time[i] ?? 0 };
  }
  loaded.set(id, { features, lon, lat, time, details });
}

export function load(id: string): Promise<void> {
  if (loaded.has(id) || byId.get(id)?.live) return Promise.resolve();
  let p = pending.get(id);
  if (!p) {
    p = getJson<MapFile>(`m/${id}.json`)
      .then((m) => put(id, decodeLayer(m).features, m.t ?? []))
      .finally(() => pending.delete(id));
    pending.set(id, p);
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
  const key = `${id}-${Math.floor(i / DETAIL_CHUNK)}`;
  let c = chunks.get(key);
  if (!c) {
    c = getJson<Record<string, any>[]>(`d/${key}.json`);
    c.catch(() => chunks.delete(key));
    chunks.set(key, c);
  }
  return (await c)[i % DETAIL_CHUNK] ?? {};
}
