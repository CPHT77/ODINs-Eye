import "@fontsource-variable/familjen-grotesk/wght.css";
import "@fontsource-variable/schibsted-grotesk/wght.css";
import "./style.css";
import type { Theme } from "../../collector/lib/themes.ts";
import { impact, impactThen, LEVELS } from "../../shared/impact.ts";
import { routeOf } from "../../shared/routes.ts";
import { fields, kind } from "../../shared/words.ts";
import { asText, type Story } from "../../shared/brief.ts";
import { h, link } from "./dom.ts";
import { decisionItem, decisions, drawToday, keepSeen, placeOf, readStories, stories, storyByKey, storyOf, sureLine } from "./today.ts";
import { createAnim, frameRoute, sceneOf } from "./anim.ts";
import { FEEDS, startLive } from "./live.ts";
import { bringNear, addBase, addThemes, type Base, BASES, createMap, drawTheme, type Hit, pick, setBase, setShown, viewTest } from "./map.ts";
import { createPlayer, type Event as Playable, NEAR, pickRound, type Stop } from "./play.ts";
import { drawStats, drawTeaser } from "./stats.ts";
import { drawFeeds, setupFeeds } from "./feeds.ts";
import { active, added, addFeed, byId, details, feeds, forget, generatedAt, getJson, type Layer, layers, load, loaded, readFeeds, setCatalogue, version } from "./store.ts";
import { BACKDROP, BEARS_ON, inRegion, NONE, ALL, type Preset, PRESETS, THEMES } from "./themes.ts";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const num = (n: number) => n.toLocaleString("en-GB");
const web = (u: unknown): string | undefined => (typeof u === "string" && /^https?:\/\//i.test(u) ? u : undefined);
const ago = (ms: number) => {
  const m = Math.round((Date.now() - ms) / 60_000);
  if (m < 0) return new Date(ms).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
  if (m < 1) return "just now";
  if (m < 60) return `${m} min ago`;
  if (m < 48 * 60) return `${Math.round(m / 60)} h ago`;
  return `${Math.round(m / 1440)} days ago`;
};
/** Midnight or noon sharp is how sources write a day without a time: then only the day is known. */
const when = (iso: string) => {
  const ms = Date.parse(iso);
  if (ms % 43_200_000) return `${new Date(ms).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })} (${ago(ms)})`;
  const days = Math.round((Date.parse(new Date().toISOString().slice(0, 10)) - Date.parse(iso.slice(0, 10))) / 86_400_000);
  return `${new Date(ms).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "UTC" })} (${days < 1 ? "today" : days === 1 ? "yesterday" : `${days} days ago`})`;
};
/** A repository on GitHub, or the publisher's own page. */
const repoLink = (r: string) => (r.startsWith("https:") ? link(r, new URL(r).hostname.replace("www.", "")) : link(`https://github.com/${r}`, r));
const terms = (s?: string) => (!s || s === "unspecified" ? undefined : s.replace("repo unspecified", "repository states no licence"));
const framed = window.self !== window.top;
const phone = matchMedia("(max-width: 760px)");
const KEY = "odins-eye:v4";
const themeIds = Object.keys(THEMES) as Theme[];

let since = 0;
let hours = 0;
/** The least impact shown, 0 to 3. */
let least = 0;
let events: Playable[] = [];
let places: Awaited<ReturnType<typeof addBase>> | undefined;
let recent: { l: string; i: number; t: number; title?: string; label?: string; at: [number, number]; c?: string }[] = [];

// ---------- where to start: the link, else the last visit, else the Watch view ----------
interface State { c: [number, number]; z: number; on: string[]; h: number; m: Base; p: number }
function readState(): Partial<State> {
  const q = new URLSearchParams(location.hash.slice(1));
  if (q.has("on")) {
    const [z, lat, lon] = (q.get("at") ?? "").split("/").map(Number);
    return {
      on: (q.get("on") ?? "").split(",").filter(Boolean),
      h: Number(q.get("h")) || 0,
      p: Number(q.get("p")) || 0,
      m: (q.get("m") ?? undefined) as Base | undefined,
      ...([z, lat, lon].every(Number.isFinite) && Math.abs(lat) <= 90 && { z, c: [lon, lat] as [number, number] }),
    };
  }
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}");
  } catch {
    return {};
  }
}
const asked = new URLSearchParams(location.hash.slice(1));
const first = readState();
// The address was for the start. A reload later opens as usual.
if (!framed && location.hash) history.replaceState(null, "", location.pathname + location.search);
let base: Base = BASES.some((b) => b.id === first.m) ? first.m! : "satellite";
const map = await createMap({ center: first.c ?? [28, 38], zoom: first.z ?? (phone.matches ? 1.35 : 2.3) });
if (!phone.matches) map.setPadding({ left: 340, right: 340, top: 0, bottom: 0 });
addThemes(map);
function goTo([w, s, e, n]: NonNullable<Preset["box"]>, jump = false) {
  map.fitBounds([[w, s], [e, n]], { padding: 16, animate: !jump && !matchMedia("(prefers-reduced-motion: reduce)").matches, duration: 1600 });
}
if (!first.c) goTo(PRESETS[0].box!, true);
// The panels start where the header ends, however many rows its buttons take.
new ResizeObserver(() => document.documentElement.style.setProperty("--head-h", `${$("top").offsetHeight}px`)).observe($("top"));

