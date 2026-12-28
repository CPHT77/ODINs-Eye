import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Theme } from "../../collector/lib/themes.ts";
import { active, byId, getJson, loaded } from "./store.ts";
import { BACKDROP, THEMES } from "./themes.ts";

maplibregl.setWorkerUrl(new URL(workerUrl, document.baseURI).href);

const FONT = ["Schibsted Grotesk Variable"];
const C = { sea: "#161b1c", land: "#323b3b", border: "#4c5859", road: "#3b4546", big: "#4a5657", ink: "#b9c0bb", halo: "#161b1c" };
const OSM = '<a href="https://openfreemap.org">OpenFreeMap</a> © <a href="https://www.openmaptiles.org/">OpenMapTiles</a> Data from <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';
const themes = Object.keys(THEMES) as Theme[];
const empty = { type: "FeatureCollection" as const, features: [] };

export interface Hit { l: string; i: number }

export async function createMap(start: { center: [number, number]; zoom: number }) {
  // Canvas text needs the font to be there before the first label is drawn.
  await document.fonts.load('16px "Schibsted Grotesk Variable"').catch(() => {});
  const map = new maplibregl.Map({
    container: "map",
    style: {
      version: 8,
      projection: { type: "globe" },
      sources: {},
      layers: [{ id: "sea", type: "background", paint: { "background-color": C.sea } }],
      sky: { "atmosphere-blend": ["interpolate", ["linear"], ["zoom"], 0, 0.8, 4, 0.6, 6, 0] },
    },
    ...start,
    minZoom: 0.6,
    maxZoom: 17,
    attributionControl: false,
    dragRotate: false,
    pitchWithRotate: false,
  });
  map.touchZoomRotate.disableRotation();
  map.addControl(new maplibregl.AttributionControl({ compact: true, customAttribution: "Natural Earth" }), "bottom-right");
  // On a phone the credits start folded behind their button; there is no room beside the time window.
  if (innerWidth <= 760) map.once("idle", () => document.querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
  await new Promise<void>((done) => map.once("style.load", () => done()));
  // The missing street tiles are expected offline.
  map.on("error", (e) => console.debug("map:", e.error?.message));
  return map;
}

export type Base = "satellite" | "streets" | "dark";
export const BASES: { id: Base; name: string }[] = [
  { id: "satellite", name: "Satellite" },
  { id: "streets", name: "Street map" },
  { id: "dark", name: "Dark" },
];
const NASA = '<a href="https://www.earthdata.nasa.gov/gibs">NASA Blue Marble</a>';
const EOX = '<a href="https://s2maps.eu">Sentinel-2 cloudless</a> by <a href="https://eox.at">EOX IT Services GmbH</a> (Contains modified Copernicus Sentinel data 2016 &amp; 2017)';

/** What each background consists of. The street map's own layers join when it is first asked for. */
const parts: Record<Base, string[]> = {
  satellite: ["blue-marble", "sentinel", "photo-road", "photo-main", "borders", "photo-region", "country", "city", "town"],
  streets: [],
  dark: ["osm-water", "osm-river", "osm-road", "osm-main", "osm-building", "borders", "country", "city", "town"],
};
let base: Base = "satellite";
let detailLoaded = false;

export async function addBase(map: maplibregl.Map, start: Base) {
  const [shapes, places] = await Promise.all([getJson<any>("base.json"), getJson<any>("places.json")]);
  const before = "marks";
  map.addSource("land", { type: "geojson", data: shapes.land });
  map.addSource("borders", { type: "geojson", data: shapes.borders });
  // Always there: it is what shows while imagery loads, and offline.
  map.addLayer({ id: "land", type: "fill", source: "land", paint: { "fill-color": C.land, "fill-antialias": true } }, before);

  // The whole globe from NASA, then real 10 m imagery from Sentinel-2 as one zooms in.
  map.addSource("blue-marble", {
    type: "raster", tileSize: 256, maxzoom: 8, attribution: NASA,
    tiles: ["https://gibs.earthdata.nasa.gov/wmts/epsg3857/best/BlueMarble_ShadedRelief_Bathymetry/default/GoogleMapsCompatible_Level8/{z}/{y}/{x}.jpeg"],
  });
  map.addSource("sentinel", {
    type: "raster", tileSize: 256, minzoom: 5, maxzoom: 14, attribution: EOX,
    tiles: ["https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"],
  });
  map.addLayer({ id: "blue-marble", type: "raster", source: "blue-marble", maxzoom: 9, paint: { "raster-brightness-max": 0.92, "raster-saturation": -0.08 } }, before);
  map.addLayer({
    id: "sentinel", type: "raster", source: "sentinel", minzoom: 5.5,
    paint: { "raster-opacity": ["interpolate", ["linear"], ["zoom"], 5.5, 0, 7, 1], "raster-contrast": 0.12, "raster-saturation": 0.15 },
  }, before);

  // Streets, rivers and towns from OpenFreeMap, once zoomed in and online.
  map.addSource("osm", { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: OSM });
  const osm = (id: string, layer: string, type: "fill" | "line", minzoom: number, paint: any, filter?: any) =>
    map.addLayer(
      { id, type, source: "osm", "source-layer": layer, minzoom, paint, ...(filter && { filter }) } as maplibregl.LayerSpecification,
      before,
    );
  const small: any = ["in", ["get", "class"], ["literal", ["secondary", "tertiary", "minor", "service"]]];
  const main: any = ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]];
  osm("osm-water", "water", "fill", 5, { "fill-color": C.sea });
  osm("osm-river", "waterway", "line", 7, { "line-color": C.sea, "line-width": 1.2 });
  osm("osm-road", "transportation", "line", 10, { "line-color": C.road, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.4, 16, 5] }, small);
  osm("osm-main", "transportation", "line", 6, { "line-color": C.big, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.5, 16, 8] }, main);
  osm("osm-building", "building", "fill", 14, { "fill-color": C.road, "fill-opacity": 0.6 });
  osm("photo-road", "transportation", "line", 12.5, { "line-color": "#fff", "line-opacity": 0.3, "line-width": ["interpolate", ["linear"], ["zoom"], 12, 0.4, 17, 5] }, small);
  osm("photo-main", "transportation", "line", 8, { "line-color": "#ffe9b0", "line-opacity": 0.5, "line-width": ["interpolate", ["linear"], ["zoom"], 8, 0.5, 16, 5] }, main);
  osm("photo-region", "boundary", "line", 5, { "line-color": "#fff", "line-opacity": 0.35, "line-width": 0.8, "line-dasharray": [3, 3] }, ["==", ["get", "admin_level"], 4]);
  map.addLayer({ id: "borders", type: "line", source: "borders", paint: { "line-color": C.border, "line-width": 0.8 } }, before);
  map.on("sourcedata", (e) => {
    if (!detailLoaded && e.sourceId === "osm" && (e as any).tile) {
      detailLoaded = true;
      ground(map);
    }
  });

  const point = (name: string, lon: number, lat: number, n = 0) => ({
    type: "Feature" as const, properties: { name, n }, geometry: { type: "Point" as const, coordinates: [lon, lat] },
  });
  map.addSource("countries", { type: "geojson", data: { ...empty, features: places.countries.map((c: any) => point(c[0], c[1], c[2], c[3])) } });
  map.addSource("cities", { type: "geojson", data: { ...empty, features: places.cities.map((c: any) => point(c[0], c[1], c[2], c[3])) } });
  const kind = (...k: string[]): any => ["in", ["get", "class"], ["literal", k]];
  map.addLayer({
    id: "town", type: "symbol", source: "osm", "source-layer": "place", minzoom: 9,
    filter: ["step", ["zoom"], kind("town"), 11, kind("town", "village", "suburb"), 13, kind("town", "village", "suburb", "neighbourhood", "hamlet")],
    layout: { "text-field": ["coalesce", ["get", "name:latin"], ["get", "name"]], "text-font": FONT, "text-size": 13, "text-max-width": 8 },
  });
  map.addLayer({
    id: "city", type: "symbol", source: "cities", minzoom: 3.6,
    filter: [">=", ["get", "n"], ["step", ["zoom"], 5000, 4.5, 1500, 5.5, 500, 7, 75]],
    layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 4, 13, 10, 17], "symbol-sort-key": ["-", 0, ["get", "n"]] },
  });
  map.addLayer({
    id: "country", type: "symbol", source: "countries", minzoom: 1.8, maxzoom: 7,
    filter: [">=", ["get", "n"], ["step", ["zoom"], 8000, 3, 1500, 4, 0]],
    layout: { "symbol-sort-key": ["-", 0, ["get", "n"]], "text-field": ["get", "name"], "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 2, 13, 5, 17], "text-max-width": 7 },
  }, "city");
  await setBase(map, start);
  return places as { countries: [string, number, number, number][]; cities: [string, number, number, number, string, string?][] };
}

