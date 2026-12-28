import { defineSource } from "../lib/define.ts";
import { DRONE_REPO, droneIncidents } from "./_drones.ts";

export default defineSource({
  id: "drone-incidents",
  name: "Drone incidents",
  repo: DRONE_REPO,
  category: "society",
  theme: "security",
  description:
    "Places with reported drone sightings, disruptions or attacks in the past 90 days, from a source-backed open dataset.",
  unit: "reports in 90 days",
  color: "#ff6ec7",
  license: "CC-BY-4.0",
  collect: (ctx) => droneIncidents(ctx, (date, since) => date >= since),
});