const linkState = () => {
  const c = map.getCenter();
  return `#at=${map.getZoom().toFixed(2)}/${c.lat.toFixed(3)}/${c.lng.toFixed(3)}&on=${[...active].join(",")}${hours ? `&h=${hours}` : ""}${least ? `&p=${least}` : ""}${base === "satellite" ? "" : `&m=${base}`}`;
};
function save() {
  // The places that Play passes are not where the visitor left off.
  if (player.on) return;
  const c = map.getCenter();
  try {
    localStorage.setItem(KEY, JSON.stringify({ c: [c.lng, c.lat], z: map.getZoom(), on: [...active], h: hours, m: base, p: least }));
  } catch {}
}

// ---------- panels ----------
/** Which button at the bottom leads to a screen, for those that have none of their own. */
const UNDER: Record<string, string> = { item: "map", latest: "more", layers: "more", sources: "more", feeds: "more" };
function go(tab: string) {
  document.body.dataset.tab = tab;
  $("sources").hidden = tab !== "sources";
  $("stats").hidden = tab !== "stats";
  $("feeds").hidden = tab !== "feeds";
  for (const b of $("tabs").querySelectorAll("button")) {
    if (b.dataset.go === (UNDER[tab] ?? tab)) b.setAttribute("aria-current", "page");
    else b.removeAttribute("aria-current");
  }
  if (tab === "today" || tab === "decisions") seen(tab);
  if (tab === "sources") drawSources();
  if (tab === "feeds") drawFeeds();
  if (tab === "stats") drawStats({
    stories, open: openStory,
    decisions: (p) => decisions.filter((x) => (p.id === "eu" && x.eu) || x.c.some((c) => p.c.includes(c))).map((x) => decisionItem(x, { copy: (text) => copy(text, "Brief copied") })),
    map: (p) => {
      const own = ({ DK: "baltic", PL: "poland", DE: "germany", UA: "ukraine" } as Record<string, string>)[p.id];
      const view = PRESETS.find((x) => x.id === (own ?? "world"))!;
      choosePreset(own ? view : { ...view, box: p.box, area: p.box, countries: p.c, region: `in ${p.long}` });
    },
  });
  if (tab === "today" || tab === "decisions" || tab === "latest") $("dash").scrollTop = 0;
}
for (const box of ["tabs", "more"])
  $(box).addEventListener("click", (e) => {
    const to = ((e.target as HTMLElement).closest("[data-go]") as HTMLElement | null)?.dataset.go;
    if (!to) return;
    if (player.on) player.stop();
    closeCard();
    go(to);
  });
$("sources-close").addEventListener("click", () => go("map"));
$("stats-close").addEventListener("click", () => go("map"));
$("feeds-close").addEventListener("click", () => go("map"));
$("feeds-open").addEventListener("click", () => go("feeds"));
setupFeeds({
  async pick(id, on) {
    if (on) addFeed(id, true);
    await setOn([id], on);
    if (!on) addFeed(id, false);
    drawLayers();
    dashboard();
    save();
  },
  show(f) {
    go("map");
    if (!active.has(f.id)) setOn([f.id], true);
    if (f.box) goTo(f.box[2] - f.box[0] > 150 ? [-150, -50, 170, 72] : f.box);
  },
});
addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if (player.on) player.stop();
  else if (!$("bases").hidden) openBases(false);
  else if (!$("sources").hidden || !$("stats").hidden || !$("feeds").hidden) go("map");
  else closeCard();
});
let toastTimer = 0;
function toast(text: string) {
  $("toast").textContent = text;
  $("toast").classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => $("toast").classList.remove("on"), 2600);
}

// ---------- layers ----------
async function setOn(ids: string[], on: boolean) {
  const touched = new Set<Theme>();
  const failed: string[] = [];
  for (const id of ids) {
    if (!byId.has(id)) continue;
    if (on) active.add(id);
    else active.delete(id);
    touched.add(byId.get(id)!.theme);
  }
  marks();
  if (on) {
    const queue = ids.filter((id) => byId.has(id) && !loaded.has(id));
    const many = queue.length > 40;
    let done = 0;
    await Promise.all(
      Array.from({ length: 8 }, async () => {
        for (let id = queue.shift(); id; id = queue.shift()) {
          await load(id).catch(() => failed.push(id!));
          if (many && ++done % 20 === 0) toast(`${done} layers loaded`);
        }
      }),
    );
  }
  // A layer's file is gone once the site has refreshed: take in the new data, these layers included.
  if (failed.length && (await refresh())) return;
  for (const id of failed) active.delete(id);
  if (failed.length) toast(`${failed.length} ${failed.length === 1 ? "layer" : "layers"} could not be loaded`);
  for (const t of touched) drawTheme(map, t);
  marks();
  dashboard();
  save();
}
/** The feeds a reader has added and left on stay on, whichever view they pick. */
async function only(ids: string[], keep = true) {
  const want = new Set([...ids, ...(keep ? [...active].filter((id) => byId.get(id)?.extra) : [])]);
  await setOn([...active].filter((id) => !want.has(id)), false);
  await setOn(ids.filter((id) => !active.has(id)), true);
}
const presetIds = (p: Preset) =>
  layers.filter((l) => (!l.extra || p.id === "all") && (p.layers ? p.layers.includes(l.id) : p.themes ? p.themes.includes(l.theme) : true)).map((l) => l.id);

