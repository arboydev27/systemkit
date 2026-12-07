"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { defaultInputs, type MethodScene } from "@/lib/lesson-stage/method";
import { FlowBoard } from "./FlowBoard";
import { CalcBoard } from "./CalcBoard";
import { StageShell, linkedStep, reducedMotion, type ShellTransport } from "./StageShell";
import board from "./MethodBoard.module.css";

/** How long a step holds while playing: long enough to read its words. */
const holdFor = (text: string) => Math.max(5200, Math.min(12000, text.split(/\s+/).length * 240));
/** How long a step's motion runs on the board: a new card's rise and settle (MethodBoard.module.css) is the longest.
 * Under reduced motion nothing moves, but the sheet and the working scroll to the step's cards and rows (FlowBoard,
 * CalcBoard) within half a second. */
const settleFor = () => (reducedMotion() ? 500 : 1800);

type Play = { step: number; playing: boolean; ended: boolean; paused: boolean };

/**
 * A method lesson (a decision flow or a calculator) in the lesson stage's frame: the same card, floating transport,
 * pips and step list (StageShell), so the framework and estimation chapters read as the same product. Stepping is the
 * learner's; Play walks the steps at reading pace.
 */
export function MethodStage({ scene, title }: { scene: MethodScene; title: string }) {
  const total = scene.steps.length;
  const [play, setPlay] = useState<Play>({ step: -1, playing: false, ended: false, paused: false });
  const [ready, setReady] = useState(false);
  const [choices, setChoices] = useState<Record<number, number>>({});
  const [inputs, setInputs] = useState<Record<string, number>>(() => (scene.kind === "calc" ? defaultInputs(scene) : {}));
  // the hold timer: when it started and how much of it is left, so a pause resumes where it stopped
  const timer = useRef<{ id: number; step: number; started: number; left: number } | null>(null);
  const step = play.step;
  const hold = step >= 0 ? holdFor(scene.steps[step].text) : 0;

  // a move keeps a run going only if it is playing, not paused (as the scene stages' engine does)
  const go = useCallback((i: number) => {
    setPlay((p) => ({ step: Math.max(-1, Math.min(total - 1, i)), playing: p.playing && !p.paused, ended: false, paused: false }));
  }, [total]);

  // a calculator step can set inputs as it opens, so its words and its chart agree
  useEffect(() => {
    if (scene.kind !== "calc" || step < 0) return;
    const set = scene.steps[step].set;
    if (set) setInputs((current) => ({ ...current, ...set }));
  }, [scene, step]);

  // deep links: #step-3 opens on step 3
  useEffect(() => {
    const linked = linkedStep(total);
    if (linked !== null) setPlay((p) => ({ ...p, step: linked }));
    setReady(true);
  }, [total]);

  // the hold: while playing, each step waits its reading time, then the next starts; the last one ends the run
  useEffect(() => {
    if (!play.playing || play.paused || step < 0) return;
    const left = timer.current?.step === step && timer.current.left > 0 ? timer.current.left : hold;
    const id = window.setTimeout(() => {
      timer.current = null;
      setPlay((p) => (p.step >= total - 1 ? { ...p, playing: false, ended: true } : { ...p, step: p.step + 1 }));
    }, left);
    timer.current = { id, step, started: performance.now(), left };
    return () => {
      window.clearTimeout(id);
      if (timer.current?.id === id) timer.current = { ...timer.current, left: Math.max(0, timer.current.left - (performance.now() - timer.current.started)) };
    };
  }, [play.playing, play.paused, step, hold, total]);

  // settled: the board has played what this step, a picked option or a moved slider changed
  const motion = JSON.stringify([step, choices, inputs]);
  const [settledFor, setSettledFor] = useState<string | null>(null);
  useEffect(() => {
    setSettledFor(null);
    if (step < 0) return;
    const id = window.setTimeout(() => setSettledFor(motion), settleFor());
    return () => window.clearTimeout(id);
  }, [motion, step]);

  const reset = () => setPlay({ step: -1, playing: false, ended: false, paused: false });
  const transport: ShellTransport = {
    toggle: () => setPlay((p) => {
      if (p.ended) return { step: 0, playing: true, ended: false, paused: false };
      if (p.playing && !p.paused) return { ...p, paused: true };
      if (p.playing && p.paused) return { ...p, paused: false };
      return { step: Math.max(0, p.step), playing: true, ended: false, paused: false };
    }),
    // past the last step the run ends (Replay starts again), where the engine's Next stops at its last step
    next: () => (step < total - 1 ? go(step + 1) : setPlay((p) => ({ ...p, playing: false, ended: true }))),
    back: () => (step > 0 ? go(step - 1) : reset()),
    pause: () => setPlay((p) => (p.playing ? { ...p, paused: true } : p)),
    reset,
    jump: go,
  };

  return <StageShell
    id={scene.id}
    label={`${title}: ${scene.kind === "flow" ? "the method, move by move" : "the estimate, step by step"}`}
    intro={scene.intro}
    steps={scene.steps}
    state={{ step, ready, settled: settledFor === motion, playing: play.playing && !play.paused, paused: play.paused, ended: play.ended, hold: play.playing ? hold : 0 }}
    transport={transport}
    hostClassName={board.host}
  >
    {scene.kind === "flow"
      ? <FlowBoard scene={scene} step={step} choices={choices} choose={(i, o) => setChoices((c) => ({ ...c, [i]: o }))} />
      : <CalcBoard scene={scene} step={step} inputs={inputs} setInput={(id, v) => setInputs((c) => ({ ...c, [id]: v }))} />}
  </StageShell>;
}
