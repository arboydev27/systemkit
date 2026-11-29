"use client";
import dynamic from "next/dynamic";
import { played, type Players } from "@/components/lesson-stage/played";

// URL Shortener: each staged lesson loads only its own scene. Keep one line per id in index.ts.
export const players: Players = {
  "url-scope": dynamic(() => import("./url-scope").then(played)),
  "url-contract": dynamic(() => import("./url-contract").then(played)),
  "url-redirect": dynamic(() => import("./url-redirect").then(played)),
  "url-keys": dynamic(() => import("./url-keys").then(played)),
  "url-scale": dynamic(() => import("./url-scale").then(played)),
  "url-operations": dynamic(() => import("./url-operations").then(played)),
};
