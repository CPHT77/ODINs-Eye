import { defineSource, type GeoFeature } from "../lib/define.ts";
import { EMODNET, emodnetLayer, perEdition, said, thisWeek } from "./_direct.ts";

const STATUS: Record<string, string> = {
  inUse: "in use", OutOfUse: "out of use", UnderConstruction: "being built", Planned: "planned", Approved: "approved",
};

export default defineSource({
  id: "subsea-cables",
  name: "Subsea power and data cables",
  repo: EMODNET,
  category: "infrastructure",
  theme: "energy",
  description:
    "Route of a power or data cable on the seabed, as published by Germany and, for power, Norway. Other countries around the Baltic do not publish theirs here.",
  style: "line",
  color: "#f2cf4d",
  cadence: "yearly",
  license: "CC BY 4.0, EMODnet Human Activities, data by Cogea from BSH and NVE",
  collect: (ctx) =>
    perEdition("subsea-cables", thisWeek(1), async () => {
      const [power, data, norway] = await Promise.all(["pcablesbshcontis", "bshcontiscables", "pcablesnve"].map((l) => ctx.json(emodnetLayer(l))));
      const line = (f: any, title: string, label: string, extra: Record<string, any>): GeoFeature => ({
        type: "Feature", geometry: f.geometry, properties: { title, label, url: EMODNET, extra },
      });
      const german = (fc: any, kind: string) =>
        fc.features.filter((f: any) => f.geometry).map((f: any) => {
          const p = f.properties;
          return line(f, said(p.name_) ?? kind, [kind, STATUS[p.status]].filter(Boolean).join(", "), { published_by: "Germany (BSH)" });
        });
      return [
        ...german(power, "Power cable"),
        ...german(data, "Data cable"),
        // The local grid between islands is left out: 736 short cables of up to 24 kV.
        ...norway.features.filter((f: any) => f.geometry && f.properties.nettnivaa !== "Distribusjonsnett").map((f: any) => {
          const p = f.properties;
          return line(f, said(p.navn) ?? "Power cable", p.spenning_k ? `Power cable, ${p.spenning_k} kV` : "Power cable", {
            owner: said(p.eier) ?? null, in_use_since: p.driftsatta || null, published_by: "Norway (NVE)",
          });
        }),
      ];
    }),
});
