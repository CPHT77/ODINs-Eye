/** Feeds the browser reads straight from their publisher, between two refreshes of the collected data. */
import { impact } from "../../shared/impact.ts";
import type { Theme } from "../../collector/lib/themes.ts";
import type { Feature } from "../../shared/mapdata.ts";
import { addLayer, byId, loaded, put } from "./store.ts";

interface Item {
  at: [number, number];
  t: number;
  v: number;
  d: Record<string, any>;
}
interface Feed {
  id: string;
  name: string;
  theme: Theme;
  about: string;
  url: string;
  site: string;
  credit: string;
  seconds: number;
  every: string;
  read(body: any): Item[];
}
const minutes = (ms: number) => Math.round(ms / 60_000);

export const FEEDS: Feed[] = [
  {
    id: "live-usgs",
    name: "Earthquakes, minute by minute",
    theme: "hazards",
    about: "Every earthquake the USGS recorded in the past day.",
    url: "https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/all_day.geojson",
    site: "https://earthquake.usgs.gov/earthquakes/map/",
    credit: "U.S. Geological Survey, public domain",
    seconds: 60,
    every: "every minute",
    read: (b) =>
      b.features.map((f: any) => ({
        at: f.geometry.coordinates.slice(0, 2),
        t: minutes(f.properties.time),
        v: Math.max(0, Math.min(1, (f.properties.mag ?? 0) / 7)),
        d: {
          title: f.properties.place ?? "Earthquake",
          label: typeof f.properties.mag === "number" ? `M${f.properties.mag.toFixed(1)}` : undefined,
          time: new Date(f.properties.time).toISOString(),
          url: f.properties.url,
          extra: { "Depth (km)": f.geometry.coordinates[2], Tsunami: f.properties.tsunami ? "yes" : undefined },
        },
      })),
  },
  {
    id: "live-iss",
    name: "International Space Station",
    theme: "space",
    about: "Where the station is right now.",
    url: "https://api.wheretheiss.at/v1/satellites/25544",
    site: "https://wheretheiss.at/",
    credit: "wheretheiss.at",
    seconds: 15,
    every: "every 15 seconds",
    read: (b) => [
      {
        at: [b.longitude, b.latitude],
        t: minutes(b.timestamp * 1000),
        v: 1,
        d: {
          title: "International Space Station",
          time: new Date(b.timestamp * 1000).toISOString(),
          extra: { "Altitude (km)": Math.round(b.altitude), "Speed (km/h)": Math.round(b.velocity) },
        },
      },
    ],
  },
  {
    id: "live-events",
    name: "Open natural events (NASA)",
    theme: "hazards",
    about: "Wildfires, storms, volcanoes and ice that NASA's EONET lists as ongoing.",
    url: "https://eonet.gsfc.nasa.gov/api/v3/events/geojson?status=open&days=20",
    site: "https://eonet.gsfc.nasa.gov/",
    credit: "NASA Earth Observatory Natural Event Tracker",
    seconds: 1800,
    every: "every 30 minutes",
    read: (b) => {
      // A moving storm has one entry per position; keep its newest.
      const newest = new Map<string, any>();
      for (const f of b.features) {
        if (f.geometry?.type !== "Point") continue;
        const old = newest.get(f.properties.id);
        if (!old || Date.parse(f.properties.date) > Date.parse(old.properties.date)) newest.set(f.properties.id, f);
      }
      return [...newest.values()].map((f) => ({
        at: f.geometry.coordinates.slice(0, 2),
        t: minutes(Date.parse(f.properties.date)) || 0,
        v: 0.5,
        d: {
          title: f.properties.title,
          label: f.properties.categories?.[0]?.title,
          time: f.properties.date,
          url: f.properties.sources?.[0]?.url,
        },
      }));
    },
  },
];

export function startLive(changed: (id: string) => void) {
  for (const f of FEEDS) {
    addLayer({
      id: f.id, name: f.name, theme: f.theme, category: "nature", description: f.about, style: "point", count: 0,
      live: { every: f.every },
      sources: [{ id: f.id, name: f.name, repo: "", license: f.credit, count: 0, status: "ok", updatedAt: null }],
    });
    const tick = async () => {
      if (document.hidden) return;
      const layer = byId.get(f.id)!;
      try {
        const res = await fetch(f.url, { signal: AbortSignal.timeout(20_000) });
        if (!res.ok) throw new Error(String(res.status));
        const items = f.read(await res.json());
        const features = items.map(
          (x, i): Feature => ({ type: "Feature", geometry: { type: "Point", coordinates: x.at }, properties: { i, v: x.v } }),
        );
        put(f.id, features, items.map((x) => x.t), items.map((x) => x.d), items.map((x) => impact(f.id, x.d).level));
        layer.count = items.length;
        layer.live = { ...layer.live!, ok: true, checked: Date.now() };
      } catch {
        // What was read before stays on the map, with its age.
        layer.live = { ...layer.live!, ok: loaded.has(f.id) ? layer.live!.ok : false };
      }
      changed(f.id);
    };
    tick();
    setInterval(tick, f.seconds * 1000);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && Date.now() - (byId.get(f.id)?.live?.checked ?? 0) > f.seconds * 1000) tick();
    });
  }
}
