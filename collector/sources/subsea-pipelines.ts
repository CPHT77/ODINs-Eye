import { defineSource } from "../lib/define.ts";
import { EMODNET, emodnetLayer, perEdition, said, thisWeek } from "./_direct.ts";

export default defineSource({
  id: "subsea-pipelines",
  name: "Subsea pipelines",
  repo: EMODNET,
  category: "infrastructure",
  theme: "energy",
  description: "Route of a pipeline on the seabed of European waters, with what it carries and whether it is in use. Dutch waters are left out by the publisher.",
  style: "line",
  color: "#f2cf4d",
  cadence: "yearly",
  license: "CC BY 4.0, EMODnet Human Activities, data by Cogea",
  collect: (ctx) =>
    perEdition("subsea-pipelines", thisWeek(1), async () => {
      const fc = await ctx.json(emodnetLayer("pipelines"));
      return fc.features
        .filter((f: any) => f.geometry && f.properties.status !== "Abandoned")
        .map((f: any) => {
          const p = f.properties;
          const [from, to] = [said(p.from_loc), said(p.to_loc)];
          return {
            type: "Feature",
            geometry: f.geometry,
            properties: {
              title: said(p.name) ?? (from && to ? `${from} to ${to}` : "Pipeline"),
              label: [said(p.medium), said(p.status)?.toLowerCase()].filter(Boolean).join(", ") || undefined,
              url: EMODNET,
              extra: {
                operator: said(p.operator) ?? null,
                from: from ?? null,
                to: to ?? null,
                country: said(p.country) ?? null,
                built: said(p.year) ?? null,
                length_km: p.length_m ? Math.round(p.length_m / 100) / 10 : null,
              },
            },
          };
        });
    }),
});