/** The view picked last. It keeps its area while single layers are switched. */
let chosen: Preset | undefined;
function choosePreset(p: Preset) {
  chosen = p;
  closeCard();
  go("map");
  if (p.box) goTo(p.box);
  only(presetIds(p));
}
function drawLayers() {
  $("presets").replaceChildren(
    ...PRESETS.map((p) => h("button", { "data-preset": p.id, onclick: () => choosePreset(p) }, p.name)),
  );
  $("layer-sets").replaceChildren(...[ALL, NONE].map((p) => h("button", { class: "plain", onclick: () => { chosen = undefined; only(presetIds(p), false); } }, p.id === "all" ? "Turn all on" : "Turn all off")));
  const mine = layers.filter((l) => l.extra).sort((a, b) => a.name.localeCompare(b.name));
  $("mine").replaceChildren(...(mine.length ? [h("h3", {}, "Added by you"), ...mine.map((l) => h("label", { class: "lay" },
    h("input", { type: "checkbox", "data-layer": l.id, color: THEMES[l.theme].color, onchange: (e: Event) => setOn([l.id], (e.target as HTMLInputElement).checked) }),
    h("span", {}, l.name), h("span", { class: "n" }, num(l.count))))] : []));
  const open = new Set([...$("themes").querySelectorAll("details[open]")].map((d) => (d as HTMLElement).dataset.theme));
  $("themes").replaceChildren(
    ...themeIds.filter((t) => layers.some((l) => l.theme === t && !l.extra)).map((t) => {
      const list = layers.filter((l) => l.theme === t && !l.extra).sort((a, b) => a.name.localeCompare(b.name));
      const box = h("details", { "data-theme": t, open: open.has(t) },
        h("summary", {}, h("span", { class: "dot", color: THEMES[t].color }), THEMES[t].name, h("span", { class: "n" })));
      const fill = () => {
        if (box.childElementCount > 1) return;
        box.append(
          h("button", { class: "all", onclick: () => {
            const ids = list.map((l) => l.id);
            setOn(ids, !ids.every((id) => active.has(id)));
          } }, "Turn all on or off"),
          ...list.map((l) => h("label", { class: "lay" },
            h("input", { type: "checkbox", "data-layer": l.id, color: THEMES[t].color, onchange: (e: Event) => setOn([l.id], (e.target as HTMLInputElement).checked) }),
            h("span", {}, l.name, h("small", {}, l.live ? `Read ${l.live.every}` : l.description)),
            h("span", { class: "n", "data-count": l.id }, num(l.count)))),
        );
        marks();
      };
      box.addEventListener("toggle", fill);
      if (open.has(t)) fill();
      return box;
    }),
  );
  marks();
}
const same = (a: string[], b: string[]) => a.length === b.length && a.every((x) => b.includes(x));
/** Brings ticks, counts and pressed buttons in line with what is on. */
function marks() {
  for (const i of $("layers").querySelectorAll<HTMLInputElement>("[data-layer]")) i.checked = active.has(i.dataset.layer!);
  for (const n of $("themes").querySelectorAll<HTMLElement>("[data-count]")) n.textContent = num(byId.get(n.dataset.count!)?.count ?? 0);
  for (const d of $("themes").querySelectorAll<HTMLElement>("details")) {
    const list = layers.filter((l) => l.theme === d.dataset.theme && !l.extra);
    d.querySelector(".n")!.textContent = `${list.filter((l) => active.has(l.id)).length} of ${list.length}`;
  }
  for (const b of $("presets").querySelectorAll("button")) {
    const ids = presetIds(PRESETS.find((p) => p.id === b.dataset.preset)!);
    const on = ids.length === [...active].filter((id) => !byId.get(id)?.extra).length && ids.every((id) => active.has(id));
    // Two views can have the same layers and differ in region only.
    b.setAttribute("aria-pressed", String(on && (chosen?.id === b.dataset.preset || !chosen || !same(ids, presetIds(chosen)))));
  }
  $("on-summary").textContent = `${num(active.size)} of ${num(layers.length)} layers on`;
}

// ---------- time window ----------
const WINDOWS: [number, string][] = [[0, "Any time"], [24, "24 hours"], [168, "7 days"], [720, "30 days"]];
function setHours(to: number) {
  hours = to;
  since = to ? Math.round(Date.now() / 60_000) - to * 60 : 0;
  setShown(map, since, least);
  $("time").replaceChildren(
    ...WINDOWS.map(([n, name]) => h("button", { "aria-pressed": String(n === hours), onclick: () => {
      setHours(n);
      dashboard();
      save();
      if (n) toast("Showing only items that carry a time");
    } }, name)),
  );
}

// ---------- impact ----------
/** From the most to the least, as the legend lists them. */
const SHOWN: [number, string, string][] = [[3, "High only", "hi"], [2, "Elevated and up", "el"], [0, "Everything", "all"]];
function setLeast(to: number) {
  least = to;
  setShown(map, since, least);
  $("impact").replaceChildren(
    h("strong", {}, "Impact"),
    ...SHOWN.map(([n, name, look]) => h("button", { "aria-pressed": String(n === least), onclick: () => {
      setLeast(n);
      openImpact(false);
      dashboard();
      save();
    } }, h("i", { class: `mark ${look}`, "aria-hidden": true }), name)),
  );
  $("impact-open").classList.toggle("set", least > 0);
}
/** Only on phones; on larger screens the legend is always there. */
function openImpact(open: boolean) {
  $("impact").classList.toggle("open", open);
  $("impact-open").setAttribute("aria-expanded", String(open));
}
$("impact-open").addEventListener("click", () => { openBases(false); openImpact(!$("impact").classList.contains("open")); });