/** The colour behind everything. The bundled coastline is coarse: once detailed water is drawn, the rest is land. */
function ground(map: maplibregl.Map) {
  const color: any = base === "satellite" ? "#0a1c38" : base === "streets" ? "#f8f4f0" : detailLoaded ? ["step", ["zoom"], C.sea, 7, C.land] : C.sea;
  map.setPaintProperty("sea", "background-color", color);
}

/** OpenFreeMap's street style, set in our own font so that it needs no letters from another server. */
let streets: Promise<void> | undefined;
async function addStreets(map: maplibregl.Map) {
  const res = await fetch("https://tiles.openfreemap.org/styles/liberty");
  if (!res.ok) throw new Error(`street map: HTTP ${res.status}`);
  const style: maplibregl.StyleSpecification = await res.json();
  if (typeof style.sprite === "string") map.addSprite("default", style.sprite);
  for (const [id, source] of Object.entries(style.sources)) if (id !== "openmaptiles") map.addSource(`streets-${id}`, source);
  for (const l of style.layers) {
    if (l.type === "fill-extrusion") continue;
    const layer: any = { ...l, id: `streets-${l.id}`, layout: { ...(l as any).layout, visibility: "none" } };
    if ("source" in l) layer.source = l.source === "openmaptiles" ? "osm" : `streets-${l.source}`;
    if (layer.layout["text-field"]) layer.layout["text-font"] = FONT;
    map.addLayer(layer, "marks");
    parts.streets.push(layer.id);
  }
}

