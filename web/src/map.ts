import * as maplibregl from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import "maplibre-gl/dist/maplibre-gl.css";
import type { Theme } from "../../collector/lib/themes.ts";
import { active, byId, getJson, loaded } from "./store.ts";
import { THEMES } from "./themes.ts";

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
      sky: { "atmosphere-blend": 0 },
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

export async function addBase(map: maplibregl.Map) {
  const [base, places] = await Promise.all([getJson<any>("base.json"), getJson<any>("places.json")]);
  const before = "marks";
  map.addSource("land", { type: "geojson", data: base.land });
  map.addSource("borders", { type: "geojson", data: base.borders });
  map.addLayer({ id: "land", type: "fill", source: "land", paint: { "fill-color": C.land, "fill-antialias": true } }, before);

  // Streets, rivers and towns from OpenFreeMap, once zoomed in and online.
  map.addSource("osm", { type: "vector", url: "https://tiles.openfreemap.org/planet", attribution: OSM });
  const osm = (id: string, layer: string, type: "fill" | "line", minzoom: number, paint: any, filter?: any) =>
    map.addLayer(
      { id, type, source: "osm", "source-layer": layer, minzoom, paint, ...(filter && { filter }) } as maplibregl.LayerSpecification,
      before,
    );
  osm("osm-water", "water", "fill", 5, { "fill-color": C.sea });
  osm("osm-river", "waterway", "line", 7, { "line-color": C.sea, "line-width": 1.2 });
  osm("osm-road", "transportation", "line", 10, { "line-color": C.road, "line-width": ["interpolate", ["linear"], ["zoom"], 10, 0.4, 16, 5] },
    ["in", ["get", "class"], ["literal", ["secondary", "tertiary", "minor", "service"]]]);
  osm("osm-main", "transportation", "line", 6, { "line-color": C.big, "line-width": ["interpolate", ["linear"], ["zoom"], 6, 0.5, 16, 8] },
    ["in", ["get", "class"], ["literal", ["motorway", "trunk", "primary"]]]);
  osm("osm-building", "building", "fill", 14, { "fill-color": C.road, "fill-opacity": 0.6 });
  map.addLayer({ id: "borders", type: "line", source: "borders", paint: { "line-color": C.border, "line-width": 0.8 } }, before);
  // The bundled coastline is coarse: once detailed water is there, everything else is land.
  const detailed = () => {
    if (!map.isSourceLoaded("osm") || map.getZoom() < 6) return;
    map.setPaintProperty("sea", "background-color", ["step", ["zoom"], C.sea, 7, C.land]);
    map.off("idle", detailed);
  };
  map.on("sourcedata", (e) => {
    if (e.sourceId === "osm" && (e as any).tile) map.on("idle", detailed);
  });

  const point = (name: string, lon: number, lat: number, n = 0) => ({
    type: "Feature" as const, properties: { name, n }, geometry: { type: "Point" as const, coordinates: [lon, lat] },
  });
  map.addSource("countries", { type: "geojson", data: { ...empty, features: places.countries.map((c: any) => point(c[0], c[1], c[2], c[3])) } });
  map.addSource("cities", { type: "geojson", data: { ...empty, features: places.cities.map((c: any) => point(c[0], c[1], c[2], c[3])) } });
  const label = { "text-color": C.ink, "text-halo-color": C.halo, "text-halo-width": 1.4 };
  map.addLayer({
    id: "city", type: "symbol", source: "cities", minzoom: 3.6,
    filter: [">=", ["get", "n"], ["step", ["zoom"], 5000, 4.5, 1500, 5.5, 500, 7, 75]],
    layout: { "text-field": ["get", "name"], "text-font": FONT, "text-size": 13, "symbol-sort-key": ["-", 0, ["get", "n"]] },
    paint: label,
  });
  map.addLayer({
    id: "country", type: "symbol", source: "countries", minzoom: 1.8, maxzoom: 7,
    filter: [">=", ["get", "n"], ["step", ["zoom"], 8000, 3, 1500, 4, 0]],
    layout: { "symbol-sort-key": ["-", 0, ["get", "n"]], "text-field": ["get", "name"], "text-font": FONT, "text-size": ["interpolate", ["linear"], ["zoom"], 2, 12, 5, 16], "text-max-width": 7 },
    paint: { ...label, "text-color": "#8f9a96" },
  }, "city");
  return places as { countries: [string, number, number, number][]; cities: [string, number, number, number, string, string?][] };
}

/** Three map layers per theme rather than per source, so that hundreds of sources can be on at once. */
export function addThemes(map: maplibregl.Map) {
  // An empty layer that marks where the base map ends.
  map.addLayer({ id: "marks", type: "background", paint: { "background-opacity": 0 } });
  const grow = (a: number, b: number) => ["+", a, ["*", b, ["get", "v"]]];
  for (const t of [...themes].reverse()) {
    const color = THEMES[t].color;
    map.addSource(t, { type: "geojson", data: empty });
    const is = (g: string): any => ["==", ["geometry-type"], g];
    map.addLayer({ id: `${t}-fill`, type: "fill", source: t, filter: is("Polygon"), paint: { "fill-color": color, "fill-opacity": ["+", 0.06, ["*", 0.3, ["get", "v"]]] as any } });
    map.addLayer({ id: `${t}-line`, type: "line", source: t, filter: is("LineString"), paint: { "line-color": color, "line-opacity": 0.55, "line-width": 1.2 } });
  }
  for (const t of [...themes].reverse()) {
    map.addLayer({
      id: `${t}-point`, type: "circle", source: t, filter: ["==", ["geometry-type"], "Point"],
      paint: {
        "circle-color": THEMES[t].color,
        "circle-opacity": 0.85,
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 1, grow(1.3, 3), 5, grow(2.6, 6), 10, grow(5, 9)] as any,
        "circle-stroke-color": C.sea,
        "circle-stroke-width": ["interpolate", ["linear"], ["zoom"], 2, 0, 5, 1],
      },
    });
  }
  map.addSource("picked", { type: "geojson", data: empty });
  map.addLayer({ id: "picked", type: "circle", source: "picked", paint: { "circle-radius": 13, "circle-opacity": 0, "circle-stroke-color": "#eeebe2", "circle-stroke-width": 2.5 } });
}

export function drawTheme(map: maplibregl.Map, theme: Theme) {
  const features = [...active].filter((id) => byId.get(id)?.theme === theme).flatMap((id) => loaded.get(id)?.features ?? []);
  (map.getSource(theme) as maplibregl.GeoJSONSource).setData({ type: "FeatureCollection", features } as any);
}

export function setSince(map: maplibregl.Map, since: number) {
  for (const t of themes)
    for (const [k, g] of [["fill", "Polygon"], ["line", "LineString"], ["point", "Point"]]) {
      const shape: any = ["==", ["geometry-type"], g];
      map.setFilter(`${t}-${k}`, since ? ["all", shape, [">=", ["get", "t"], since]] : shape);
    }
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
