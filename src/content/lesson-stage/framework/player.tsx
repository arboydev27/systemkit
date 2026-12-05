"use client";
import dynamic from "next/dynamic";
import type { Players } from "@/components/lesson-stage/played";
import { playedMethod } from "@/components/lesson-stage/played-method";

// System Design Framework: each staged lesson loads only its own scene, played as a decision flow. Keep one line per id in index.ts.
export const players: Players = {
  "framework-scope": dynamic(() => import("./framework-scope").then(playedMethod)),
  "framework-requirements": dynamic(() => import("./framework-requirements").then(playedMethod)),
  "framework-estimates": dynamic(() => import("./framework-estimates").then(playedMethod)),
  "framework-blueprint": dynamic(() => import("./framework-blueprint").then(playedMethod)),
  "framework-flows": dynamic(() => import("./framework-flows").then(playedMethod)),
  "framework-iterate": dynamic(() => import("./framework-iterate").then(playedMethod)),
  "framework-deep-dive": dynamic(() => import("./framework-deep-dive").then(playedMethod)),
  "framework-review": dynamic(() => import("./framework-review").then(playedMethod)),
};
