/** The page where a reader picks extra feeds. The site shows none of them until then. */
import type { Theme } from "../../collector/lib/themes.ts";
import { type FeedEntry, SUGGESTED } from "../../shared/feeds.ts";
import { h, link } from "./dom.ts";
import { added, feeds, feedsReadAt, readFeeds } from "./store.ts";
import { THEMES } from "./themes.ts";

interface Doors { pick(id: string, on: boolean): Promise<void>; show(f: FeedEntry): void }
let doors: Doors;
/** A subject, or one of the lists that cut across them. */
let shelf: Theme | "suggested" | "mine" | "all" = "suggested";
const el = (id: string) => document.getElementById(id)!;
const num = (n: number) => n.toLocaleString("en-GB");
const plain = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
/** Feeds next to the site's own subjects go by a plainer name: crime figures are not war. */
const nameOf = (t: Theme) => ({ security: "Safety and protests", flights: "Air traffic", ships: "Sea", hazards: "Disasters", internet: "Internet and tech", energy: "Energy" } as Partial<Record<Theme, string>>)[t] ?? THEMES[t].name;
const day = (iso: string) => new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

export function setupFeeds(d: Doors) {
  doors = d;
  el("feeds-find").addEventListener("input", draw);
}
export async function drawFeeds() {
  if (!feeds.length) {
    el("feeds-list").replaceChildren(h("p", { class: "empty" }, "Loading the list"));
    try {
      await readFeeds();
    } catch {
      el("feeds-list").replaceChildren(h("p", { class: "empty" }, "The list could not be loaded. Check the connection and open this page again."));
      return;
    }
  }
  draw();
}

function draw() {
  const q = plain((el("feeds-find") as HTMLInputElement).value.trim());
  const themes = (Object.keys(THEMES) as Theme[]).filter((t) => feeds.some((f) => f.theme === t));
  const mine = feeds.filter((f) => added.has(f.id)).length;
  const shelves: [typeof shelf, string][] = [["suggested", "Suggested"], ["mine", `Added (${mine})`], ["all", "All"], ...themes.map((t) => [t, nameOf(t)] as [Theme, string])];
  el("feeds-about").textContent = `Pick what you want on the map. Your choice is kept on this device and stays on in every view. These feeds never count as high-impact events or in the statistics. They are read every six hours${feedsReadAt ? `, last on ${day(feedsReadAt)}` : ""}.`;
  const at = el("feeds-themes").scrollLeft;
  el("feeds-themes").replaceChildren(...shelves.map(([id, name]) => h("button", { "aria-pressed": String(!q && shelf === id), onclick: () => {
    shelf = id;
    (el("feeds-find") as HTMLInputElement).value = "";
    draw();
  } }, name)));
  el("feeds-themes").scrollLeft = at;
  const match = (f: FeedEntry) =>
    q ? q.split(/\s+/).every((w) => plain(`${f.name} ${f.description} ${nameOf(f.theme)} ${f.sources.map((s) => `${s.name} ${s.repo}`).join(" ")}`).includes(w))
      : shelf === "all" || (shelf === "mine" ? added.has(f.id) : shelf === "suggested" ? SUGGESTED.includes(f.id) : f.theme === shelf);
  const list = feeds.filter(match).sort((a, b) => (!q && shelf === "suggested" ? SUGGESTED.indexOf(a.id) - SUGGESTED.indexOf(b.id) : a.name.localeCompare(b.name)));
  el("feeds-count").textContent = q ? `${num(list.length)} of ${num(feeds.length)} feeds match, in every subject` : `${num(list.length)} of ${num(feeds.length)} feeds`;
  el("feeds-list").replaceChildren(...(list.length ? list.map(row) : [h("p", { class: "empty" }, shelf === "mine" && !q ? "You have not added any feeds yet." : "Nothing found. Try another word.")]));
}

function row(f: FeedEntry) {
  const terms = [...new Set(f.sources.map((s) => (!s.license || s.license === "unspecified" ? "not stated" : s.license)))];
  const { repo } = f.sources[0];
  const button = h("button", { class: "plain", "aria-label": `${added.has(f.id) ? "Remove" : "Add"} ${f.name}`, "aria-pressed": String(added.has(f.id)), "data-feed": f.id, onclick: async () => {
    button.disabled = true;
    await doors.pick(f.id, !added.has(f.id));
    draw();
    (document.querySelector(`[data-feed="${f.id}"]`) as HTMLElement | null)?.focus();
  } }, added.has(f.id) ? "Added" : "Add");
  return h("div", { class: "feed" },
    h("div", {}, h("h3", {}, f.name), h("p", {}, f.description),
      h("p", {}, `${num(f.count)} items. From `, repo.startsWith("https:") ? link(repo, new URL(repo).hostname.replace("www.", "")) : link(`https://github.com/${repo}`, repo),
        f.sources.length > 1 && ` and ${f.sources.length - 1} more`, `. Terms: ${terms.slice(0, 2).join("; ")}${terms.length > 2 ? "; and others" : ""}.`),
      added.has(f.id) && h("button", { class: "row-link", onclick: () => doors.show(f) }, "Show on the map")),
    button);
}
