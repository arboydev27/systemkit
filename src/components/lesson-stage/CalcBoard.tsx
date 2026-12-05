"use client";

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { calcValues, dayCurve, formatCalc, type BarsChart, type CalcRow, type CalcScene, type DayChart as DaySpec, type FleetChart } from "@/lib/lesson-stage/method";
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
      // land exactly on the target: a glide through log space can stop a hair short (7 shown as 7.0)
      const next = p >= 1 ? end : mid;
      from.current = next;
      setShown(next);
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

/** Whether a chart mark has been reached by this step, and whether this step is about it. */
function marks(scene: CalcScene, step: number, hideBefore?: string) {
  const reach = (row: string) => { const i = scene.steps.findIndex((s) => s.focus.includes(row)); return i < 0 ? 0 : i; };
  return {
    seen: (row?: string) => !!row && (step < 0 ? row !== hideBefore : step >= reach(row)),
    now: (row?: string) => !!row && step >= 0 && scene.steps[step].focus.includes(row),
  };
}
const tagWidth = (text: string) => Math.max(40, text.length * 6.4 + 14);

/** A day of traffic: the curve the inputs imply, its average, its peak, the capacity planned and a burst. */
function DayChart({ scene, c, values, step }: { scene: CalcScene; c: DaySpec; values: Record<string, number>; step: number }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const { seen, now } = marks(scene, step, c.burst);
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
  const tag = tagWidth;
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

/** Bars from rows in one unit: side by side to compare, or stacked against a limit; with groups, the step's own set. */
function Bars({ scene, c, values, step }: { scene: CalcScene; c: BarsChart; values: Record<string, number>; step: number }) {
  if (c.groups?.length) {
    const focus = step >= 0 ? scene.steps[step].focus : [];
    const rowsOf = (g: Omit<BarsChart, "kind" | "groups">) => [...g.bars.map((b) => b.row), ...(g.note ? [g.note.row] : [])];
    const reached = new Set(scene.steps.slice(0, Math.max(0, step) + 1).flatMap((st) => st.focus));
    let g = c.groups.findIndex((x) => rowsOf(x).some((r) => focus.includes(r)));
    if (g < 0) g = step < 0 ? 0 : Math.max(0, c.groups.map((x) => rowsOf(x).some((r) => reached.has(r))).lastIndexOf(true));
    return <BarSet scene={scene} c={{ kind: "bars", ...c.groups[g] }} values={values} step={step} />;
  }
  return <BarSet scene={scene} c={c} values={values} step={step} />;
}

function BarSet({ scene, c, values, step }: { scene: CalcScene; c: BarsChart; values: Record<string, number>; step: number }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const { seen, now } = marks(scene, step);
  const v = (b: BarsChart["bars"][number]) => Math.max(0, values[b.row] * (b.per ?? 1));
  const limit = c.limit ? values[c.limit.row] : 0;
  const total = c.bars.reduce((sum, b) => sum + (seen(b.row) ? v(b) : 0), 0);
  const all = c.bars.map(v);
  const pad = 14, w = Math.max(0, width - pad * 2);
  const max = Math.max(...(c.stacked ? [c.bars.reduce((s, b) => s + v(b), 0), total] : all), limit, 1e-9) * (c.stacked ? 1.12 : 1);
  const logLo = Math.pow(10, Math.floor(Math.log10(Math.max(1e-9, Math.min(...all.filter((x) => x > 0))))) - 0.3);
  const x = (n: number) => pad + (c.scale === "log"
    ? Math.max(0, (Math.log10(Math.max(n, logLo)) - Math.log10(logLo)) / (Math.log10(max) - Math.log10(logLo))) * w
    : (n / max) * w);
  const ready = width > 0 && height > 0;
  const unit = (n: number) => `${formatCalc(n)}${c.unit ? ` ${c.unit}` : ""}`;
  if (!ready) return <div ref={ref} className={styles.chart}><svg aria-hidden="true" /></div>;

  if (c.stacked) {
    const barH = 24, barY = Math.max(46, Math.min(height * 0.42, height - barH - 36));
    let at = 0;
    const segs = c.bars.map((b, i) => { const from = at; if (seen(b.row)) at += v(b); return { b, i, from, to: at }; });
    const over = c.limit && seen(c.limit.row) && total > limit;
    const limitTag = c.limit ? `${c.limit.label} ${unit(limit)}` : "";
    return <div ref={ref} className={styles.chart}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${segs.filter((s) => seen(s.b.row)).map((s) => `${s.b.label} ${unit(v(s.b))}`).join(", ")}; ${unit(total)} in all${c.limit ? ` against ${limitTag}` : ""}.`}>
        <text className={styles.chartNote} x={pad} y={18}>{unit(total)} in all</text>
        <rect className={styles.track} x={pad} y={barY} width={w} height={barH} rx={7} />
        {segs.map(({ b, i, from, to }) => <g key={b.row} className={styles.mark} data-on={seen(b.row) || undefined} data-now={now(b.row) || undefined}>
          <rect className={styles.seg} data-shade={i % 3} data-tone={b.tone} x={x(from)} y={barY} width={Math.max(0, x(to) - x(from) - 1.5)} height={barH} rx={4} />
          <text className={styles.segLabel} x={Math.min(x(from) + 2, width - pad - 60)} y={barY + barH + 15 + (i % 2) * 14}>{b.label} <tspan className={styles.segValue}>{formatCalc(v(b))}</tspan></text>
        </g>)}
        {over ? <rect className={styles.overflow} x={x(limit)} y={barY} width={Math.max(0, x(total) - x(limit))} height={barH} rx={4} /> : null}
        {c.limit ? <g className={styles.mark} data-on={seen(c.limit.row) || undefined} data-now={now(c.limit.row) || undefined}>
          <line className={styles.limitLine} x1={x(limit)} x2={x(limit)} y1={barY - 14} y2={barY + barH + 4} />
          <g transform={`translate(${Math.min(Math.max(pad, x(limit) - tagWidth(limitTag) / 2), width - pad - tagWidth(limitTag))},${barY - 24})`}>
            <rect className={styles.tag} data-tone="work" width={tagWidth(limitTag)} height={18} y={-9} rx={6} />
            <text className={styles.tagText} x={7} y={4}>{limitTag}</text>
          </g>
        </g> : null}
      </svg>
    </div>;
  }

  // label left and value right above each bar, so long values never run off the end
  const head = c.title ? 26 : 8, foot = c.note ? 24 : 6;
  const rowH = (height - head - foot) / c.bars.length, barH = rowH >= 38 ? 10 : 7;
  return <div ref={ref} className={styles.chart}>
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${c.title ? `${c.title}: ` : ""}${c.bars.filter((b) => seen(b.row)).map((b) => `${b.label} ${unit(v(b))}`).join("; ")}`}>
      {c.title ? <text className={styles.chartNote} x={pad} y={18}>{c.title}</text> : null}
      {c.bars.map((b, i) => {
        const y0 = head + i * rowH + rowH / 2 + 4;
        return <g key={b.row} className={styles.mark} data-on={seen(b.row) || undefined} data-now={now(b.row) || undefined}>
          <text className={styles.barLabel} x={pad} y={y0 - 5}>{b.label}</text>
          <text className={styles.barValue} x={width - pad} y={y0 - 5} textAnchor="end">{unit(v(b))}</text>
          <rect className={styles.track} x={pad} y={y0} width={w} height={barH} rx={barH / 2} />
          <rect className={styles.seg} data-shade={0} data-tone={b.tone} x={pad} y={y0} width={Math.max(2, x(v(b)) - pad)} height={barH} rx={barH / 2} />
        </g>;
      })}
      {c.note ? <text className={styles.chartNote} data-on={seen(c.note.row) || undefined} data-now={now(c.note.row) || undefined} x={width - pad} y={height - 9} textAnchor="end">≈ {formatCalc(values[c.note.row])} {c.note.unit}</text> : null}
    </svg>
  </div>;
}

/** A fleet of instances, each filled to the share of its tested capacity it carries at the peak. */
function Fleet({ scene, c, values, inputs, step }: { scene: CalcScene; c: FleetChart; values: Record<string, number>; inputs: Record<string, number>; step: number }) {
  const [ref, { width, height }] = useSize<HTMLDivElement>();
  const { seen, now } = marks(scene, step);
  const healthy = Math.max(1, Math.round(values[c.count]));
  const spares = seen(c.spares) ? Math.max(0, Math.round(values[c.spares]) - healthy) : 0;
  // the failure shows from its step on, but not on a step about the count itself (a what-if on the peak)
  const failed = seen(c.fail) && !now(c.count) ? 1 : 0;
  const total = healthy + spares, running = Math.max(1, total - failed);
  const load = values[c.load], tested = values[c.tested], target = inputs[c.target];
  const util = load / (running * tested);
  const shown = Math.min(total, 24);
  const pad = 16, top = 46, bottom = 30;
  const gap = 8, cw = Math.max(8, Math.min(46, (width - pad * 2 - gap * (shown - 1)) / shown));
  const left = (width - (cw * shown + gap * (shown - 1))) / 2;
  const h = Math.max(0, height - top - bottom);
  const y = (u: number) => top + h - Math.min(1.08, u) * h;
  const hot = util > target + 1e-9;
  const ready = width > 0 && height > 0;
  const note = `${running} running · ${formatCalc(util, "percent")} of tested each`;
  return <div ref={ref} className={styles.chart}>
    {ready ? <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${running} instances running, each at ${formatCalc(util, "percent")} of its tested capacity; target ${formatCalc(target, "percent")}.`}>
      <g className={styles.fleet} data-on={seen(c.count) || undefined}>
      {Array.from({ length: shown }, (_, i) => {
        const down = failed && i === healthy - 1, spare = i >= healthy;
        const x0 = left + i * (cw + gap);
        return <g key={i} className={styles.instance} data-down={down || undefined} data-spare={spare || undefined}>
          <rect className={styles.box} x={x0} y={top} width={cw} height={h} rx={5} />
          {down ? null : <rect className={styles.fill} data-tone={hot ? "hot" : undefined} x={x0} y={y(util)} width={cw} height={top + h - y(util)} rx={5} />}
          {down ? <path className={styles.downMark} d={`M${x0 + cw / 2 - 7},${top + h / 2 - 7} l14,14 m0,-14 l-14,14`} /> : null}
          {spare && cw >= 28 ? <text className={styles.axisText} x={x0 + cw / 2} y={height - 10} textAnchor="middle">spare</text> : null}
        </g>;
      })}
      </g>
      <g className={styles.mark} data-on="" data-now={now(c.count) || undefined}>
        <line className={styles.limitLine} x1={pad} x2={width - pad} y1={y(target)} y2={y(target)} />
        <text className={styles.axisText} x={pad} y={top - 6}>tested max {formatCalc(tested)}/s</text>
        <text className={styles.chartNote} data-tone="work" x={width - pad} y={top - 6} textAnchor="end">- - {formatCalc(target, "percent")} target</text>
      </g>
      <g transform={`translate(${pad},18)`}>
        <rect className={styles.tag} data-tone={hot ? "hot" : undefined} width={tagWidth(note)} height={20} y={-10} rx={7} />
        <text className={styles.tagText} x={7} y={4}>{note}</text>
      </g>
      {total > shown ? <text className={styles.chartNote} x={width - pad} y={height - 10} textAnchor="end">+{total - shown} more</text> : null}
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
  // on a short screen the working scrolls: bring the step's rows into view (inside the list, never the page)
  const ledger = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const list = ledger.current, first = list?.querySelector<HTMLElement>('[data-state="now"]');
    if (!list || !first || list.scrollHeight <= list.clientHeight) return;
    const id = window.setTimeout(() => {
      const top = first.offsetTop - list.offsetTop, last = [...list.querySelectorAll<HTMLElement>('[data-state="now"]')].pop() ?? first;
      const bottom = last.offsetTop - list.offsetTop + last.offsetHeight;
      if (top < list.scrollTop || bottom > list.scrollTop + list.clientHeight) list.scrollTo({ top: Math.max(0, Math.min(top - 6, bottom - list.clientHeight + 6)), behavior: reducedMotion() ? "auto" : "smooth" });
    }, 420);
    return () => window.clearTimeout(id);
  }, [step]);
  const toneOf = (row: CalcRow) => (typeof row.tone === "function" ? row.tone(values) : row.tone);
  // a row's colour waits for its step; trouble (orange) belongs to the step that shows it, an answer (blue) stays
  const tone = (state: string, t: ReturnType<typeof toneOf>) => (state === "later" || (state === "done" && t === "hot") ? undefined : t);

  return <div className={styles.board} data-kind="calc" data-overview={step < 0 || undefined}>
    {scene.chart.kind === "day" ? <DayChart scene={scene} c={scene.chart} values={shown} step={step} />
      : scene.chart.kind === "bars" ? <Bars scene={scene} c={scene.chart} values={shown} step={step} />
      : <Fleet scene={scene} c={scene.chart} values={shown} inputs={inputs} step={step} />}
    <div ref={ledger} className={styles.ledger} role="list" aria-label="The working">
      {scene.rows.map((row) => {
        const input = row.input ? scene.inputs.find((i) => i.id === row.input) : undefined;
        const now = focus.includes(row.id);
        const state = step < 0 ? "all" : now ? "now" : reach(row.id) < step ? "done" : "later";
        const open = !!input && (now || opened === row.id);
        const index = input ? Math.max(0, input.ladder.indexOf(inputs[input.id])) : 0;
        const sliderId = `${scene.id}-${row.id}`;
        return <div key={row.id} role="listitem" className={styles.row} data-state={state} data-open={open || undefined} data-aside={row.aside || undefined} data-tone={tone(state, toneOf(row))}>
          <span className={styles.op} aria-hidden="true">{row.op}</span>
          {input
            ? <button type="button" className={styles.rowHead} aria-expanded={open} aria-controls={sliderId} onClick={() => setOpened(open && !now ? null : row.id)}>
                <span className={styles.rowLabel}>{row.label}{values[row.id] !== inputs[input.id] ? <span className={styles.rowInput}> {formatCalc(inputs[input.id], input.format, true)}</span> : null}</span>
              </button>
            : <span className={styles.rowHead}><span className={styles.rowLabel}>{row.label}</span></span>}
          <span className={styles.rowValue}><b>{formatCalc(shown[row.id], row.format)}</b> <span>{row.unit}</span></span>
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
