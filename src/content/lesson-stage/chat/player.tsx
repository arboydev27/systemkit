"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// Chat System: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "chat-scope": dynamic(() => import("./chat-scope").then(played)),
  "chat-transport": dynamic(() => import("./chat-transport").then(played)),
  "chat-connections": dynamic(() => import("./chat-connections").then(played)),
  "chat-delivery": dynamic(() => import("./chat-delivery").then(played)),
  "chat-ordering": dynamic(() => import("./chat-ordering").then(played)),
  "chat-presence": dynamic(() => import("./chat-presence").then(played)),
  "chat-groups": dynamic(() => import("./chat-groups").then(played)),
  "chat-recovery": dynamic(() => import("./chat-recovery").then(played)),
};