// ---------- old data ----------
const STALE_HOURS = 3;
/** The site is rebuilt every hour. When that stops, nothing on it may look current. */
function drawStale() {
  const old = generatedAt ? (Date.now() - Date.parse(generatedAt)) / 3_600_000 : 0;
  $("stale").hidden = old <= STALE_HOURS;
  if (old > STALE_HOURS) $("stale").textContent = `Data is ${old < 48 ? `${Math.floor(old)} hours` : `${Math.floor(old / 24)} days`} old. The hourly update has not come through.`;
}

// ---------- dashboard ----------
function dashboard() {
  drawStale();
  const sees = viewTest(map);
  const perTheme = new Map<Theme | "added", number>();
  let shown = 0;
  for (const id of active) {
    const d = loaded.get(id);
    // What lies there every day is not counted: thousands of ships would hide the events.
    if (!d || BACKDROP.has(id)) continue;
    const { theme: own, extra } = byId.get(id)!;
    const theme = extra ? "added" : own;
    let n = 0;
    for (let i = 0; i < d.lon.length; i++) if ((!since || (d.time[i] ?? 0) >= since) && (!least || extra || (d.level[i] ?? 0) >= least) && inRegion(chosen, [d.lon[i], d.lat[i]], d.details?.[i]?.c) && sees(d.lon[i], d.lat[i])) n++;
    shown += n;
    perTheme.set(theme, (perTheme.get(theme) ?? 0) + n);
  }
  const all = layers.filter((l) => !l.live && !l.extra).flatMap((l) => l.sources);
  const good = all.filter((s) => s.status === "ok").length;
  const fig = (n: string, text: string) => h("div", {}, h("b", {}, n), h("span", {}, text));
  $("figures").replaceChildren(
    fig(num(shown), "items in view"),
    h("button", { onclick: () => go("sources") }, h("b", {}, `${good} of ${all.length}`), h("span", {}, "sources working")),
    fig(ago(Date.parse(generatedAt)).replace(" ago", ""), "since the last refresh"),
  );
  drawTeaser(() => go("stats"), chosen);
  const rows = [...perTheme].filter(([, n]) => n).sort((a, b) => b[1] - a[1]);
  const max = rows[0]?.[1] ?? 1;
  $("inview").replaceChildren(
    ...(rows.length
      ? rows.map(([t, n]) => {
          const bar = h("i", { color: t === "added" ? "#a9b1ae" : THEMES[t].color });
          bar.style.width = `${(n / max) * 100}%`;
          return h("div", { class: "row" }, h("span", {}, t === "added" ? "Feeds added by you" : THEMES[t].name), h("span", {}, num(n)), bar);
        })
      : [h("p", { class: "empty" }, active.size ? `Nothing ${least ? "of this impact " : ""}from these layers here. Zoom out${least ? ", show everything" : ""} or pick another time window.` : "No layers are on. Choose a view such as Baltic picture.")]),
  );
  drawLatest(sees);
}
const levelOf = (r: Hit) => loaded.get(r.l)?.level[r.i] ?? 0;
function drawLatest(sees = viewTest(map)) {
  const here = $<HTMLInputElement>("latest-here").checked;
  const live = [...active].filter((id) => byId.get(id)?.live && loaded.has(id)).flatMap((id) => {
    const d = loaded.get(id)!;
    return d.time.map((t, i) => ({ l: id, i, t, title: d.details![i].title, label: d.details![i].label, at: [d.lon[i], d.lat[i]] as [number, number], c: undefined as string | undefined }));
  });
  const perLayer = new Map<string, number>();
  const cap = active.size > 3 ? 4 : 15;
  const list = [...live, ...recent]
    .filter((r) => active.has(r.l) && r.t >= since && levelOf(r) >= least && inRegion(chosen, r.at, r.c) && (!here || sees(...r.at)))
    .sort((a, b) => b.t - a.t)
    .filter((r) => {
      const n = (perLayer.get(r.l) ?? 0) + 1;
      perLayer.set(r.l, n);
      return n <= cap;
    })
    .slice(0, 40);
  $("latest").replaceChildren(
    ...(list.length
      ? list.map((r) => {
          const l = byId.get(r.l)!;
          return h("li", {}, h("button", { onclick: () => show([{ l: r.l, i: r.i }], 0, true) },
            h("span", { class: levelOf(r) === 3 ? "dot hi" : "dot", color: THEMES[l.theme].color }),
            h("span", {}, [r.title ?? l.name, kind(r.l, r.label)].filter(Boolean).join(" · ")),
            h("small", {}, `${l.name}, ${ago(r.t * 60_000)}`)));
        })
      : [h("li", { class: "empty" }, `Nothing${least === 3 ? " of high impact" : ""}${chosen?.region ? ` ${chosen.region}` : ""} in the ${hours ? `past ${span(hours)}` : "past weeks"}.${least ? " Choose Everything under Impact to see smaller events." : ""}`)]),
  );
}
$("latest-here").addEventListener("change", () => drawLatest());

