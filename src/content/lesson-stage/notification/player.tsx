"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// Notification System: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "notification-scope": dynamic(() => import("./notification-scope").then(played)),
  "notification-ingest": dynamic(() => import("./notification-ingest").then(played)),
  "notification-personalize": dynamic(() => import("./notification-personalize").then(played)),
  "notification-channels": dynamic(() => import("./notification-channels").then(played)),
  "notification-reliability": dynamic(() => import("./notification-reliability").then(played)),
  "notification-pacing": dynamic(() => import("./notification-pacing").then(played)),
  "notification-operations": dynamic(() => import("./notification-operations").then(played)),
};
