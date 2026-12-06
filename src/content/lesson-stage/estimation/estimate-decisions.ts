import type { CalcScene } from "../../../lib/lesson-stage/method";

// Use the estimate to make one decision: 300 req/s per tested instance at a 70% target is 210 each, so a 1,200 req/s
// peak needs six; losing one puts the rest at 80%; a seventh (N+1) keeps the fleet at target.
export const estimateDecisionsStage: CalcScene = {
  id: "estimate-decisions",
  kind: "calc",
  intro: "A 1,200 request-a-second peak, turned into a number of web instances, then tested against a failure.",
  inputs: [
    { id: "tested", label: "Requests a second one instance sustains", value: 300, ladder: [100, 200, 300, 500, 1000] },
    { id: "util", label: "Utilization target", value: 0.7, format: "percent", ladder: [0.5, 0.6, 0.7, 0.8, 0.9] },
    { id: "peak", label: "Peak requests a second", value: 1200, ladder: [300, 600, 1200, 2400, 4800] },
    { id: "spare", label: "Spare instances", value: 1, ladder: [0, 1, 2] },
  ],
  rows: [
    { id: "max", op: "", label: "Load-tested limit", input: "tested", value: (v) => v.tested, unit: "req/s each" },
    { id: "each", op: "×", label: "Target", input: "util", value: (v) => v.tested * v.util, unit: "req/s each" },
    { id: "count", op: "", label: "Instances for a peak of", input: "peak", value: (v) => Math.ceil(v.peak / v.each - 1e-9), unit: "instances", tone: "work" },
    { id: "after", op: "−", label: "One fails", value: (v) => v.peak / Math.max(1, v.count - 1), unit: "req/s each" },
    { id: "afterUse", op: "=", label: "Of the tested limit", value: (v) => v.after / v.tested, unit: "utilized", format: "percent", tone: (v) => (v.afterUse > v.util + 1e-9 ? "hot" : undefined) },
    { id: "fleet", op: "+", label: "Spares, N+1", input: "spare", value: (v) => v.count + v.spare, unit: "instances", tone: "work" },
  ],
  chart: { kind: "fleet", count: "count", spares: "fleet", load: "peak", tested: "max", fail: "after", target: "util" },
  steps: [
    {
      title: "Start from a load test",
      short: "Load test",
      text: "An estimate earns its keep when it settles a decision. Suppose a web instance sustains 300 requests a second in a representative load test.",
      focus: ["max"],
    },
    {
      title: "Don’t plan to run at the limit",
      short: "Headroom",
      text: "Four instances cover a 1,200 peak only if all four run at their limit. With a target of at most 70% utilization, each contributes about 210 requests a second.",
      focus: ["each"],
      facts: [["300 × 70%", "210/s each"]],
    },
    {
      title: "Count instances for the peak",
      short: "How many",
      text: "1,200 ÷ 210 ≈ 5.7, so the first estimate is six healthy instances, each running a little under its 70% target at the peak.",
      focus: ["count"],
      set: { peak: 1200 },
      facts: [["1,200 ÷ 210", "≈ 5.7 → 6"]],
    },
    {
      title: "Lose one and look again",
      short: "A failure",
      text: "If one of six dies, the other five each carry 240 requests a second, 80% utilization: above target, though still below the tested limit. How the service behaves at 80% only a test shows.",
      focus: ["after", "afterUse"],
      set: { peak: 1200 },
      facts: [["1,200 ÷ 5", "240/s each"]],
    },
    {
      title: "Add a spare, N+1",
      short: "N+1",
      text: "A seventh instance, often called N+1 capacity, keeps the fleet at target during a failure. Whether it is worth paying for depends on behavior at 80%.",
      focus: ["fleet"],
      set: { peak: 1200, spare: 1 },
      changes: ["+ one instance held for failure"],
    },
    {
      title: "Change one input at a time",
      short: "Sensitivity",
      text: "Doubling the peak to 2,400 moves the count from 6 to 12: more of the same, no redesign. If doubling an input changes the component choice instead, that input deserves measurement.",
      focus: ["count"],
      set: { peak: 2400, spare: 0 },
      facts: [["2,400 ÷ 210", "≈ 11.4 → 12"]],
    },
  ],
};