// ---------- one item ----------
let hits: Hit[] = [];
let shownAt = 0;
let turn = 0;
/** While new data takes the place of the old. */
let swapping = false;
function closeCard() {
  turn++;
  anim.stop();
  bringNear(map);
  $("card").hidden = true;
  (map.getSource("picked") as any)?.setData({ type: "FeatureCollection", features: [] });
  if (document.body.dataset.tab === "item") go("map");
}
async function show(list: Hit[], k: number, fly = false, rate = impact as typeof impactThen) {
  // What is on screen still counts by the old numbers.
  if (swapping) return;
  hits = list;
  shownAt = k;
  const mine = ++turn;
  const { l: id, i } = list[k];
  const layer = byId.get(id)!;
  let d: Record<string, any>;
  try {
    await load(id);
    d = await details(id, i);
  } catch {
    // Files of an earlier version are gone once the site has refreshed, and so is the item's number.
    if (!(await refresh())) toast("The details could not be loaded");
    return;
  }
  if (mine !== turn) return;
  const own = loaded.get(id)!;
  const at: [number, number] = [own.lon[i], own.lat[i]];
  const src = layer.sources[d._s ?? 0] ?? layer.sources[0];
  const feed = FEEDS.find((f) => f.id === id);
  const url = web(d.url);
  const img = web(d.image);
  // A feed added by the reader is shown as it is: its events are not weighed.
  const rated = layer.extra ? { level: 0 as const, why: "", watch: undefined } : rate(id, d);
  const { level } = rated;
  const route = level === 3 ? routeOf(id, d, at) : undefined;
  // The story knows more than one report: the item that leads it speaks for all of them.
  const story = storyOf(id, i);
  const lead = story?.refs[0].l === id && story.refs[0].i === i ? story : undefined;
  const said = d.label !== undefined ? kind(id, d.label) : d.value !== undefined ? `${num(d.value)}${src.unit ? ` ${src.unit}` : ""}` : undefined;
  const pic = h("div");
  const around = bringNear(map, level >= 2 && BEARS_ON[id] ? at : undefined, BEARS_ON[id]);
  around.delete(id);
  const card = $("card");
  card.replaceChildren(h("div", {},
    h("div", { class: "bar" },
      list.length > 1
        ? h("span", {}, h("button", { class: "plain", "aria-label": "Previous item", onclick: () => show(hits, (shownAt + hits.length - 1) % hits.length) }, "←"),
            ` ${k + 1} of ${list.length} here `,
            h("button", { class: "plain", "aria-label": "Next item", onclick: () => show(hits, (shownAt + 1) % hits.length) }, "→"))
        : h("span"),
      h("button", { class: "plain", onclick: closeCard }, "Close")),
    h("p", { class: "of" }, h("span", { class: "dot", color: THEMES[layer.theme].color }), layer.name),
    h("h3", {}, lead?.title ?? String(d.title ?? layer.name)),
    !lead?.what && said && h("p", { class: "val" }, said),
    lead && sureLine(lead),
    lead?.what && h("p", { class: "what" }, h("b", {}, "What happened: "), lead.what),
    level > 0 && h("div", { class: "why" }, h("strong", {}, h("i", { class: `mark ${["", "", "el", "hi"][level]}`, "aria-hidden": true }), `${LEVELS[level]} impact`),
      h("p", {}, h("b", {}, "Why it matters: "), lead?.why ?? rated.why),
      (lead ? lead.watch : rated.watch) && h("p", {}, h("b", {}, "What to watch: "), lead ? lead.watch : rated.watch),
      route && h("p", {}, h("b", {}, "The path: "), route.basis, route.source && " ", route.source && link(route.source.url, route.source.name)),
      h("p", { class: "also" }, !lead || lead.auto ? "Automatic text, by fixed rules." : "An assessment, written after reading the reports.")),
    lead && h("p", { class: "src-line" }, "Sources: ", ...lead.sources.flatMap((x, n) => [n ? ", " : "", x.u ? link(x.u, x.n) : x.n]), lead.keys.length > 1 && `. ${lead.keys.length} reports in all.`),
    lead && h("div", { class: "acts" },
      h("button", { class: "plain", onclick: () => copy(asText(lead, storyLink(lead)), "Brief copied") }, "Copy as brief"),
      h("button", { class: "plain", onclick: () => copy(storyLink(lead), "Link copied") }, "Copy link")),
    story && !lead && h("button", { class: "plain part", onclick: () => openStory(story) }, `Part of: ${story.title}`),
    h("dl", {},
      ...[
        ["Time", d.time && !Number.isNaN(Date.parse(d.time)) ? when(d.time) : undefined],
        ...fields(lead?.what ? {} : d.extra),
        ["Position", `${at[1].toFixed(3)}, ${at[0].toFixed(3)}`],
      ].filter(([, v]) => v !== undefined && v !== null && v !== "").flatMap(([key, v]) => [h("dt", {}, String(key)), h("dd", {}, String(v))])),
    /place not given/i.test(String(d.extra?.place)) && h("p", { class: "src-line" }, "The source names no exact place. The mark is in the middle of the country."),
    around.size > 0 && h("p", { class: "src-line" }, `Within ${BEARS_ON[id]} km, highlighted on the map: `, [...around].map(([l, n]) => `${byId.get(l)!.name} (${num(n)})`).join(", "), "."),
    img && pic,
    !lead && url && h("p", {}, link(url, "Open the original")),
    h("p", { class: "prov" }, lead ? "Found through: " : "Source: ", feed ? link(feed.site, feed.credit) : repoLink(src.repo),
      feed ? "." : `. Terms: ${terms(src.license) ?? "not stated"}. `, src.upstreamAt ? `Source changed ${ago(Date.parse(src.upstreamAt))}.` : ""),
  ));
  // A camera's picture comes from its operator, so only on request.
  if (img) pic.append(h("button", { class: "plain", onclick: () => pic.replaceChildren(h("img", { src: img, alt: `Current picture: ${d.title ?? layer.name}`, referrerpolicy: "no-referrer" })) }, "Load the live picture"));
  card.hidden = false;
  $("dash").scrollTop = 0;
  if (phone.matches) go("item");
  (map.getSource("picked") as any).setData({ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: at } });
  if (fly) flyTo(at, Math.max(map.getZoom(), 5));
  if (level === 3) anim.start(at, sceneOf(id, d), route);
  else anim.stop();
}
const storyLink = (s: Story) => `${location.origin}${location.pathname}#story=${s.keys[0]}`;
async function copy(text: string, done: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(done);
  } catch {
    toast("The text could not be copied");
  }
}
function openStory(s: Story) {
  if (player.on) player.stop();
  go("map");
  show([s.refs[0]], 0, true, impactThen);
}
function today() {
  drawToday({ open: openStory, play: playBrief, copy: (text) => copy(text, "Brief copied"), decisions: () => go("decisions") });
  seen(document.body.dataset.tab);
}
/** On wide screens the stories are always there, next to the map. */
function seen(tab?: string) {
  if (tab === "today" || !phone.matches) keepSeen("stories");
  if (tab === "decisions" || !phone.matches) keepSeen("decisions");
}
const anim = createAnim(map, () => still.matches);
const still = matchMedia("(prefers-reduced-motion: reduce)");
function flyTo(center: [number, number], zoom: number) {
  const offset: [number, number] = document.body.dataset.tab === "item" ? [0, -innerHeight * 0.22] : [0, 0];
  if (still.matches) map.jumpTo({ center, zoom });
  else map.flyTo({ center, zoom, offset, duration: 1400 });
}
map.on("click", (e) => {
  player.pause(true);
  openImpact(false);
  $("found").hidden = true;
  openBases(false);
  const found = pick(map, e.point, phone.matches ? 14 : 6);
  if (found.length) show(found, 0);
  else closeCard();
});
if (!phone.matches) map.on("mousemove", (e) => {
  map.getCanvas().style.cursor = pick(map, e.point, 4).length ? "pointer" : "";
});