export async function setBase(map: maplibregl.Map, to: Base) {
  if (to === "streets") {
    streets ??= addStreets(map);
    try {
      await streets;
    } catch (e) {
      streets = undefined;
      throw e;
    }
  }
  base = to;
  const on = new Set(parts[to]);
  for (const id of new Set(Object.values(parts).flat())) map.setLayoutProperty(id, "visibility", on.has(id) ? "visible" : "none");
  map.setLayoutProperty("land", "visibility", to === "streets" ? "none" : "visible");
  ground(map);
  const photo = to === "satellite";
  map.setPaintProperty("borders", "line-color", photo ? "rgba(255,255,255,.55)" : C.border);
  for (const id of ["country", "city", "town"]) {
    map.setPaintProperty(id, "text-color", photo ? "#fff" : id === "country" ? "#8f9a96" : C.ink);
    map.setPaintProperty(id, "text-halo-color", photo ? "rgba(6,12,20,.85)" : C.halo);
    map.setPaintProperty(id, "text-halo-width", 1.5);
  }
}

const byLevel = (high: number, elevated: number, rest: number): any => ["match", ["get", "p"], 3, high, 2, elevated, rest];
const grow = (a: number, b: number) => ["+", a, ["*", b, ["get", "v"]]];
/** Size of a point at zoom 1, 5 and 10. */
const RADIUS: any[] = [["+", byLevel(2, 1, 0), grow(1.6, 3)], ["+", byLevel(4, 1.5, 0), grow(3, 6)], ["+", byLevel(5, 2, 0), grow(5, 9)]];

