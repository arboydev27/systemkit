// Method stages: the framework and estimation chapters teach a way of working rather than a system, so their lessons
// play in the same frame, controls and step list as a lesson stage, but the board is a decision flow ("flow") or a
// live calculator ("calc") instead of isometric parts. A scene file holds data only; MethodStage draws it.
// The .ts path lets the checks load this file as it is, with Node stripping the types.

/** A step of a method stage: the same words as a lesson stage step, without events. */
export type MethodStep = {
  title: string;
  /** Two or three words for the step list and the next button. */
  short: string;
  text: string;
  facts?: [string, string][];
  /** What this step changed, each starting "+ ", "− " or "~ ". */
  changes?: string[];
};

// ---- decision flow ----

/** A lane of the sheet the flow fills in. */
export type FlowLane = {
  id: string;
  label: string;
  /** A few words under the label, such as a time or whose request it is. */
  hint?: string;
  /** Number the cards, for a lane that is a sequence (a request traced step by step). */
  ordered?: boolean;
};
/** A card the step writes onto the sheet; `open` marks something still to confirm. */
export type FlowCard = {
  lane: string;
  text: string;
  open?: boolean;
  /** The text of an earlier card in the same lane that this one replaces: that card stays, struck through. */
  strikes?: string;
};
export type FlowOption = {
  label: string;
  /** What choosing it decides, in a few words. */
  settles: string;
  /** What it costs or pushes the design toward. */
  costs: string;
  /** The lesson calls this cost real trouble: its label turns orange. */
  trouble?: boolean;
  cards?: FlowCard[];
};
export type FlowMove = MethodStep & {
  /** The question this move answers. */
  ask: string;
  /** Cards this move writes whatever is chosen. */
  cards?: FlowCard[];
  /** One option plays as a settled move; two or three make a choice the learner can change. */
  options: FlowOption[];
};
export type FlowScene = {
  id: string;
  kind: "flow";
  intro: string;
  /** The framework's moves in order, and which one this lesson is. */
  rail: { moves: string[]; current: number };
  lanes: FlowLane[];
  steps: FlowMove[];
};

// ---- calculator ----

/** An input the learner can slide along a ladder of sensible values. */
export type CalcInput = { id: string; label: string; ladder: number[]; value: number; unit?: string; format?: "count" | "percent" | "times" };
/** A row of the working: an input, a derived number, or both (an input with the number it produces). */
export type CalcRow = {
  id: string;
  /** The operator shown before the row: "×", "÷", "=" or "". */
  op: string;
  label: string;
  input?: string;
  /** The formula, over the inputs and earlier rows by id. */
  value: (v: Record<string, number>) => number;
  unit: string;
  /** A row that checks another rather than continuing the chain. */
  aside?: boolean;
  /** How its number reads; a count by default. */
  format?: CalcInput["format"];
  /** Blue for the answer the working arrives at, orange for trouble; may depend on the numbers. */
  tone?: Tone | ((v: Record<string, number>) => Tone | undefined);
};
type Tone = "work" | "hot";
export type CalcStep = MethodStep & {
  focus: string[];
  /** Inputs this step sets when it opens, so its words and chart agree (the learner can slide them again). */
  set?: Record<string, number>;
};
/** A day of traffic drawn from the working: rows for the average, the peak, the capacity and a burst. */
export type DayChart = { kind: "day"; average: string; peak: string; capacity: string; hour?: string; burst?: string; burstAt?: number };
/** Horizontal bars from rows (in one unit), optionally stacked into one bar against a limit such as a target. */
export type BarsChart = {
  kind: "bars";
  unit: string;
  scale?: "linear" | "log";
  stacked?: boolean;
  bars: { row: string; label: string; per?: number; tone?: Tone }[];
  limit?: { row: string; label: string };
  /** A heading over the bars. */
  title?: string;
  /** A derived figure printed under the bars, such as a rate in bits. */
  note?: { row: string; unit: string };
  /** Several sets of bars; the chart shows the one the current step is about. */
  groups?: Omit<BarsChart, "kind" | "groups">[];
};
/** A fleet of instances, each filled to its utilization, with a target line; one fails, spares join. */
export type FleetChart = {
  kind: "fleet";
  /** Rows: instances for the peak, instances with spares, the peak load, one instance's tested rate, and the row whose step fails one. */
  count: string; spares: string; load: string; tested: string; fail: string;
  /** The utilization target, an input. */
  target: string;
};
export type CalcChart = DayChart | BarsChart | FleetChart;

/** The rows a chart reads, for the checks. */
export function chartRows(chart: CalcChart): string[] {
  if (chart.kind === "day") return [chart.average, chart.peak, chart.capacity, chart.hour, chart.burst].filter((r): r is string => !!r);
  if (chart.kind === "bars") return [chart, ...(chart.groups ?? [])].flatMap((c) => [...c.bars.map((b) => b.row), ...(c.limit ? [c.limit.row] : []), ...(c.note ? [c.note.row] : [])]);
  return [chart.count, chart.spares, chart.load, chart.tested, chart.fail, chart.target];
}

