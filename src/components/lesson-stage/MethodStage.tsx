"use client";

import { useCallback, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import { defaultInputs, type MethodScene } from "@/lib/lesson-stage/method";
import { FlowBoard } from "./FlowBoard";
import { CalcBoard } from "./CalcBoard";
import styles from "./LessonStage.module.css";
import board from "./MethodBoard.module.css";

const pad = (n: number) => String(n).padStart(2, "0");
/** How long a step holds while playing: long enough to read its words. */
const holdFor = (text: string) => Math.max(5200, Math.min(12000, text.split(/\s+/).length * 240));

type Play = { step: number; playing: boolean; ended: boolean; paused: boolean };

/**
 * A method lesson (a decision flow or a calculator) in the lesson stage's frame: the same card, floating transport,
 * pips and step list, so the framework and estimation chapters read as the same product. Stepping is the learner's;
 * Play walks the steps at reading pace.
 */
export function MethodStage({ scene, title }: { scene: MethodScene; title: string }) {
  const total = scene.steps.length;
  const [play, setPlay] = useState<Play>({ step: -1, playing: false, ended: false, paused: false });
  const [ready, setReady] = useState(false);
  const [direction, setDirection] = useState(1);
  const [announcement, setAnnouncement] = useState("");
  const [choices, setChoices] = useState<Record<number, number>>({});
  const [inputs, setInputs] = useState<Record<string, number>>(() => (scene.kind === "calc" ? defaultInputs(scene) : {}));
  const scriptRef = useRef<HTMLDivElement>(null);
  const heads = useRef<(HTMLButtonElement | null)[]>([]);
  const refocus = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const lastStep = useRef(-1);
  // the hold timer: when it started and how much of it is left, so a pause resumes where it stopped
  const timer = useRef<{ id: number; step: number; started: number; left: number } | null>(null);
  const step = play.step;
  const hold = step >= 0 ? holdFor(scene.steps[step].text) : 0;

  const go = useCallback((i: number, keepPlaying = true) => {
    setPlay((p) => ({ step: Math.max(-1, Math.min(total - 1, i)), playing: keepPlaying && p.playing, ended: false, paused: false }));
  }, [total]);

  // a calculator step can set inputs as it opens, so its words and its chart agree
  useEffect(() => {
    if (scene.kind !== "calc" || step < 0) return;
    const set = scene.steps[step].set;
    if (set) setInputs((current) => ({ ...current, ...set }));
  }, [scene, step]);

  // deep links: #step-3 opens on step 3
  useEffect(() => {
    const linked = /^#step-(\d+)$/.exec(window.location.hash);
    if (linked && +linked[1] >= 1 && +linked[1] <= total) setPlay((p) => ({ ...p, step: +linked[1] - 1 }));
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

  useEffect(() => {
    if (!ready || step === lastStep.current) return;
    setDirection(step > lastStep.current ? 1 : -1);
    lastStep.current = step;
    const url = step >= 0 ? `#step-${step + 1}` : window.location.pathname + window.location.search;
    window.history.replaceState(window.history.state, "", url);
    if (step >= 0) setAnnouncement(`Step ${step + 1} of ${total}: ${scene.steps[step].title}`);
    const panel = scriptRef.current, head = step >= 0 ? heads.current[step] : null;
    if (panel && head) {
      const item = head.closest("li");
      window.setTimeout(() => {
        if (!item || panel.scrollHeight <= panel.clientHeight) return;
        const top = item.offsetTop - panel.offsetTop, bottom = top + item.offsetHeight;
        if (top < panel.scrollTop + 8 || bottom > panel.scrollTop + panel.clientHeight - 8) {
          const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
          panel.scrollTo({ top: Math.max(0, Math.min(top - 12, bottom - panel.clientHeight + 12)), behavior: instant ? "auto" : "smooth" });
        }
      }, 480);
    }
    if (refocus.current && head) { refocus.current = false; head.focus({ preventScroll: true }); }
  }, [ready, step, total, scene]);

  const toggle = () => setPlay((p) => {
    if (p.ended) return { step: 0, playing: true, ended: false, paused: false };
    if (p.playing && !p.paused) return { ...p, paused: true };
    if (p.playing && p.paused) return { ...p, paused: false };
    return { step: Math.max(0, p.step), playing: true, ended: false, paused: false };
  });
  const next = () => (step < total - 1 ? go(step + 1) : setPlay((p) => ({ ...p, playing: false, ended: true })));
  const back = () => go(step - 1);
  const reset = () => setPlay({ step: -1, playing: false, ended: false, paused: false });
  const pause = () => setPlay((p) => (p.playing ? { ...p, paused: true } : p));
  const jumpFromList = (i: number) => { refocus.current = true; go(i); };

  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select")) return;
    if ((event.key === " " || event.key === "Enter") && target.closest("button")) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === " " || event.key === "k") { event.preventDefault(); toggle(); }
    else if (event.key === "ArrowRight") { event.preventDefault(); next(); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); back(); }
    else if (event.key === "Escape") { event.preventDefault(); pause(); }
    else if (event.key === "Home") { event.preventDefault(); reset(); }
    else if (/^[1-9]$/.test(event.key) && +event.key <= total) go(+event.key - 1);
  }
  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" && !(event.target as HTMLElement).closest("input")) swipe.current = { x: event.clientX, y: event.clientY };
  }
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (dx < 0) next(); else back(); }
  }

  const playing = play.playing && !play.paused;
  const playLabel = playing ? "Pause" : play.ended ? "Replay" : "Play";
  const PlayIcon = playing ? Pause : play.ended ? RotateCw : Play;
  const upcoming = step < total - 1 ? scene.steps[step + 1] : null;

  return <div className={styles.root} data-ready={ready || undefined} data-started={step >= 0 || undefined} onKeyDown={onKeyDown}>
    <div className={styles.stageCard}>
      <div
        className={`${styles.stage} ${board.host}`}
        tabIndex={0}
        role="group"
        aria-roledescription="lesson stage"
        aria-label={`${title}: ${scene.kind === "flow" ? "the method, move by move" : "the estimate, step by step"}`}
        aria-describedby={`${scene.id}-stage-keys`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { swipe.current = null; }}
      >
        {scene.kind === "flow"
          ? <FlowBoard scene={scene} step={step} choices={choices} choose={(i, o) => setChoices((c) => ({ ...c, [i]: o }))} />
          : <CalcBoard scene={scene} step={step} inputs={inputs} setInput={(id, v) => setInputs((c) => ({ ...c, [id]: v }))} />}
      </div>
    </div>
    <div className={styles.transport} role="group" aria-label="Playback">
      <button type="button" className={styles.tool} onClick={reset} aria-label="Reset"><RotateCcw size={17} aria-hidden="true" /></button>
      <button type="button" className={styles.tool} onClick={back} aria-label="Previous step"><ChevronLeft size={19} aria-hidden="true" /></button>
      <button type="button" className={styles.play} onClick={toggle} aria-label={playLabel}>
        <PlayIcon size={16} aria-hidden="true" fill={playing || play.ended ? "none" : "currentColor"} /><span>{playLabel}</span>
      </button>
      <button type="button" className={styles.tool} onClick={next} aria-label={upcoming ? `Next: ${upcoming.title}` : "Next step"}><ChevronRight size={19} aria-hidden="true" /></button>
      <div className={styles.pips}>
        {scene.steps.map((s, i) => <button
          type="button"
          key={s.title}
          tabIndex={-1}
          className={`${styles.pip} ${i < step ? styles.pipDone : ""} ${i === step ? styles.pipCurrent : ""}`}
          aria-label={`Step ${i + 1}: ${s.title}`}
          aria-current={i === step ? "step" : undefined}
          data-holding={i === step && play.playing ? "" : undefined}
          data-paused={play.paused || undefined}
          style={i === step && play.playing ? ({ "--hold": `${hold}ms` } as CSSProperties) : undefined}
          onClick={() => go(i)}
        />)}
      </div>
      <span className={styles.count} aria-hidden="true">{step < 0 ? `${total} steps` : `${step + 1} / ${total}`}</span>
    </div>

    <div ref={scriptRef} className={`${styles.script} ${step < 0 ? styles.overview : ""}`}>
      <p className={styles.intro}>{scene.intro}</p>
      <ol className={styles.steps}>
        {scene.steps.map((s, i) => {
          const state = i < step ? "done" : i === step ? "current" : "todo";
          return <li key={s.title} className={styles.step} data-state={state} style={{ "--from": `${direction * 28}px` } as CSSProperties}>
            <button type="button" ref={(node) => { heads.current[i] = node; }} className={styles.stepHead} onClick={() => jumpFromList(i)} aria-current={i === step ? "step" : undefined}>
              <span className={styles.stepNumber}>{pad(i + 1)}<span className={styles.stepTotal}> / {total}</span></span>
              <span className={styles.stepTitle}>{s.title}</span>
            </button>
            <div className={styles.stepBody} inert={ready && i !== step ? true : undefined}><div>
              <p>{s.text}</p>
              {s.facts?.length ? <dl className={styles.facts}>{s.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null}
              {s.changes?.length ? <>
                <p className={styles.changesTitle}>What changed</p>
                <ul className={styles.changes}>{s.changes.map((c) => <li key={c} data-sign={c[0]}>{c.slice(2)}</li>)}</ul>
              </> : null}
              {i < total - 1 ? <button type="button" className={styles.nextStep} onClick={() => jumpFromList(i + 1)}>
                Next: {scene.steps[i + 1].short} <ArrowRight size={14} aria-hidden="true" />
              </button> : null}
            </div></div>
          </li>;
        })}
      </ol>
      <p className={styles.keys} id={`${scene.id}-stage-keys`}>
        <kbd>Space</kbd> plays · <kbd>←</kbd> <kbd>→</kbd> step · <kbd>Home</kbd> resets
      </p>
    </div>
    <p className={styles.srOnly} aria-live="polite">{announcement}</p>
  </div>;
}
