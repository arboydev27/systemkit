"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// Design at Ordinary Scale: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "os-traffic": dynamic(() => import("./os-traffic").then(played)),
  "os-database": dynamic(() => import("./os-database").then(played)),
  "os-monolith": dynamic(() => import("./os-monolith").then(played)),
  "os-cache-queue": dynamic(() => import("./os-cache-queue").then(played)),
  "os-availability": dynamic(() => import("./os-availability").then(played)),
  "os-reversible": dynamic(() => import("./os-reversible").then(played)),
};
