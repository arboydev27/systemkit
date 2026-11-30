"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// Key-Value Store: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "kv-contract": dynamic(() => import("./kv-contract").then(played)),
  "kv-partition": dynamic(() => import("./kv-partition").then(played)),
  "kv-replication": dynamic(() => import("./kv-replication").then(played)),
  "kv-quorum": dynamic(() => import("./kv-quorum").then(played)),
  "kv-conflicts": dynamic(() => import("./kv-conflicts").then(played)),
  "kv-failure": dynamic(() => import("./kv-failure").then(played)),
  "kv-repair": dynamic(() => import("./kv-repair").then(played)),
  "kv-paths": dynamic(() => import("./kv-paths").then(played)),
  "kv-operations": dynamic(() => import("./kv-operations").then(played)),
};
