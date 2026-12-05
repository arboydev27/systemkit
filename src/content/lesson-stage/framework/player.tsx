"use client";
import dynamic from "next/dynamic";
import type { Players } from "@/components/lesson-stage/played";
import { playedMethod } from "@/components/lesson-stage/played-method";

// System Design Framework: each staged lesson loads only its own scene, played as a decision flow. Keep one line per id in index.ts.
export const players: Players = {
  "framework-requirements": dynamic(() => import("./framework-requirements").then(playedMethod)),
};