export type CalcScene = {
  id: string;
  kind: "calc";
  intro: string;
  inputs: CalcInput[];
  rows: CalcRow[];
  chart: CalcChart;
  steps: CalcStep[];
};

export type MethodScene = FlowScene | CalcScene;

export function isMethodScene(value: unknown): value is MethodScene {
  return typeof value === "object" && value !== null && "id" in value && "steps" in value && "kind" in value
    && ((value as { kind: unknown }).kind === "flow" || (value as { kind: unknown }).kind === "calc");
}

// ---- state ----

/** The sheet after steps 0..step with the learner's choices (unchosen moves take their first option). */
export function flowCardsAt(scene: FlowScene, step: number, choices: Record<number, number>): (FlowCard & { from: number; struck?: boolean })[] {
  const cards: (FlowCard & { from: number; struck?: boolean })[] = [];
  for (let i = 0; i <= step && i < scene.steps.length; i++) {
    const move = scene.steps[i];
    const option = move.options[Math.min(choices[i] ?? 0, move.options.length - 1)];
    for (const c of [...(move.cards ?? []), ...(option.cards ?? [])]) {
      if (c.strikes) for (const old of cards) if (old.lane === c.lane && old.text === c.strikes) old.struck = true;
      cards.push({ ...c, from: i });
    }
  }
  return cards;
}

/** Every row's number for these input values. */
export function calcValues(scene: CalcScene, inputs: Record<string, number>): Record<string, number> {
  const v: Record<string, number> = { ...inputs };
  for (const row of scene.rows) v[row.id] = row.value(v);
  return v;
}

export function defaultInputs(scene: CalcScene): Record<string, number> {
  return Object.fromEntries(scene.inputs.map((i) => [i.id, i.value]));
}

/**
 * A day of traffic as 96 quarter hours, averaging 1 and peaking at `peak` times the average. The busy period narrows as
 * the multiplier grows, as a real spike does, so the night never drops below a floor.
 */
export function dayCurve(peak: number, centre = 19.5, samples = 96): number[] {
  const m = Math.max(1, peak);
  if (m === 1) return Array.from({ length: samples }, () => 1);
  const shape = (w: number) => Array.from({ length: samples }, (_, i) => {
    const h = (i + 0.5) * (24 / samples);
    const d = Math.min(Math.abs(h - centre), 24 - Math.abs(h - centre));
    // a smaller morning shoulder so the day isn't one symmetric bell
    return Math.exp(-((d / w) ** 2)) + 0.2 * Math.exp(-(((h - 8.5) / (w * 1.3)) ** 2));
  });
  // scale the bump so the day averages 1 and peaks at m; narrow it until the night stays above a floor
  for (let w = 3.2; ; w *= 0.9) {
    const g = shape(w);
    const mean = g.reduce((a, b) => a + b, 0) / samples, max = Math.max(...g), min = Math.min(...g);
    const b = (m - 1) / (max - mean), a = 1 - b * mean;
    if (a + b * min >= 0.05 || w < 0.2) return g.map((x) => Math.max(0.01, a + b * x));
  }
}

/** A number as people say it in an estimate: 8,640,000 · 100 · 1.5 · 20%. */
export function formatCalc(n: number, format: CalcInput["format"] = "count", short = false): string {
  // uptime keeps its nines (99.99%); other shares need one decimal at most (66.7%)
  if (format === "percent") return `${+(n * 100).toFixed(n >= 0.99 && n < 1 ? 3 : 1)}%`;
  if (format === "times") return `${n % 1 ? n.toFixed(1) : n}×`;
  if (!Number.isFinite(n)) return "—";
  // an input's own value, beside its label: 1M, 250k
  if (short && Math.abs(n) >= 1e6) return `${+(n / 1e6).toFixed(2)}M`;
  if (short && Math.abs(n) >= 1e4) return `${+(n / 1e3).toFixed(1)}k`;
  if (Math.abs(n) >= 1e9) return `${+(n / 1e9).toFixed(n >= 1e10 ? 0 : 1)}B`;
  if (Math.abs(n) >= 1e7) return `${+(n / 1e6).toFixed(n >= 1e8 ? 0 : 1)}M`;
  if (Math.abs(n) >= 100) return Math.round(n).toLocaleString("en-US");
  if (Math.abs(n) >= 10) return Math.abs(n - Math.round(n)) < 0.05 ? String(Math.round(n)) : n.toFixed(1);
  return n % 1 ? n.toFixed(1) : String(n);
}

// ---- checks ----

export const METHOD_LIMITS = { minSteps: 3, maxSteps: 8, titleChars: 44, shortChars: 18, textWords: 60, askChars: 64, optionChars: 34, noteChars: 60, cardChars: 30, lanes: 4, cardsPerLane: 5, inputs: 7, rows: 9, labelChars: 26, moveChars: 14, hintChars: 24 } as const;

