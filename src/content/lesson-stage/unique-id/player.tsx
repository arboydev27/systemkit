"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// Unique ID Generator: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "id-contract": dynamic(() => import("./id-contract").then(played)),
  "id-options": dynamic(() => import("./id-options").then(played)),
  "id-layout": dynamic(() => import("./id-layout").then(played)),
  "id-generate": dynamic(() => import("./id-generate").then(played)),
  "id-clock": dynamic(() => import("./id-clock").then(played)),
  "id-workers": dynamic(() => import("./id-workers").then(played)),
  "id-operate": dynamic(() => import("./id-operate").then(played)),
};
