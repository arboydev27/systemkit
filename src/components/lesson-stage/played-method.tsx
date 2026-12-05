"use client";

import type { ComponentType } from "react";
import { isMethodScene } from "@/lib/lesson-stage/method";
import { MethodStage } from "./MethodStage";

/** Like played(), for the method chapters (framework, estimation): a scene file's decision flow or calculator. */
export function playedMethod(module: Record<string, unknown>): ComponentType<{ title: string }> {
  const scene = Object.values(module).find(isMethodScene);
  if (!scene) throw new Error(`A method stage file exports no flow or calc scene. Its exports: ${Object.keys(module).join(", ") || "none"}.`);
  return function PlayedMethod({ title }: { title: string }) {
    return <MethodStage scene={scene} title={title} />;
  };
}
