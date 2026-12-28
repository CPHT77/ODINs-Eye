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

/** None at the moment. A feed that is added here shows on the map by itself. */
export const FEEDS: Feed[] = [];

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
