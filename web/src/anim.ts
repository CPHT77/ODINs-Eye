/** A short drawing on the map for one event: a flight where reports give a route, otherwise a sign of what happened there. */
import type * as maplibregl from "maplibre-gl";
import type { Place, Route } from "../../shared/routes.ts";

export type Scene = "strike" | "ship" | "drone" | "downed" | "power" | "jamming" | "cyber" | "warning";

/** What to draw at the place of an event without a route. */
export function sceneOf(layer: string, p: Record<string, any>): Scene {
  const title = String(p.title ?? "");
  if (layer === "conflict-events") {
    if (/\b(downs?|downed|shoots? down|shot down)\b/i.test(title)) return "downed";
    if (/without power|loses power/i.test(title)) return "power";
    return p.label === "naval" || p.label === "mine" || /tanker|vessel|\bships?\b/i.test(title) ? "ship" : "strike";
  }
  return ({ "merchant-ship-attacks": "ship", "drone-incidents": "drone", "power-outages": "power", "gps-jamming": "jamming", "major-cyber-attacks": "cyber", "internet-disruptions": "cyber" } as Record<string, Scene>)[layer] ?? "warning";
}

const RED = "255,92,64";
const PALE = "238,235,226";
const AMBER = "255,196,92";
const LILAC = "205,150,240";
/** One run of the drawing; it then starts over, for as long as the card is open. */
const LOOP = 5000;
const FLIGHT = 0.62;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const ease = (x: number) => 1 - (1 - x) ** 3;
type P = { x: number; y: number };

