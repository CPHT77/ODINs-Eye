import { defineSource } from "../lib/define.ts";
import { EMODNET, emodnetLayer, perEdition, said, thisWeek } from "./_direct.ts";

export default defineSource({
  id: "offshore-wind-farms",
  name: "Offshore wind farms",
  repo: EMODNET,
  category: "infrastructure",
  theme: "energy",
  description: "Area of a wind farm at sea in Europe: running, being built, approved or planned.",
  style: "fill",
  color: "#f2cf4d",
  unit: "MW",
  cadence: "yearly",
  license: "CC BY 4.0, EMODnet Human Activities, data by CETMAR",
  collect: (ctx) =>
    perEdition("offshore-wind-farms", thisWeek(1), async () => {
      const fc = await ctx.json(emodnetLayer("windfarmspoly"));
      return fc.features
        .filter((f: any) => f.geometry && f.properties.status !== "Dismantled")
        .map((f: any) => {
          const p = f.properties;
          const status = p.status === "Production" ? "running" : said(p.status)?.toLowerCase();
          return {
            type: "Feature",
            geometry: f.geometry,
            properties: {
              title: said(p.name) ?? "Offshore wind farm",
              label: [status, p.power_mw && `${Math.round(p.power_mw)} MW`].filter(Boolean).join(", ") || undefined,
              value: p.power_mw || undefined,
              url: EMODNET,
              extra: {
                country: said(p.country) ?? null,
                turbines: p.n_turbines || null,
                year: said(p.year) ?? null,
                foundation: said(p.type_inst) ?? null,
                km_from_coast: p.dist_coast ? Math.round(p.dist_coast / 1000) : null,
              },
            },
          };
        });
    }),
});
