"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { calcValues, dayCurve, formatCalc, type CalcScene } from "@/lib/lesson-stage/method";
import styles from "./MethodBoard.module.css";

const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Numbers that glide to new values, as the stage's metric chips count, so a moved slider reads as a change. */
function useGlide(target: Record<string, number>): Record<string, number> {
  const [shown, setShown] = useState(target);
  const from = useRef(target);
  const key = JSON.stringify(target);
  useEffect(() => {
    const start = from.current, end = target;
    if (reducedMotion()) { from.current = end; setShown(end); return; }
    const t0 = performance.now();
    let frame = 0;
    const tick = (now: number) => {
      const p = Math.min(1, (now - t0) / 650), e = 1 - Math.pow(1 - p, 3);
      // glide in log space: a value going from 100 to 16,000 shouldn't spend the whole glide near the top
      const mid = Object.fromEntries(Object.keys(end).map((k) => {
        const a = start[k] ?? end[k], b = end[k];
        const v = a > 0 && b > 0 ? Math.exp(Math.log(a) + (Math.log(b) - Math.log(a)) * e) : a + (b - a) * e;
        return [k, v];
      }));
      from.current = mid;
      setShown(mid);
      if (p < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return shown;
}

function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setSize({ width: el.clientWidth, height: el.clientHeight });
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

const HOURS = [0, 6, 12, 18, 24];
const hourLabel = (h: number) => (h === 0 || h === 24 ? "12 am" : h === 12 ? "noon" : h < 12 ? `${h} am` : `${h - 12} pm`);

/** A day of traffic: the curve the inputs imply, its average, its peak, the capacity planned and a burst. */
function DayChart({ scene, values, step }: { scene: CalcScene; values: Record<string, number>; step: number }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const c = scene.chart;
  const reach = (row: string) => { const i = scene.steps.findIndex((s) => s.focus.includes(row)); return i < 0 ? 0 : i; };
  const seen = (row?: string) => !!row && (step < 0 ? row !== c.burst : step >= reach(row));
  const now = (row?: string) => !!row && step >= 0 && scene.steps[step].focus.includes(row);
  const avg = values[c.average], peak = values[c.peak], plan = values[c.capacity];
  const hour = c.hour ? values[c.hour] : 0, burst = c.burst ? values[c.burst] : 0;
  const multiplier = avg > 0 ? peak / avg : 1;
  const curve = dayCurve(multiplier);
  const showBurst = seen(c.burst);
  // the scale fits the day and its plan; a burst far above it runs off the top, which is the point
  const top = Math.max(peak, seen(c.capacity) ? plan : 0, seen(c.hour) ? hour : 0, avg * 1.2) * 1.22 || 1;
  const left = 8, right = 8, topPad = 30, bottom = 22;
  const w = Math.max(0, width - left - right), h = Math.max(0, height - topPad - bottom);
  const x = (hr: number) => left + (hr / 24) * w;
  const y = (rate: number) => topPad + h - (Math.min(rate, top * 1.08) / top) * h;
  const pts = curve.map((m, i) => [x((i + 0.5) * (24 / curve.length)), y(avg * m)] as const);
  const line = `M${x(0)},${pts[0][1]} ` + pts.map(([px, py]) => `L${px.toFixed(1)},${py.toFixed(1)}`).join(" ") + ` L${x(24)},${pts[pts.length - 1][1]}`;
  const area = `${line} L${x(24)},${y(0)} L${x(0)},${y(0)} Z`;
  const peakAt = pts.reduce((best, p) => (p[1] < best[1] ? p : best), pts[0]);
  const burstX = x(c.burstAt ?? 10);
  const over = seen(c.capacity) && peak > plan + 0.5;
  const tag = (text: string) => Math.max(40, text.length * 6.4 + 14);
  const ready = width > 0 && height > 0;

  return <div ref={ref} className={styles.chart} data-burst={showBurst || undefined}>
    {ready ? <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`A day of traffic: ${formatCalc(avg)} a second on average, ${formatCalc(peak)} at the peak${seen(c.capacity) ? `, ${formatCalc(plan)} planned` : ""}.`}>
      <defs>
        <clipPath id={`${scene.id}-over`}><rect x={0} y={0} width={width} height={Math.max(0, y(plan))} /></clipPath>
        <linearGradient id={`${scene.id}-fill`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className={styles.fillTop} />
          <stop offset="1" className={styles.fillBottom} />
        </linearGradient>
      </defs>
      {HOURS.map((hr) => <g key={hr} className={styles.axis}>
        <line x1={x(hr)} x2={x(hr)} y1={topPad - 6} y2={y(0)} />
        <text x={Math.min(Math.max(x(hr), left + 16), width - right - 16)} y={height - 6} textAnchor="middle">{hourLabel(hr)}</text>
      </g>)}
      <line className={styles.floor} x1={x(0)} x2={x(24)} y1={y(0)} y2={y(0)} />
      <path className={styles.area} d={area} fill={`url(#${scene.id}-fill)`} />
      {over ? <path className={styles.areaOver} d={area} clipPath={`url(#${scene.id}-over)`} /> : null}
      <path className={styles.curve} d={line} />

      {/* the busiest hour, as a band at the peak and the rate it implies */}
      <g className={styles.mark} data-on={seen(c.hour) || undefined} data-now={now(c.hour) || undefined}>
        <rect className={styles.band} x={peakAt[0] - w / 48} width={w / 24} y={topPad - 6} height={Math.max(0, y(0) - topPad + 6)} />
        <line className={styles.hourLine} x1={peakAt[0] - w / 24} x2={peakAt[0] + w / 24} y1={y(hour)} y2={y(hour)} />
      </g>

      <g className={styles.mark} data-on={seen(c.average) || undefined} data-now={now(c.average) || undefined}>
        <line className={styles.avgLine} x1={x(0)} x2={x(24)} y1={y(avg)} y2={y(avg)} />
        <g transform={`translate(${x(0) + 4},${y(avg) - 9})`}>
          <rect className={styles.tag} width={tag(`${formatCalc(avg)}/s average`)} height={18} y={-9} rx={6} />
          <text className={styles.tagText} x={7} y={4}>{formatCalc(avg)}/s average</text>
        </g>
      </g>

      <g className={styles.mark} data-on={seen(c.capacity) || undefined} data-now={now(c.capacity) || undefined}>
        <line className={styles.planLine} x1={x(0)} x2={x(24)} y1={y(plan)} y2={y(plan)} />
        <g transform={`translate(${x(24) - 4 - tag(`plan ${formatCalc(plan)}/s`)},${y(plan) - 13})`}>
          <rect className={styles.tag} data-tone="work" width={tag(`plan ${formatCalc(plan)}/s`)} height={18} y={-9} rx={6} />
          <text className={styles.tagText} x={7} y={4}>plan {formatCalc(plan)}/s</text>
        </g>
      </g>

      <g className={styles.mark} data-on={seen(c.peak) || undefined} data-now={now(c.peak) || undefined}>
        <circle className={styles.peakDot} cx={peakAt[0]} cy={peakAt[1]} r={4} />
        <g transform={`translate(${Math.min(peakAt[0] + 8, width - right - tag(`peak ${formatCalc(peak)}/s`))},${Math.max(topPad - 12, peakAt[1] - 14)})`}>
          <rect className={styles.tag} width={tag(`peak ${formatCalc(peak)}/s`)} height={18} y={-9} rx={6} />
          <text className={styles.tagText} x={7} y={4}>peak {formatCalc(peak)}/s</text>
        </g>
      </g>

      {/* a burst: a minute far above the plan, running off the top of a scale sized for the day */}
      <g className={styles.mark} data-on={showBurst || undefined} data-now={now(c.burst) || undefined}>
        <path className={styles.burst} d={`M${burstX - 5},${y(avg)} L${burstX},${y(burst)} L${burstX + 5},${y(avg)} Z`} />
        <g transform={`translate(${Math.min(burstX + 10, width - right - tag(`${formatCalc(burst)}/s ↑`))},${topPad - 12})`}>
          <rect className={styles.tag} data-tone="hot" width={tag(`${formatCalc(burst)}/s ↑`)} height={18} y={-9} rx={6} />
          <text className={styles.tagText} x={7} y={4}>{formatCalc(burst)}/s ↑</text>
        </g>
      </g>
    </svg> : <svg aria-hidden="true" />}
  </div>;
}

/**
 * The calculator: the working as a column of rows, each an input with the number it produces, beside a day of
 * traffic drawn from the same numbers. The current step's rows open their sliders; any row opens on a tap.
 */
export function CalcBoard({ scene, step, inputs, setInput }: {
  scene: CalcScene; step: number; inputs: Record<string, number>; setInput: (id: string, value: number) => void;
}) {
  const [opened, setOpened] = useState<string | null>(null);
  const values = calcValues(scene, inputs);
  const shown = useGlide(values);
  const focus = step >= 0 ? scene.steps[step].focus : [];
  const reach = (row: string) => { const i = scene.steps.findIndex((s) => s.focus.includes(row)); return i < 0 ? 0 : i; };
  // a step's own rows open; a tapped row stays open until another is tapped or the step moves on
  useEffect(() => { setOpened(null); }, [step]);
  const plan = values[scene.chart.capacity];

  return <div className={styles.board} data-kind="calc" data-overview={step < 0 || undefined}>
    <DayChart scene={scene} values={shown} step={step} />
    <div className={styles.ledger} role="list" aria-label="The working">
      {scene.rows.map((row) => {
        const input = row.input ? scene.inputs.find((i) => i.id === row.input) : undefined;
        const now = focus.includes(row.id);
        const state = step < 0 ? "all" : now ? "now" : reach(row.id) < step ? "done" : "later";
        const open = !!input && (now || opened === row.id);
        const index = input ? Math.max(0, input.ladder.indexOf(inputs[input.id])) : 0;
        const hot = row.id === scene.chart.burst && values[row.id] > plan;
        const sliderId = `${scene.id}-${row.id}`;
        return <div key={row.id} role="listitem" className={styles.row} data-state={state} data-open={open || undefined} data-aside={row.aside || undefined} data-tone={hot ? "hot" : row.id === scene.chart.capacity ? "work" : undefined}>
          <span className={styles.op} aria-hidden="true">{row.op}</span>
          {input
            ? <button type="button" className={styles.rowHead} aria-expanded={open} aria-controls={sliderId} onClick={() => setOpened(open && !now ? null : row.id)}>
                <span className={styles.rowLabel}>{row.label}{values[row.id] !== inputs[input.id] ? <span className={styles.rowInput}> {formatCalc(inputs[input.id], input.format, true)}</span> : null}</span>
              </button>
            : <span className={styles.rowHead}><span className={styles.rowLabel}>{row.label}</span></span>}
          <span className={styles.rowValue}><b>{formatCalc(shown[row.id])}</b> <span>{row.unit}</span></span>
          {input ? <div className={styles.slide} id={sliderId}><div>
            <input
              type="range"
              min={0}
              max={input.ladder.length - 1}
              step={1}
              value={index}
              tabIndex={open ? 0 : -1}
              aria-label={input.label}
              aria-valuetext={formatCalc(inputs[input.id], input.format)}
              style={{ "--p": `${(index / (input.ladder.length - 1)) * 100}%` } as CSSProperties}
              onChange={(e) => setInput(input.id, input.ladder[+e.target.value])}
            />
            <span className={styles.ends} aria-hidden="true"><span>{formatCalc(input.ladder[0], input.format, true)}</span><span>{formatCalc(input.ladder[input.ladder.length - 1], input.format, true)}</span></span>
          </div></div> : null}
        </div>;
      })}
    </div>
  </div>;
}
