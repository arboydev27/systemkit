"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// Rate Limiter: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "rate-scope": dynamic(() => import("./rate-scope").then(played)),
  "rate-placement": dynamic(() => import("./rate-placement").then(played)),
  "rate-token": dynamic(() => import("./rate-token").then(played)),
  "rate-windows": dynamic(() => import("./rate-windows").then(played)),
  "rate-atomic": dynamic(() => import("./rate-atomic").then(played)),
  "rate-distributed": dynamic(() => import("./rate-distributed").then(played)),
  "rate-operate": dynamic(() => import("./rate-operate").then(played)),
};