// ---------- find a place or a layer (nothing leaves the page) ----------
const placeName = (c: string) => new Intl.DisplayNames("en", { type: "region" }).of(c);
/** Smaller towns and islands: name, position, country and, for an island, what it is. Read once somebody searches. */
let towns: [string, number, number, string, string?][] = [];
let asking = false;
function readTowns() {
  if (asking) return;
  asking = true;
  getJson<typeof towns>("towns.json").then((t) => { towns = t; find(); }, () => { asking = false; });
}
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/ł/g, "l").replace(/ø/g, "o").replace(/æ/g, "ae");
function find() {
  const q = plain($<HTMLInputElement>("find").value.trim());
  const box = $("found");
  if (q.length < 2) {
    box.hidden = true;
    return;
  }
  const pickIt = (what: string, sub: string, act: () => void) =>
    h("button", { onclick: () => { box.hidden = true; $<HTMLInputElement>("find").value = ""; closeCard(); go("map"); act(); } }, what, h("small", {}, sub));
  const starts = (a: string, b: string) => Number(plain(b).startsWith(q)) - Number(plain(a).startsWith(q));
  const has = (...x: (string | undefined)[]) => q.split(/\s+/).every((w) => x.some((t) => t && plain(t).includes(w)));
  const told = stories.filter((s) => has(s.title, s.what, placeOf(s))).slice(0, 5)
    .map((s) => pickIt(s.title, `${placeOf(s)}, ${ago(s.t * 60_000)}`, () => openStory(s)));
  const known = new Set(stories.filter((s) => has(s.title, s.what, placeOf(s))).flatMap((s) => s.refs.map((r) => `${r.l}/${r.i}`)));
  const reports = recent.filter((r) => r.title && !BACKDROP.has(r.l) && has(r.title) && !known.has(`${r.l}/${r.i}`)).slice(0, 5)
    .map((r) => pickIt(r.title!, `${byId.get(r.l)?.name ?? "Report"}, ${ago(r.t * 60_000)}`, () => { if (!active.has(r.l)) setOn([r.l], true); show([{ l: r.l, i: r.i }], 0, true); }));
  readTowns();
  const town = towns.filter((c) => plain(c[0]).startsWith(q)).slice(0, 4)
    .map((c) => pickIt(c[0], c[4] ?? `Town in ${placeName(c[3])}`, () => flyTo([c[1], c[2]], c[4] ? 8 : 10)));
  const country = (places?.countries ?? []).filter((c) => plain(c[0]).includes(q)).sort((a, b) => starts(a[0], b[0])).slice(0, 3)
    .map((c) => pickIt(c[0], "Country", () => flyTo([c[1], c[2]], 4.5)));
  const city = (places?.cities ?? []).filter((c) => plain(c[0]).startsWith(q) || (c[5] && plain(c[5]).startsWith(q))).slice(0, 4)
    .map((c) => pickIt(c[0], `City in ${placeName(c[4])}`, () => flyTo([c[1], c[2]], 9)));
  const lay = layers.filter((l) => plain(`${l.name} ${l.description} ${l.sources.map((s) => `${s.name} ${s.repo}`).join(" ")}`).includes(q))
    .sort((a, b) => Number(plain(b.name).includes(q)) - Number(plain(a.name).includes(q))).slice(0, 8)
    .map((l) => pickIt(l.name, `Layer, ${num(l.count)} items${active.has(l.id) ? ", already on" : ""}`, () => { setOn([l.id], true); toast(`${l.name} is on`); }));
  const all = [...told, ...country, ...city, ...town, ...reports, ...lay];
  box.replaceChildren(...(all.length ? all : [h("p", { class: "empty", style: "padding:12px" }, "Nothing found. Search knows the events of the past weeks, places and layers.")]));
  box.hidden = false;
}
$("find").addEventListener("input", find);
$("find").addEventListener("keydown", (e) => {
  if (e.key === "Enter") ($("found").querySelector("button") as HTMLElement)?.click();
  if (e.key === "Escape") $("found").hidden = true;
});

