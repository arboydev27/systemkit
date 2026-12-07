"use client";

import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode, type Ref } from "react";
import { ArrowRight, ChevronLeft, ChevronRight, Pause, Play, RotateCcw, RotateCw } from "lucide-react";
import styles from "./LessonStage.module.css";

const pad = (n: number) => String(n).padStart(2, "0");
export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The step a #step-N link opens on (from 0), or null when the page's hash names none of this lesson's steps. */
export function linkedStep(total: number): number | null {
  const linked = /^#step-(\d+)$/.exec(window.location.hash);
  return linked && +linked[1] >= 1 && +linked[1] <= total ? +linked[1] - 1 : null;
}

/** A step as the shell shows it in the list: a scene's step, or a method stage's. */
export type ShellStep = {
  title: string;
  short: string;
  text: string;
  facts?: [string, string][];
  changes?: string[];
  /** One thing the learner can change; an option's own changes replace the step's while it is picked. */
  control?: { label: string; options: { label: string; changes?: string[] }[] };
};

/** What the transport, the keys, a swipe and the list ask of the stage. Back on the first step resets. */
export type ShellTransport = {
  toggle: () => void;
  next: () => void;
  back: () => void;
  pause: () => void;
  reset: () => void;
  jump: (step: number) => void;
};

/** Where the stage is: the current step (-1 before the first), and how it is playing. */
export type ShellState = {
  step: number;
  /** The stage can take input; until then the list shows every step open. */
  ready: boolean;
  /** The current step has played what it changes (data-settled: captures wait for it; it styles nothing). */
  settled: boolean;
  /** Playing and not paused. */
  playing: boolean;
  paused: boolean;
  ended: boolean;
  /** How long the current step holds before the next starts, in ms; 0 when it doesn't hold. */
  hold: number;
};

/**
 * The frame every lesson stage plays in: the card its board sits in, the floating transport (reset, back, play, next,
 * pips or the step count), the step list beside it, the keys, swipes, deep-link upkeep and announcements. A stage
 * brings only its board: the engine's drawing (LessonStage) or a decision flow or calculator (MethodStage).
 */