export function createAnim(map: maplibregl.Map, still: () => boolean) {
  const canvas = document.createElement("canvas");
  canvas.id = "anim";
  canvas.setAttribute("aria-hidden", "true");
  map.getCanvasContainer().append(canvas);
  const c = canvas.getContext("2d")!;
  let now: { at: [number, number]; scene: Scene; route?: Route; t0: number } | undefined;
  let frame = 0;

  const dot = (p: P, r: number, fill: string) => { c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.fillStyle = fill; c.fill(); };
  const ring = (p: P, r: number, stroke: string, w = 2) => { c.beginPath(); c.arc(p.x, p.y, r, 0, 7); c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); };
  function line(a: P, b: P, stroke: string, w: number, dash: number[] = []) {
    c.beginPath(); c.setLineDash(dash); c.moveTo(a.x, a.y); c.lineTo(b.x, b.y); c.strokeStyle = stroke; c.lineWidth = w; c.stroke(); c.setLineDash([]);
  }
  /** Rays and a ring that spread and fade, k from 0 to 1. */
  function burst(p: P, k: number, size = 34) {
    if (k <= 0 || k >= 1) return;
    dot(p, size * 0.5 * (1 - k), `rgba(${AMBER},${0.9 * (1 - k)})`);
    ring(p, size * ease(k), `rgba(${RED},${1 - k})`, 3);
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2 + 0.3;
      const [r1, r2] = [size * 0.4 * ease(k), size * (0.7 + 0.35 * (i % 2)) * ease(k)];
      line({ x: p.x + Math.cos(a) * r1, y: p.y + Math.sin(a) * r1 }, { x: p.x + Math.cos(a) * r2, y: p.y + Math.sin(a) * r2 }, `rgba(${AMBER},${1 - k})`, 2);
    }
  }
  function arrow(p: P, angle: number, size = 9) {
    c.save(); c.translate(p.x, p.y); c.rotate(angle);
    c.beginPath(); c.moveTo(size, 0); c.lineTo(-size * 0.8, size * 0.6); c.lineTo(-size * 0.35, 0); c.lineTo(-size * 0.8, -size * 0.6); c.closePath();
    c.fillStyle = `rgb(${PALE})`; c.shadowColor = `rgb(${RED})`; c.shadowBlur = 12; c.fill(); c.restore();
  }
  function text(s: string, p: P, dy: number, w: number) {
    c.font = "600 12px system-ui, sans-serif";
    c.textAlign = "center";
    const half = c.measureText(s).width / 2 + 6;
    const x = Math.max(half, Math.min(w - half, p.x));
    c.lineWidth = 4; c.lineJoin = "round"; c.strokeStyle = "rgba(5,8,11,.85)"; c.strokeText(s, x, p.y + dy);
    c.fillStyle = `rgb(${PALE})`; c.fillText(s, x, p.y + dy);
  }

  function flight(r: Route, k: number, w: number) {
    const stops: Place[] = [...(r.from ? [r.from] : []), ...r.via];
    const pts = stops.map((s) => map.project([s[0], s[1]]) as P);
    const lens = pts.slice(1).map((p, i) => Math.hypot(p.x - pts[i].x, p.y - pts[i].y));
    const all = lens.reduce((a, b) => a + b, 0) || 1;
    let left = clamp(k / FLIGHT) * all;
    let head = pts[0];
    let angle = 0;
    const named = [0];
    for (let i = 0; i < lens.length; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      // Faint and widely dashed where only the direction is known.
      const loose = i === 0 && r.from;
      line(a, b, "rgba(5,8,11,.55)", 5);
      line(a, b, `rgba(${PALE},.45)`, 1.5, loose ? [3, 7] : [7, 5]);
      const part = clamp(left / (lens[i] || 1));
      if (left > 0) {
        head = { x: a.x + (b.x - a.x) * part, y: a.y + (b.y - a.y) * part };
        angle = Math.atan2(b.y - a.y, b.x - a.x);
        line(a, head, `rgba(${RED},${loose ? 0.85 : 1})`, loose ? 2.5 : 3.5, loose ? [3, 7] : [7, 5]);
        if (part >= 1) named.push(i + 1);
      }
      left -= lens[i];
    }
    const end = pts.at(-1)!;
    pts.forEach((p, i) => { if (i < pts.length - 1) { dot(p, 3.5, `rgba(${PALE},.9)`); } });
    if (k < FLIGHT) arrow(head, angle);
    else {
      burst(end, (k - FLIGHT) / 0.2);
      if (r.end !== "hit" && k > FLIGHT + 0.08) line({ x: end.x - 5, y: end.y - 5 }, { x: end.x + 5, y: end.y + 5 }, `rgb(${RED})`, 3), line({ x: end.x + 5, y: end.y - 5 }, { x: end.x - 5, y: end.y + 5 }, `rgb(${RED})`, 3);
    }
    // Names stand on the side away from the line's next stretch.
    const lower = pts[0].y > end.y;
    for (const i of named) if (stops[i][2]) text(stops[i][2]!, pts[i], i === stops.length - 1 ? (lower ? -20 : 28) : lower ? 20 : -12, w);
    // Below a flat line, where its names stand above; beside a steep one.
    const flat = Math.abs(end.x - pts[0].x) > 2 * Math.abs(end.y - pts[0].y);
    const by = flat ? 0.3 : 0.5;
    const mid = { x: pts[0].x + (end.x - pts[0].x) * by, y: pts[0].y + (end.y - pts[0].y) * by };
    if (all > 110) text(r.via.length > 1 ? "Approximate path" : "Direction only", flat ? mid : { x: mid.x + 70, y: mid.y }, flat ? 28 : 4, w);
  }

  const draw: Record<Scene, (p: P, k: number) => void> = {
    // Three blasts, one after the other.
    strike: (p, k) => [0, 0.22, 0.44].forEach((t, i) => burst({ x: p.x + [0, 16, -14][i], y: p.y + [0, -9, 11][i] }, (k - t) / 0.4, 40 - i * 6)),
    // A hull that burns on spreading waves.
    ship(p, k) {
      for (const t of [0, 0.33, 0.66]) { const q = (k + t) % 1; c.beginPath(); c.ellipse(p.x, p.y + 10, 14 + 40 * q, 5 + 14 * q, 0, 0, 7); c.strokeStyle = `rgba(150,205,255,${0.7 * (1 - q)})`; c.lineWidth = 2; c.stroke(); }
      const y = p.y + Math.sin(k * Math.PI * 4) * 1.5;
      c.beginPath(); c.moveTo(p.x - 19, y + 2); c.lineTo(p.x + 21, y + 2); c.lineTo(p.x + 14, y + 11); c.lineTo(p.x - 15, y + 11); c.closePath(); c.fillStyle = `rgb(${PALE})`; c.fill();
      c.fillRect(p.x - 14, y - 7, 8, 9);
      burst({ x: p.x + 6, y }, k / 0.3, 34);
      if (k > 0.15) for (let i = 0; i < 6; i++) { const q = (k * 3 + i / 6) % 1; dot({ x: p.x + 6 + q * 12, y: y - 2 - q * 34 }, 3 + q * 7, `rgba(90,90,95,${0.6 * (1 - q)})`); }
    },
    // A four-armed drone that circles over the place.
    drone(p, k) {
      ring(p, 34, `rgba(${PALE},.3)`, 1);
      const a = k * Math.PI * 2;
      const q = { x: p.x + Math.cos(a) * 34, y: p.y + Math.sin(a) * 34 };
      for (let i = 1; i < 14; i++) dot({ x: p.x + Math.cos(a - i * 0.07) * 34, y: p.y + Math.sin(a - i * 0.07) * 34 }, 2, `rgba(${RED},${0.6 * (1 - i / 14)})`);
      for (const [dx, dy] of [[-7, -7], [7, -7], [-7, 7], [7, 7]]) { const e = { x: q.x + dx, y: q.y + dy }; line(q, e, `rgb(${PALE})`, 2); ring(e, 4, `rgb(${PALE})`, 1.5); }
      dot(q, 3.5, `rgb(${RED})`);
    },
    // Hit in the air, then it falls.
    downed(p, k) {
      const top = { x: p.x - 46, y: p.y - 62 };
      if (k < 0.3) { const q = k / 0.3; const h = { x: top.x - 50 * (1 - q), y: top.y - 6 * (1 - q) }; line({ x: h.x - 26, y: h.y - 3 }, h, `rgba(${PALE},.5)`, 2); arrow(h, 0.1); }
      burst(top, (k - 0.3) / 0.22, 26);
      const q = clamp((k - 0.34) / 0.36);
      if (q > 0) {
        const at = (s: number) => ({ x: top.x + 46 * s, y: top.y + 62 * s * s });
        for (let i = 0; i < 24; i++) { const s = (i / 24) * q; dot(at(s), 2 + 2 * (1 - s), `rgba(120,120,125,${0.55 * (1 - clamp(k - 0.7) * 3)})`); }
        if (q < 1) dot(at(q), 4, `rgb(${AMBER})`);
      }
      burst(p, (k - 0.7) / 0.22, 24);
    },
    // Lit windows that go out, one after the other.
    power(p, k) {
      for (let i = 0; i < 37; i++) {
        const r = 8 * Math.sqrt(i) + 3;
        const q = { x: p.x + Math.cos(i * 2.4) * r, y: p.y + Math.sin(i * 2.4) * r };
        const off = 0.12 + 0.55 * (((i * 7) % 37) / 37);
        const lit = k < off ? 1 : k < off + 0.05 ? 0.5 + 0.5 * Math.sin(k * 400) : 0;
        if (lit) dot(q, 6, `rgba(${AMBER},${0.25 * lit})`);
        dot(q, 2.6, lit ? `rgba(${AMBER},${lit})` : "rgba(90,96,104,.9)");
      }
    },
    // Waves from the ground, and an aircraft that loses its way.
    jamming(p, k) {
      for (const t of [0, 0.25, 0.5, 0.75]) { const q = (k * 1.5 + t) % 1; ring(p, 10 + 66 * q, `rgba(${RED},${0.75 * (1 - q)})`, 2); }
      const x = (q: number) => ({ x: p.x - 90 + 180 * q, y: p.y - 34 + (q > 0.3 && q < 0.75 ? Math.sin(q * 60) * 9 : 0) });
      for (let i = 1; i < 30; i++) { const q = k - i * 0.012; if (q > 0) dot(x(q), 1.3, `rgba(${PALE},${0.8 * (1 - i / 30)})`); }
      const [a, b] = [x(k), x(k + 0.01)];
      arrow(a, Math.atan2(b.y - a.y, b.x - a.x), 8);
    },
    // A network in which one machine after the other falls.
    cyber(p, k) {
      const nodes = Array.from({ length: 9 }, (_, i) => ({ x: p.x + Math.cos(i * 0.785) * (i ? 26 + 16 * (i % 2) : 0), y: p.y + Math.sin(i * 0.785) * (i ? 26 + 16 * (i % 2) : 0) }));
      nodes.slice(1).forEach((n, i) => {
        const q = clamp((k - 0.1 - i * 0.07) / 0.12);
        line(nodes[0], n, `rgba(${LILAC},.45)`, 1.5);
        if (q > 0) line(nodes[0], { x: nodes[0].x + (n.x - nodes[0].x) * q, y: nodes[0].y + (n.y - nodes[0].y) * q }, `rgb(${RED})`, 2.5);
        dot(n, 5, q >= 1 ? `rgb(${RED})` : `rgb(${LILAC})`);
      });
      dot(nodes[0], 7, `rgb(${RED})`);
      ring(nodes[0], 7 + 14 * ((k * 3) % 1), `rgba(${RED},${1 - ((k * 3) % 1)})`);
    },
    // A radar sweep over the area.
    warning(p, k) {
      c.setLineDash([5, 5]); ring(p, 44, `rgba(${AMBER},.9)`); c.setLineDash([]);
      for (let i = 0; i < 26; i++) { const a = k * Math.PI * 4 - i * 0.035; line(p, { x: p.x + Math.cos(a) * 44, y: p.y + Math.sin(a) * 44 }, `rgba(${AMBER},${0.55 * (1 - i / 26)})`, 2); }
    },
  };

  function paint() {
    frame = 0;
    if (!now) return;
    const box = map.getCanvas();
    const [w, h] = [box.clientWidth, box.clientHeight];
    const dpr = Math.min(devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
    }
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.clearRect(0, 0, w, h);
    // Without motion: the picture near the end of a run, which shows the most.
    const k = still() ? (now.route ? 0.7 : 0.6) : ((performance.now() - now.t0) % LOOP) / LOOP;
    if (now.route) flight(now.route, k, w);
    else {
      // Drawn larger where there is room.
      const p = map.project(now.at) as P;
      const size = w > 760 ? 1.8 : 1.25;
      c.translate(p.x, p.y);
      c.scale(size, size);
      draw[now.scene]({ x: 0, y: 0 }, k);
    }
    if (!still()) frame = requestAnimationFrame(paint);
  }
  map.on("move", () => { if (now && still()) paint(); });

  return {
    start(at: [number, number], scene: Scene, route?: Route) {
      cancelAnimationFrame(frame);
      now = { at, scene, route, t0: performance.now() };
      paint();
    },
    stop() {
      if (!now) return;
      now = undefined;
      cancelAnimationFrame(frame);
      // The last picture left the canvas shifted and scaled to its place: cleared like that, most of it would stay.
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
    },
  };
}

/** Middle of a route and the zoom at which it fits into `w` by `h` pixels. */
export function frameRoute(r: Route, w: number, h: number, most: number): { at: [number, number]; zoom: number } {
  const pts = [...(r.from ? [r.from] : []), ...r.via];
  const y = (lat: number) => Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360)) / (2 * Math.PI);
  const [xs, ys] = [pts.map((p) => p[0] / 360), pts.map((p) => y(p[1]))];
  const span = (a: number[]) => Math.max(...a) - Math.min(...a);
  const mid = (a: number[]) => (Math.max(...a) + Math.min(...a)) / 2;
  const zoom = Math.min(most, Math.log2(w / 512 / (span(xs) || 1e-9)), Math.log2(h / 512 / (span(ys) || 1e-9)));
  return { at: [mid(xs) * 360, (Math.atan(Math.exp(mid(ys) * 2 * Math.PI)) * 360) / Math.PI - 90], zoom };
}