// ---------- every source ----------
const STATUS: Record<string, string> = { ok: "Working", held: "Held back", empty: "Nothing to report", error: "Failing" };
function drawSources() {
  const q = plain($<HTMLInputElement>("sources-find").value.trim());
  const st = $<HTMLSelectElement>("sources-status").value;
  const all = layers.filter((l) => !l.live).flatMap((l) => l.sources.map((s) => ({ s, l })));
  const list = all
    .filter(({ s, l }) => (!st || s.status === st) && (!q || plain(`${s.name} ${s.repo} ${s.license ?? ""} ${l.name}`).includes(q)))
    .sort((a, b) => a.s.name.localeCompare(b.s.name));
  $("sources-summary").textContent = `${num(list.length)} of ${num(all.length)} sources. A failing source keeps its last good data on the map. Terms are what each repository states; some allow non-commercial use only.`;
  $("sources-list").replaceChildren(
    ...list.map(({ s, l }) => h("div", { class: "src" },
      h("div", {}, h("strong", {}, s.name), h("small", {}, `In ${l.name}`)),
      h("div", {}, repoLink(s.repo), h("small", {}, terms(s.license) ?? "Terms not stated")),
      h("span", { class: "n" }, num(s.count)),
      h("div", { class: `st-${s.status}` }, STATUS[s.status], h("small", {}, s.updatedAt ? `Read ${ago(Date.parse(s.updatedAt))}` : ""))),
    ),
  );
}
$("sources-find").addEventListener("input", drawSources);
$("sources-status").addEventListener("change", drawSources);

// ---------- map buttons ----------
$("zoom-in").addEventListener("click", () => map.zoomIn());
$("zoom-out").addEventListener("click", () => map.zoomOut());
function drawBases() {
  $("bases").replaceChildren(
    ...BASES.map((b) => h("button", { "aria-pressed": String(b.id === base), onclick: async () => {
      try {
        await setBase(map, b.id);
      } catch {
        toast("The street map could not be loaded");
        return;
      }
      base = b.id;
      drawBases();
      openBases(false);
      save();
    } }, h("img", { src: `./styles/${b.id}.jpg`, alt: "", width: 56, height: 56 }), b.name)),
  );
}
function openBases(open: boolean) {
  $("bases").hidden = !open;
  $("base").setAttribute("aria-expanded", String(open));
}
$("base").addEventListener("click", () => { openImpact(false); openBases($("bases").hidden === true); });
drawBases();
$("proj").addEventListener("click", () => {
  const flat = map.getProjection()?.type === "globe";
  map.setProjection({ type: flat ? "mercator" : "globe" });
  $("proj").textContent = flat ? "Globe" : "Flat";
  dashboard();
});
$("share").hidden = framed;
$("share").addEventListener("click", () => copy(location.origin + location.pathname + linkState(), "Link copied"));

// ---------- play ----------
const span = (h: number) => (h === 1 ? "hour" : h <= 24 ? `${h} hours` : `${h / 24} days`);
/** Set while Play goes through the brief instead of the view. */
let script: Story[] | undefined;
const stopAt = (s: Story): Stop => ({ ...s.refs[0], t: s.t, p: 3, at: s.at, more: s.keys.length - 1 });
function playBrief(list: Story[]) {
  script = list;
  openBases(false);
  go("map");
  player.start();
}
const player = createPlayer({
  map,
  round: () => {
    if (script) return { list: script.map(stopAt), hours: 0, of: script.length };
    const live = FEEDS.filter((f) => loaded.has(f.id)).flatMap((f) => {
      const d = loaded.get(f.id)!;
      return d.time.map((t, i) => ({ l: f.id, i, t, p: d.level[i], at: [d.lon[i], d.lat[i]] as [number, number] }));
    });
    // Only what the selected view shows: its layers, its region and its time frame.
    const round = pickRound([...(live as Playable[]), ...events].filter((x) => active.has(x.l) && inRegion(chosen, x.at, x.c)), hours);
    // Shown as in the brief: by the report that says most, not the last one.
    return { ...round, list: round.list.map((e) => { const s = storyOf(e.l, e.i); return s ? { ...stopAt(s), more: e.more } : e; }) };
  },
  async open(e) {
    // An event of last week is shown with the impact it had then.
    await show([{ l: e.l, i: e.i }], 0, false, impactThen);
    return !$("card").hidden;
  },
  close: closeCard,
  async view(e) {
    const d = await load(e.l).then(() => details(e.l, e.i)).catch(() => undefined);
    const route = d && routeOf(e.l, d, e.at);
    if (!route) return { at: e.at, zoom: NEAR };
    // Room for the names at both ends; on phones only the strip above the card is free, on wide screens the part between the panels.
    return phone.matches ? frameRoute(route, innerWidth - 110, innerHeight * 0.44 - 185, 8.5) : frameRoute(route, innerWidth - 900, innerHeight - 330, 8.5);
  },
  // On phones: to the middle of what the controls above and the card below leave free (style.css: the card takes 56%).
  lift: () => {
    if (!phone.matches) return 0;
    const m = $("map").getBoundingClientRect();
    return (m.top + m.bottom) / 2 - ($("player").getBoundingClientRect().bottom + $("tabs").getBoundingClientRect().top - innerHeight * 0.56) / 2;
  },
  still: () => still.matches,
  tell(s) {
    document.body.classList.toggle("playing", s.on);
    $("player").hidden = !s.on;
    if (!s.on) return;
    $("play-at").textContent = `${s.k + 1} of ${s.of}`;
    $("play-what").textContent = s.hours ? `past ${span(s.hours)}` : "today's brief";
    $("player").classList.toggle("paused", s.paused);
    $("play-pause").setAttribute("aria-label", s.paused ? "Resume" : "Pause");
    $("play-part").style.width = `${s.part * 100}%`;
  },
  more: (played, of) => toast(`Playing ${played} of ${of} stories`),
  done: (shown) => {
    if (script) return go("today");
    toast(shown === 1 ? "That was the only story" : `That was all ${shown} stories`);
  },
  none: () => toast(active.size ? `No high-impact events in this view in the past ${span(hours || 720)}` : "No layers are on. Choose a view first."),
});
$("play").addEventListener("click", () => { script = undefined; openBases(false); openImpact(false); go("map"); player.start(); });
$("play-pause").addEventListener("click", () => player.pause());
$("play-next").addEventListener("click", () => player.next());
$("play-stop").addEventListener("click", () => player.stop());
// Taking hold of the map means: let me look.
for (const what of ["dragstart", "wheel"] as const) map.on(what, () => player.pause(true));

