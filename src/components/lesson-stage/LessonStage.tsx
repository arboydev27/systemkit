"use client";

import { useEffect, useRef, useState } from "react";
import { createStage, type StageHandle, type StageStatus } from "@/lib/lesson-stage/engine";
import type { FigureFactory } from "@/lib/lesson-stage/figure";
import { loadFigures, needsFigures } from "@/lib/lesson-stage/figures";
import { loadScenePacks, packsFor } from "@/lib/lesson-stage/packs/index.ts";
import { formatMetric, metricNumber, metricsAt, shownMetricStep, type Choices } from "@/lib/lesson-stage/model";
import type { MetricValue, StageScene } from "@/lib/lesson-stage/types";
import { StageShell, linkedStep, reducedMotion, type ShellTransport } from "./StageShell";
import styles from "./LessonStage.module.css";

/** A number over the stage that counts to its new value when a step changes it. */
function MetricChip({ label, value }: { label: string; value: MetricValue | undefined }) {
  const [shown, setShown] = useState(() => formatMetric(value));
  const [flash, setFlash] = useState(false);
  const previous = useRef<MetricValue | undefined>(value);
  // keyed on what the value says, not its identity: a derived value is a new object each render, and re-running on
  // one that says the same would cancel a count still running and leave the chip stuck on a number in between
  const key = JSON.stringify(value ?? null);
  useEffect(() => {
    const from = previous.current;
    previous.current = value;
    if (JSON.stringify(from) === JSON.stringify(value)) return;
    const a = metricNumber(from), b = metricNumber(value);
    let frame = 0;
    // a count runs only between numbers written the same way
    const unit = (v: MetricValue | undefined) => (v !== undefined && typeof v === "object" && "n" in v ? `${v.prefix ?? ""}|${v.unit ?? ""}|${v.decimals ?? 0}` : "");
    if (a === null || b === null || unit(from) !== unit(value) || reducedMotion()) setShown(formatMetric(value));
    else {
      const start = performance.now();
      const tick = (now: number) => {
        const p = Math.max(0, Math.min(1, (now - start) / 900));
        setShown(formatMetric(value, a + (b - a) * (1 - Math.pow(1 - p, 3))));
        if (p < 1) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    }
    if (from !== undefined && value !== undefined) setFlash(true);
    const timer = window.setTimeout(() => setFlash(false), 900);
    return () => { cancelAnimationFrame(frame); window.clearTimeout(timer); };
  }, [key]);
  const tone = value !== undefined && typeof value === "object" ? value.tone : undefined;
  return <div className={`${styles.chip} ${flash ? styles.flash : ""}`} data-tone={tone || undefined}>
    <span className={styles.chipLabel}>{label}</span>
    <span className={styles.chipValue}>{shown}</span>
  </div>;
}

export function LessonStage({ scene, title }: { scene: StageScene; title: string }) {
  const hostRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<StageHandle | null>(null);
  const [status, setStatus] = useState<StageStatus>({ step: -1, total: scene.steps.length, playing: false, paused: false, ended: false, settled: true, hold: 0 });
  const [choices, setChoices] = useState<Choices>({});
  const [ready, setReady] = useState(false);
  const step = status.step;

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    let stage: StageHandle | null = null, live = true;
    const start = (figures: FigureFactory[]) => {
      if (!live) return;
      stage = createStage(host, scene, { onStatus: setStatus, label: `${title}: the system, step by step`, figures });
      stageRef.current = stage;
      setReady(true);
      const linked = linkedStep(scene.steps.length);
      if (linked !== null) stage.show(linked);
    };
    // a ring, a log or a timeline loads its own code first, and parts from a pack their drawings, so nothing starts as
    // a placeholder; a scene of core parts in tiers starts at once
    const packs = packsFor(scene.nodes.map((n) => n.role)).length > 0;
    if (needsFigures(scene) || packs) {
      // a pack that fails to load leaves its parts as plain crates (the engine says so); the stage still plays
      void Promise.all([needsFigures(scene) ? loadFigures(scene) : [], loadScenePacks(scene).catch(() => undefined)]).then(([figures]) => start(figures));
    } else start([]);
    return () => { live = false; stage?.destroy(); stageRef.current = null; };
  }, [scene, title]);

  const stage = () => stageRef.current;
  function choose(stepIndex: number, option: number) {
    setChoices((current) => ({ ...current, [stepIndex]: option }));
    stage()?.choose(stepIndex, option);
  }

  // The numbers change once the step has played what changes them (a step that rewinds the timeline shows its own at once).
  const shownStep = shownMetricStep(scene, step, status.settled);
  const metrics = shownStep >= 0 ? metricsAt(scene, shownStep, choices) : {};

  // the engine's own moves: its Back keeps what stays on stage in place rather than replaying the step from its start
  const transport: ShellTransport = {
    toggle: () => stage()?.toggle(),
    next: () => stage()?.next(),
    back: () => stage()?.back(),
    pause: () => stage()?.pause(),
    reset: () => stage()?.reset(),
    jump: (i) => stage()?.jump(i),
  };

  return <StageShell
    id={scene.id}
    label={`${title}: the system, step by step`}
    intro={scene.intro}
    steps={scene.steps}
    state={{ step, ready, settled: status.settled, playing: status.playing, paused: status.paused, ended: status.ended, hold: status.hold }}
    transport={transport}
    choices={choices}
    onChoose={choose}
    hostRef={hostRef}
    overlay={scene.metrics?.length ? <div className={styles.chips} aria-label="Numbers for this step" role="group">
      {scene.metrics.map((metric) => <MetricChip key={metric.id} label={metric.label} value={metrics[metric.id]} />)}
    </div> : null}
  />;
}
