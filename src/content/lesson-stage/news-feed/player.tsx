"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// News Feed: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "feed-scope": dynamic(() => import("./feed-scope").then(played)),
  "feed-publish": dynamic(() => import("./feed-publish").then(played)),
  "feed-media": dynamic(() => import("./feed-media").then(played)),
  "feed-fanout": dynamic(() => import("./feed-fanout").then(played)),
  "feed-read": dynamic(() => import("./feed-read").then(played)),
  "feed-ranking": dynamic(() => import("./feed-ranking").then(played)),
  "feed-privacy": dynamic(() => import("./feed-privacy").then(played)),
  "feed-operations": dynamic(() => import("./feed-operations").then(played)),
};