// ---------- start ----------
type Cat = { generatedAt: string; v: string; layers: Layer[] };
const readRecent = () =>
  Promise.all([getJson<typeof recent>(`recent.${version}.json`), readStories(), getJson<typeof events>(`events.${version}.json`)]).then(([r, , e]) => { recent = r; events = e; }, () => {});
go("map");
const cat = await getJson<Cat>("layers.json", true).catch(() => null);
if (cat) {
  setCatalogue(cat.generatedAt, cat.v, cat.layers);
  startLive((id) => {
    if (active.has(id)) {
      drawTheme(map, byId.get(id)!.theme);
      dashboard();
    }
    marks();
  });
  // Feeds this reader has added, or that came with a link.
  const missing = asked.has("on") ? first.on!.filter((id) => !byId.has(id)) : [];
  if (added.size || missing.length) {
    await readFeeds().catch(() => {});
    for (const id of missing) if (feeds.some((f) => f.id === id)) addFeed(id, true, false);
  }
  drawLayers();
  setHours(WINDOWS.some(([n]) => n === first.h) ? first.h! : 0);
  setLeast(SHOWN.some(([n]) => n === first.p) ? first.p! : 3);
  const wanted = first.on ?? presetIds(PRESETS[0]);
  const plainOn = wanted.filter((id) => !byId.get(id)?.extra);
  chosen = PRESETS.find((p) => presetIds(p).length === plainOn.length && presetIds(p).every((id) => plainOn.includes(id)));
  addBase(map, base).then((p) => { places = p; }, () => toast("The base map could not be loaded"));
  await readRecent();
  today();
  drawLatest();
  const linked = asked.get("story");
  if (linked) {
    const s = storyByKey(linked);
    if (s) openStory(s);
    else toast("This story is older than 30 days, so the site no longer has it");
  } else if (asked.has("on")) go("map");
  await setOn(wanted, true);
} else toast("The data could not be loaded. Check the connection and reload.");

let settle = 0;
map.on("moveend", () => {
  clearTimeout(settle);
  settle = window.setTimeout(() => { dashboard(); save(); }, 120);
});

/** New data on the site replaces what is on screen, without a reload. */
async function refresh(): Promise<boolean> {
  if (document.hidden || swapping) return false;
  const next = await getJson<Cat>("layers.json", true).catch(() => null);
  if (!next || next.v === version || swapping) return false;
  swapping = true;
  try {
    if (feeds.length) await readFeeds().catch(() => {});
    setCatalogue(next.generatedAt, next.v, next.layers);
    for (const id of active) if (!byId.has(id)) active.delete(id);
    forget();
    await readRecent();
    today();
    player.renew();
    closeCard();
    drawLayers();
    await setOn([...active].filter((id) => byId.has(id)), true);
    toast("New data is in");
  } finally {
    swapping = false;
  }
  return true;
}
/** A new version of the site itself needs a reload, and only the reader knows when that suits. */
async function newVersion() {
  if (document.hidden || framed || !import.meta.env.PROD) return;
  const files = (html: string) => [...new Set(html.match(/assets\/[\w.-]+/g))].sort().join();
  const next = await fetch("./", { cache: "no-cache" }).then((r) => (r.ok ? r.text() : ""), () => "");
  const mine = [...document.querySelectorAll<HTMLElement>("script[src], link[rel=stylesheet]")].map((e) => e.getAttribute("src") ?? e.getAttribute("href")).join(" ");
  if (files(next) && files(next) !== files(mine)) $("update").hidden = false;
}
$("update").addEventListener("click", () => location.reload());
setInterval(newVersion, 10 * 60_000);
document.addEventListener("visibilitychange", newVersion);
setInterval(refresh, 10 * 60_000);
setInterval(() => { drawStale(); if (hours) setHours(hours); }, 60_000);
document.addEventListener("visibilitychange", refresh);

if (!framed && import.meta.env.PROD && "serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
