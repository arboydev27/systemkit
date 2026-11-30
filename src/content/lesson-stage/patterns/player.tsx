"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// Reliability Patterns: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "pt-idempotency": dynamic(() => import("./pt-idempotency").then(played)),
  "pt-outbox": dynamic(() => import("./pt-outbox").then(played)),
  "pt-retries": dynamic(() => import("./pt-retries").then(played)),
  "pt-protect": dynamic(() => import("./pt-protect").then(played)),
  "pt-backpressure": dynamic(() => import("./pt-backpressure").then(played)),
  "pt-stampede": dynamic(() => import("./pt-stampede").then(played)),
};
