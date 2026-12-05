"use client";

import { useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { flowCardsAt, type FlowScene } from "@/lib/lesson-stage/method";
import styles from "./MethodBoard.module.css";

const pad = (n: number) => String(n).padStart(2, "0");

/**
 * The decision flow: the framework's moves along the top, the sheet this lesson fills in on one side and the current
 * move on the other: its question, the options, and what the chosen one settles and costs.
 */
export function FlowBoard({ scene, step, choices, choose }: {
  scene: FlowScene; step: number; choices: Record<number, number>; choose: (step: number, option: number) => void;
}) {
  // before the first step the sheet shows where the lesson ends up, quietly
  const overview = step < 0;
  const cards = flowCardsAt(scene, overview ? scene.steps.length - 1 : step, choices);
  const move = scene.steps[Math.max(0, step)];
  const chosen = Math.min(choices[Math.max(0, step)] ?? 0, move.options.length - 1);
  const { moves, current } = scene.rail;
  // when the sheet outgrows a short screen it scrolls: bring the step's new cards into view, inside the sheet only
  const sheet = useRef<HTMLElement>(null);
  useEffect(() => {
    const box = sheet.current;
    if (!box || box.scrollHeight <= box.clientHeight) return;
    const id = window.setTimeout(() => {
      const fresh = [...box.querySelectorAll<HTMLElement>("[data-new]")];
      if (!fresh.length) return;
      const r = box.getBoundingClientRect();
      const top = Math.min(...fresh.map((f) => f.getBoundingClientRect().top)) - r.top + box.scrollTop;
      const bottom = Math.max(...fresh.map((f) => f.getBoundingClientRect().bottom)) - r.top + box.scrollTop;
      if (top < box.scrollTop || bottom > box.scrollTop + box.clientHeight) {
        const instant = matchMedia("(prefers-reduced-motion: reduce)").matches;
        box.scrollTo({ top: Math.max(0, Math.min(top - 30, bottom - box.clientHeight + 8)), behavior: instant ? "auto" : "smooth" });
      }
    }, 120);
    return () => window.clearTimeout(id);
  }, [step, choices]);

  return <div className={styles.board} data-kind="flow" data-overview={overview || undefined}>
    <div className={styles.railWrap}>
      <p className={styles.railNow} aria-hidden="true">{pad(current + 1)} · {moves[current]}</p>
      <ol className={styles.rail} aria-label="The framework's moves">
        <svg className={styles.railLine} aria-hidden="true" preserveAspectRatio="none" viewBox="0 0 100 2"><line x1="0" y1="1" x2="100" y2="1" /></svg>
        {moves.map((m, i) => <li key={m} data-state={i < current ? "done" : i === current ? "current" : "todo"} aria-current={i === current ? "step" : undefined}>
          <span className={styles.railDot} />
          <span className={styles.railLabel}>{i === current ? `${pad(i + 1)} ${m}` : m}</span>
        </li>)}
      </ol>
    </div>

    <div className={styles.flowBody}>
      <section className={styles.move} aria-label="This move" data-hidden={overview || undefined}>
        <p className={styles.eyebrow}>Move {pad(Math.max(0, step) + 1)} · {move.short}</p>
        <h3 className={styles.ask} key={`ask-${step}`}>{move.ask}</h3>
        <div className={styles.options} role={move.options.length > 1 ? "radiogroup" : undefined} aria-label={move.options.length > 1 ? move.ask : undefined}>
          {move.options.map((o, j) => {
            const on = j === chosen;
            const body = <>
              <span className={styles.optionHead}>
                <span className={styles.optionMark} aria-hidden="true">{on ? <Check size={12} strokeWidth={3} /> : null}</span>
                <span className={styles.optionLabel}>{o.label}</span>
              </span>
              <span className={styles.optionMore}><span>
                <span className={styles.note}><span className={styles.noteKey}>Settles</span>{o.settles}</span>
                <span className={styles.note} data-tone={o.trouble ? "hot" : undefined}><span className={styles.noteKey}>Costs</span>{o.costs}</span>
              </span></span>
            </>;
            return move.options.length > 1
              ? <button type="button" role="radio" aria-checked={on} key={`${step}-${o.label}`} className={styles.option} data-on={on || undefined} onClick={() => choose(Math.max(0, step), j)}>{body}</button>
              : <div key={`${step}-${o.label}`} className={styles.option} data-on="" data-single="">{body}</div>;
          })}
        </div>
      </section>

      <section ref={sheet} className={styles.sheet} aria-label="The sheet this lesson fills in">
        {scene.lanes.map((lane) => {
          const mine = cards.filter((c) => c.lane === lane.id);
          return <div key={lane.id} className={styles.lane} data-lane={lane.id}>
            <p className={styles.laneLabel}>
              <span>{lane.label}{lane.hint ? <span className={styles.laneHint}>{lane.hint}</span> : null}</span>
              <span className={styles.laneCount}>{mine.length || ""}</span>
            </p>
            <ul className={styles.cards} data-ordered={lane.ordered || undefined}>
              {mine.length ? mine.map((c, k) => <li
                key={`${c.from}-${c.text}`}
                className={styles.card}
                data-new={!overview && c.from === step ? "" : undefined}
                data-open={c.open || undefined}
                data-struck={c.struck || undefined}
              >{lane.ordered ? <span className={styles.cardNumber} aria-hidden="true">{k + 1}</span> : null}{c.struck ? <s>{c.text}</s> : c.text}{c.open ? <span className={styles.srOnly}> (to confirm)</span> : null}{c.struck ? <span className={styles.srOnly}> (replaced)</span> : null}</li>)
                : <li className={styles.empty} aria-label="Nothing yet" />}
            </ul>
          </div>;
        })}
      </section>
    </div>
  </div>;
}