export function StageShell({ id, label, intro, steps, state, transport, choices = {}, onChoose, hostRef, hostClassName, overlay, children }: {
  /** The lesson's id, for the ids the controls refer to. */
  id: string;
  /** The stage's accessible name. */
  label: string;
  intro: string;
  steps: readonly ShellStep[];
  state: ShellState;
  transport: ShellTransport;
  /** The option picked on each step with a control. */
  choices?: Record<number, number>;
  onChoose?: (step: number, option: number) => void;
  /** The element the board draws in. */
  hostRef?: Ref<HTMLDivElement>;
  hostClassName?: string;
  /** What floats over the board inside the card, such as the numbers. */
  overlay?: ReactNode;
  children?: ReactNode;
}) {
  const { step, ready, settled, playing, paused, ended, hold } = state;
  const total = steps.length;
  const scriptRef = useRef<HTMLDivElement>(null);
  const heads = useRef<(HTMLButtonElement | null)[]>([]);
  const refocus = useRef(false);
  const swipe = useRef<{ x: number; y: number } | null>(null);
  const lastStep = useRef(-1);
  const [announcement, setAnnouncement] = useState("");
  const [direction, setDirection] = useState(1);

  useEffect(() => {
    if (!ready || step === lastStep.current) return;
    setDirection(step > lastStep.current ? 1 : -1);
    lastStep.current = step;
    const url = step >= 0 ? `#step-${step + 1}` : window.location.pathname + window.location.search;
    window.history.replaceState(window.history.state, "", url);
    // The step's words are already in the list beside the stage; announcing its title keeps up with autoplay.
    if (step >= 0) setAnnouncement(`Step ${step + 1} of ${total}: ${steps[step].title}`);
    // Keep the current step in view inside the list (never scrolling the page itself).
    const panel = scriptRef.current, head = step >= 0 ? heads.current[step] : null;
    if (panel && head) {
      const item = head.closest("li");
      window.setTimeout(() => {
        if (!item || panel.scrollHeight <= panel.clientHeight) return;
        const top = item.offsetTop - panel.offsetTop, bottom = top + item.offsetHeight;
        if (top < panel.scrollTop + 8 || bottom > panel.scrollTop + panel.clientHeight - 8) {
          panel.scrollTo({ top: Math.max(0, Math.min(top - 12, bottom - panel.clientHeight + 12)), behavior: reducedMotion() ? "auto" : "smooth" });
        }
      }, 480);
    }
    if (refocus.current && head) { refocus.current = false; head.focus({ preventScroll: true }); }
  }, [ready, step, total, steps]);

  /** A jump started from the list keeps keyboard focus in the list, on the step it landed on. */
  function jumpFromList(i: number) { refocus.current = true; transport.jump(i); }
  function onKeyDown(event: KeyboardEvent<HTMLElement>) {
    const target = event.target as HTMLElement;
    if (target.closest("input, textarea, select")) return;
    if ((event.key === " " || event.key === "Enter") && target.closest("button")) return;
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (!ready) return;
    if (event.key === " " || event.key === "k") { event.preventDefault(); transport.toggle(); }
    else if (event.key === "ArrowRight") { event.preventDefault(); transport.next(); }
    else if (event.key === "ArrowLeft") { event.preventDefault(); transport.back(); }
    else if (event.key === "Escape") { event.preventDefault(); transport.pause(); }
    else if (event.key === "Home") { event.preventDefault(); transport.reset(); }
    else if (/^[1-9]$/.test(event.key) && +event.key <= total) transport.jump(+event.key - 1);
  }
  // a sideways swipe steps (not one that starts on a slider)
  function onPointerDown(event: PointerEvent<HTMLDivElement>) {
    if (event.pointerType !== "mouse" && !(event.target as HTMLElement).closest("input")) swipe.current = { x: event.clientX, y: event.clientY };
  }
  function onPointerUp(event: PointerEvent<HTMLDivElement>) {
    const start = swipe.current;
    swipe.current = null;
    if (!start) return;
    const dx = event.clientX - start.x, dy = event.clientY - start.y;
    if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(dy) * 1.4) { if (dx < 0) transport.next(); else transport.back(); }
  }

  const playLabel = playing ? "Pause" : ended ? "Replay" : "Play";
  const PlayIcon = playing ? Pause : ended ? RotateCw : Play;
  const upcoming = step < total - 1 ? steps[step + 1] : null;

  return <div className={styles.root} data-ready={ready || undefined} data-started={step >= 0 || undefined} data-settled={(step >= 0 && settled) || undefined} onKeyDown={onKeyDown}>
    <div className={styles.stageCard}>
      <div
        ref={hostRef}
        className={hostClassName ? `${styles.stage} ${hostClassName}` : styles.stage}
        tabIndex={0}
        role="group"
        aria-roledescription="lesson stage"
        aria-label={label}
        aria-describedby={`${id}-stage-keys`}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => { swipe.current = null; }}
      >{children}</div>
      {overlay}
    </div>
    <div className={styles.transport} role="group" aria-label="Playback">
      <button type="button" className={styles.tool} onClick={transport.reset} aria-label="Reset"><RotateCcw size={17} aria-hidden="true" /></button>
      <button type="button" className={styles.tool} onClick={transport.back} aria-label="Previous step"><ChevronLeft size={19} aria-hidden="true" /></button>
      <button type="button" className={styles.play} onClick={transport.toggle} aria-label={playLabel}>
        <PlayIcon size={16} aria-hidden="true" fill={playing || ended ? "none" : "currentColor"} /><span>{playLabel}</span>
      </button>
      <button type="button" className={styles.tool} onClick={transport.next} aria-label={upcoming ? `Next: ${upcoming.title}` : "Next step"}><ChevronRight size={19} aria-hidden="true" /></button>
      <div className={styles.pips}>
        {steps.map((s, i) => <button
          type="button"
          key={s.title}
          tabIndex={-1}
          className={`${styles.pip} ${i < step ? styles.pipDone : ""} ${i === step ? styles.pipCurrent : ""}`}
          aria-label={`Step ${i + 1}: ${s.title}`}
          aria-current={i === step ? "step" : undefined}
          data-holding={i === step && hold > 0 ? "" : undefined}
          data-paused={paused || undefined}
          style={i === step && hold > 0 ? ({ "--hold": `${hold}ms` } as CSSProperties) : undefined}
          onClick={() => transport.jump(i)}
        />)}
      </div>
      <span className={styles.count} aria-hidden="true">{step < 0 ? `${total} steps` : `${step + 1} / ${total}`}</span>
    </div>

    <div ref={scriptRef} className={`${styles.script} ${step < 0 ? styles.overview : ""}`}>
      <p className={styles.intro}>{intro}</p>
      <ol className={styles.steps}>
        {steps.map((s, i) => {
          const state = i < step ? "done" : i === step ? "current" : "todo";
          const changes = s.control?.options[choices[i] ?? 0]?.changes ?? s.changes;
          return <li key={s.title} className={styles.step} data-state={state} style={{ "--from": `${direction * 28}px` } as CSSProperties}>
            <button type="button" ref={(node) => { heads.current[i] = node; }} className={styles.stepHead} onClick={() => jumpFromList(i)} aria-current={i === step ? "step" : undefined}>
              <span className={styles.stepNumber}>{pad(i + 1)}<span className={styles.stepTotal}> / {total}</span></span>
              <span className={styles.stepTitle}>{s.title}</span>
            </button>
            <div className={styles.stepBody} inert={ready && i !== step ? true : undefined}><div>
              <p>{s.text}</p>
              {s.facts?.length ? <dl className={styles.facts}>{s.facts.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl> : null}
              {changes?.length ? <>
                <p className={styles.changesTitle}>What changed</p>
                <ul className={styles.changes}>{changes.map((c) => <li key={c} data-sign={c[0]}>{c.slice(2)}</li>)}</ul>
              </> : null}
              {s.control ? <div className={styles.control}>
                <span className={styles.controlLabel} id={`${id}-control-${i}`}>{s.control.label}</span>
                <div className={styles.options} role="group" aria-labelledby={`${id}-control-${i}`}>
                  {s.control.options.map((o, j) => <button
                    type="button"
                    key={o.label}
                    className={styles.option}
                    aria-pressed={(choices[i] ?? 0) === j}
                    onClick={() => onChoose?.(i, j)}
                  >{o.label}</button>)}
                </div>
              </div> : null}
              {i < total - 1 ? <button type="button" className={styles.nextStep} onClick={() => jumpFromList(i + 1)}>
                Next: {steps[i + 1].short} <ArrowRight size={14} aria-hidden="true" />
              </button> : null}
            </div></div>
          </li>;
        })}
      </ol>
      <p className={styles.keys} id={`${id}-stage-keys`}>
        <kbd>Space</kbd> plays · <kbd>←</kbd> <kbd>→</kbd> step · <kbd>Home</kbd> resets
      </p>
    </div>
    <p className={styles.srOnly} aria-live="polite">{announcement}</p>
  </div>;
}