export function validateMethodScene(scene: MethodScene): string[] {
  const problems: string[] = [];
  const L = METHOD_LIMITS, where = (s: string) => problems.push(`${scene.id}: ${s}`);
  if (!scene.intro) where("needs an intro");
  if (scene.steps.length < L.minSteps || scene.steps.length > L.maxSteps) where(`has ${scene.steps.length} steps, keep ${L.minSteps}-${L.maxSteps}`);
  scene.steps.forEach((s, i) => {
    const at = `step ${i + 1}`;
    if (s.title.length > L.titleChars) where(`${at} title is longer than ${L.titleChars} characters`);
    if (s.short.length > L.shortChars) where(`${at} short is longer than ${L.shortChars} characters`);
    if (s.text.split(/\s+/).length > L.textWords) where(`${at} text is longer than ${L.textWords} words`);
    for (const c of s.changes ?? []) if (!["+", "−", "~"].includes(c[0]) || c[1] !== " ") where(`${at} change "${c}" should start "+ ", "− " or "~ "`);
  });
  if (scene.kind === "flow") {
    const lanes = new Set(scene.lanes.map((l) => l.id));
    if (scene.lanes.length < 2 || scene.lanes.length > L.lanes) where(`has ${scene.lanes.length} lanes, keep 2-${L.lanes}`);
    if (!(scene.rail.current >= 0 && scene.rail.current < scene.rail.moves.length)) where("rail.current is outside the moves");
    for (const l of scene.lanes) if ((l.hint ?? "").length > L.hintChars) where(`lane "${l.id}" hint is longer than ${L.hintChars} characters`);
    for (const m of scene.rail.moves) if (m.length > L.moveChars) where(`rail move "${m}" is longer than ${L.moveChars} characters`);
    const card = (c: FlowCard, at: string) => {
      if (!lanes.has(c.lane)) where(`${at} card "${c.text}" names unknown lane "${c.lane}"`);
      if (c.text.length > L.cardChars) where(`${at} card "${c.text}" is longer than ${L.cardChars} characters`);
    };
    scene.steps.forEach((s, i) => {
      const at = `step ${i + 1}`;
      if (s.ask.length > L.askChars) where(`${at} ask is longer than ${L.askChars} characters`);
      if (s.options.length < 1 || s.options.length > 3) where(`${at} has ${s.options.length} options, keep 1-3`);
      for (const c of s.cards ?? []) card(c, at);
      for (const o of s.options) {
        if (o.label.length > L.optionChars) where(`${at} option "${o.label}" is longer than ${L.optionChars} characters`);
        if (o.settles.length > L.noteChars || o.costs.length > L.noteChars) where(`${at} option "${o.label}" settles or costs is longer than ${L.noteChars} characters`);
        for (const c of o.cards ?? []) card(c, at);
      }
    });
    // the fullest sheet any choices can make still fits
    const worst = scene.lanes.map((l) => scene.steps.reduce((n, s) => n + (s.cards ?? []).filter((c) => c.lane === l.id).length
      + Math.max(...s.options.map((o) => (o.cards ?? []).filter((c) => c.lane === l.id).length)), 0));
    worst.forEach((n, i) => { if (n > L.cardsPerLane) where(`lane "${scene.lanes[i].id}" can hold ${n} cards, keep ${L.cardsPerLane}`); });
  } else {
    const ids = new Set(scene.inputs.map((i) => i.id));
    if (scene.inputs.length > L.inputs) where(`has ${scene.inputs.length} inputs, keep ${L.inputs}`);
    if (scene.rows.length > L.rows) where(`has ${scene.rows.length} rows, keep ${L.rows}`);
    for (const i of scene.inputs) {
      if (!i.ladder.includes(i.value)) where(`input "${i.id}" starts at ${i.value}, which isn't on its ladder`);
      if (i.ladder.some((x, k) => k > 0 && x <= i.ladder[k - 1])) where(`input "${i.id}" ladder should rise`);
    }
    const rows = new Set<string>();
    for (const r of scene.rows) {
      if (r.label.length > L.labelChars) where(`row "${r.id}" label is longer than ${L.labelChars} characters`);
      if (r.input && !ids.has(r.input)) where(`row "${r.id}" names unknown input "${r.input}"`);
      rows.add(r.id);
    }
    const values = calcValues(scene, defaultInputs(scene));
    for (const r of scene.rows) if (!Number.isFinite(values[r.id])) where(`row "${r.id}" isn't a number with the default inputs`);
    for (const id of chartRows(scene.chart)) if (!rows.has(id) && !ids.has(id)) where(`chart names unknown row "${id}"`);
    scene.steps.forEach((s, i) => {
      for (const f of s.focus) if (!rows.has(f)) where(`step ${i + 1} focuses unknown row "${f}"`);
      for (const [id, value] of Object.entries(s.set ?? {})) {
        const input = scene.inputs.find((x) => x.id === id);
        if (!input) where(`step ${i + 1} sets unknown input "${id}"`);
        else if (!input.ladder.includes(value)) where(`step ${i + 1} sets "${id}" to ${value}, which isn't on its ladder`);
      }
    });
  }
  return problems;
}