/** Three map layers per theme rather than per source, so that hundreds of sources can be on at once. */
export function addThemes(map: maplibregl.Map) {
  // An empty layer that marks where the base map ends.
  map.addLayer({ id: "marks", type: "background", paint: { "background-opacity": 0 } });
  // Impact shows as size and a ring, so it reads on top of every layer colour: high has a wide white ring and a glow.
  for (const t of [...themes].reverse()) {
    const color = THEMES[t].color;
    map.addSource(t, { type: "geojson", data: empty });
    const is = (g: string): any => ["==", ["geometry-type"], g];
    map.addLayer({ id: `${t}-fill`, type: "fill", source: t, filter: is("Polygon"), paint: { "fill-color": color, "fill-opacity": ["+", 0.06, ["*", 0.3, ["get", "v"]]] as any } });
    map.addLayer({ id: `${t}-line`, type: "line", source: t, filter: is("LineString"), paint: { "line-color": color, "line-opacity": 0.75, "line-width": 1.3 } });
    map.addLayer({ id: `${t}-edge`, type: "line", source: t, filter: ["all", is("Polygon"), ["==", ["get", "p"], 3]], paint: { "line-color": C.ink, "line-width": 2 } });
  }
  for (const t of [...themes].reverse())
    map.addLayer({
      id: `${t}-glow`, type: "circle", source: t, filter: ["all", ["==", ["geometry-type"], "Point"], ["==", ["get", "p"], 3]],
      paint: { "circle-color": THEMES[t].color, "circle-blur": 0.7, "circle-opacity": 0.75, "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, 11, 5, 22, 10, 30] },
    });
  for (const t of [...themes].reverse()) {
    map.addLayer({
      id: `${t}-point`, type: "circle", source: t, filter: ["==", ["geometry-type"], "Point"],
      layout: { "circle-sort-key": ["get", "p"] },
      paint: {
        "circle-color": THEMES[t].color,
        "circle-opacity": 0.95,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, RADIUS[0], 5, RADIUS[1], 10, RADIUS[2]] as any,
        "circle-stroke-color": ["case", [">=", ["get", "p"], 2], C.ink, C.sea],
        "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 1, byLevel(1.6, 0.8, 0.6), 5, byLevel(3, 1.4, 1.2)],
      },
    });
  }
  // Ships, cables and the like next to the event that is open.
  map.addSource("near", { type: "geojson", data: empty });
  const own: any = ["match", ["get", "l"], ["subsea-pipelines", "subsea-cables", "offshore-wind-farms", "nuclear-power-plants", "radiation"], THEMES.energy.color, THEMES.ships.color];
  map.addLayer({ id: "near-fill", type: "fill", source: "near", filter: ["==", ["geometry-type"], "Polygon"], paint: { "fill-color": own, "fill-opacity": 0.45 } });
  map.addLayer({ id: "near-line", type: "line", source: "near", filter: ["==", ["geometry-type"], "LineString"], paint: { "line-color": own, "line-width": 2.4 } });
  map.addLayer({ id: "near-point", type: "circle", source: "near", filter: ["==", ["geometry-type"], "Point"], paint: { "circle-color": own, "circle-radius": 5, "circle-stroke-color": C.sea, "circle-stroke-width": 1.2 } });
  map.addSource("picked", { type: "geojson", data: empty });
  map.addLayer({ id: "picked", type: "circle", source: "picked", paint: { "circle-radius": 13, "circle-opacity": 0, "circle-stroke-color": "#eeebe2", "circle-stroke-width": 2.5 } });
}

export function drawTheme(map: maplibregl.Map, theme: Theme) {
  const features = [...active].filter((id) => byId.get(id)?.theme === theme).flatMap((id) => loaded.get(id)?.features ?? []);
  (map.getSource(theme) as maplibregl.GeoJSONSource).setData({ type: "FeatureCollection", features } as any);
}

/** Brings the backdrop within `km` of an open event forward. Without a place: puts it back. Says what is there. */
export function bringNear(map: maplibregl.Map, at?: [number, number], km = 0): Map<string, number> {
  const count = new Map<string, number>();
  const wide = km / 111;
  const narrow = at ? wide / Math.max(0.1, Math.cos((at[1] * Math.PI) / 180)) : 0;
  const close = (c: any): boolean => (typeof c[0] === "number" ? Math.hypot((c[0] - at![0]) / narrow, (c[1] - at![1]) / wide) <= 1 : c.some(close));
  const features = !at ? [] : [...active].filter((id) => BACKDROP.has(id)).flatMap((id) => {
    const some = (loaded.get(id)?.features ?? []).filter((f) => close(f.geometry.coordinates));
    if (some.length) count.set(id, some.length);
    return some;
  });
  (map.getSource("near") as maplibregl.GeoJSONSource | undefined)?.setData({ type: "FeatureCollection", features } as any);
  return count;
}

