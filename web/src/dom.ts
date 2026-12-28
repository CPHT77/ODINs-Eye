/** Builds an element. Text always goes in as text: titles and links come from hundreds of strangers' files. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Record<string, any> = {}, ...kids: (Node | string | number | null | undefined | false)[]) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === undefined || v === false) continue;
    if (k === "color") e.style.setProperty("--c", v);
    else if (k.startsWith("on")) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? "" : String(v));
  }
  e.append(...kids.filter((k): k is Node | string => !!k));
  return e;
}
export const link = (u: string, text: string) => h("a", { href: u, target: "_blank", rel: "noopener noreferrer" }, text);
