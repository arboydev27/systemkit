"use client";
import dynamic from "next/dynamic";
import type { Players } from "@/components/lesson-stage/played";
import { playedMethod } from "@/components/lesson-stage/played-method";

// Estimating a System: each staged lesson loads only its own scene, played as a calculator. Keep one line per id in index.ts.
export const players: Players = {
  "estimate-workload": dynamic(() => import("./estimate-workload").then(playedMethod)),
  "estimate-traffic": dynamic(() => import("./estimate-traffic").then(playedMethod)),
  "estimate-data": dynamic(() => import("./estimate-data").then(playedMethod)),
  "estimate-limits": dynamic(() => import("./estimate-limits").then(playedMethod)),
  "estimate-decisions": dynamic(() => import("./estimate-decisions").then(playedMethod)),
};