/** Shows only what is newer than `since` (minutes since 1970) and matters at least `level`. */
export function setShown(map: maplibregl.Map, since: number, level: number) {
  // The backdrop stays, faint, whatever the filters say. Only "Everything" shows it like the rest.
  const calm = level > 0;
  const or = (faint: number, rest: any): any => (calm ? ["case", ["has", "b"], faint, rest] : rest);
  for (const t of themes) {
    map.setPaintProperty(`${t}-fill`, "fill-opacity", or(0.1, ["+", 0.06, ["*", 0.3, ["get", "v"]]]));
    map.setPaintProperty(`${t}-line`, "line-opacity", or(0.28, 0.75));
    map.setPaintProperty(`${t}-point`, "circle-opacity", or(0.4, 0.95));
    map.setPaintProperty(`${t}-point`, "circle-stroke-opacity", or(0, 1));
    map.setPaintProperty(`${t}-point`, "circle-radius", calm ? ["interpolate", ["linear"], ["zoom"], ...[1, 5, 10].flatMap((z, k) => [z, ["case", ["has", "b"], [0.7, 1.7, 4][k], RADIUS[k]]])] as any : ["interpolate", ["linear"], ["zoom"], 1, RADIUS[0], 5, RADIUS[1], 10, RADIUS[2]] as any);
  }
  for (const t of themes)
    for (const [k, g, least] of [["fill", "Polygon", 0], ["line", "LineString", 0], ["point", "Point", 0], ["edge", "Polygon", 3], ["glow", "Point", 3]] as const)
      map.setFilter(`${t}-${k}`, [
        "all", ["==", ["geometry-type"], g],
        ...(since || level || least
          ? [["any", ...(calm && !least ? [["has", "b"], ["all", ["has", "x"], [">=", ["get", "t"], since]]] : []), ["all", [">=", ["get", "t"], since], [">=", ["get", "p"], Math.max(level, least)]]]]
          : []),
      ] as any);
}

export function pick(map: maplibregl.Map, p: { x: number; y: number }, reach: number): Hit[] {
  const at = (k: string) => themes.map((t) => `${t}-${k}`);
  const near: [[number, number], [number, number]] = [[p.x - reach, p.y - reach], [p.x + reach, p.y + reach]];
  const found = map.queryRenderedFeatures(near, { layers: [...at("point"), ...at("line")] });
  if (!found.length) found.push(...map.queryRenderedFeatures([p.x, p.y], { layers: at("fill") }));
  const seen = new Map<string, Hit & { d: number }>();
  for (const f of found) {
    const { l, i } = f.properties as Hit;
    const own = loaded.get(l);
    if (!own || seen.has(`${l}/${i}`)) continue;
    const q = map.project([own.lon[i], own.lat[i]]);
    seen.set(`${l}/${i}`, { l, i, d: Math.hypot(q.x - p.x, q.y - p.y) });
  }
  return [...seen.values()].sort((a, b) => a.d - b.d).slice(0, 30);
}

/** Says whether a position is on the visible part of the map. */
export function viewTest(map: maplibregl.Map): (lon: number, lat: number) => boolean {
  const c = map.getCenter();
  const rad = Math.PI / 180;
  const globe = map.getProjection()?.type === "globe";
  const zoom = map.getZoom();
  if (globe && zoom < 4) {
    // The half of the globe that faces the viewer, or less once it is larger than the window.
    const { width, height } = map.getCanvas().getBoundingClientRect();
    const radius = (512 * 2 ** zoom) / (2 * Math.PI) / Math.max(0.2, Math.cos(c.lat * rad));
    const reach = Math.min(1, Math.hypot(width, height) / 2 / radius);
    const min = Math.cos(Math.min(82 * rad, Math.asin(reach)));
    const [s, k] = [Math.sin(c.lat * rad), Math.cos(c.lat * rad)];
    return (lon, lat) => s * Math.sin(lat * rad) + k * Math.cos(lat * rad) * Math.cos((lon - c.lng) * rad) >= min;
  }
  const b = map.getBounds();
  const [w, e, s, n] = [b.getWest(), b.getEast(), b.getSouth(), b.getNorth()];
  return (lon, lat) => {
    if (lat < s || lat > n) return false;
    if (e - w >= 360) return true;
    return (((lon - w) % 360) + 360) % 360 <= e - w;
  };
}
