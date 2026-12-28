import { defineSource } from "../lib/define.ts";
import { DRONE_REPO, droneIncidents } from "./_drones.ts";

export default defineSource({
  id: "drone-incidents-earlier",
  name: "Drone incidents, earlier (since 2015)",
  repo: DRONE_REPO,
  category: "society",
  theme: "security",
  description:
    "Places with drone sightings, disruptions or attacks more than 90 days ago, from a source-backed open dataset. It lists selected incidents, not all of them.",
  unit: "reports",
  color: "#ff6ec7",
  license: "CC-BY-4.0",
  collect: (ctx) => droneIncidents(ctx, (date, since) => date < since),
});
