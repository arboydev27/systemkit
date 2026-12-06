import type { CalcScene } from "../../../lib/lesson-stage/method";

// Turn daily actions into peak traffic: a live calculator. 864,000 daily users × 10 actions = 8.64 million requests a
// day, which is 100 a second on average; the peak, a cross-check by the busiest hour, headroom and a burst follow.
const ladder = (...xs: number[]) => xs;

export const estimateTrafficStage: CalcScene = {
  id: "estimate-traffic",
  kind: "calc",
  intro: "A day of requests, turned into the rate a system must survive. Slide any input and every number after it follows.",
  inputs: [
    { id: "dau", label: "Daily active users", value: 864_000, ladder: ladder(10_000, 50_000, 100_000, 250_000, 500_000, 864_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000) },
    { id: "actions", label: "Requests per user", value: 10, ladder: ladder(1, 2, 3, 5, 8, 10, 15, 20, 30, 50, 100) },
    { id: "multiplier", label: "Peak multiplier", value: 5, format: "times", ladder: ladder(1, 1.5, 2, 3, 4, 5, 6, 8, 10, 15, 20) },
    { id: "share", label: "Share in busiest hour", value: 0.2, format: "percent", ladder: ladder(0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.4, 0.5, 0.6) },
    { id: "headroom", label: "Headroom", value: 1.5, format: "times", ladder: ladder(1, 1.25, 1.5, 2, 3) },
    { id: "burst", label: "Requests in a sale’s first minute", value: 1_000_000, ladder: ladder(10_000, 50_000, 100_000, 250_000, 500_000, 1_000_000, 2_000_000, 5_000_000) },
  ],
  rows: [
    { id: "users", op: "", label: "Daily active users", input: "dau", value: (v) => v.dau, unit: "users" },
    { id: "daily", op: "×", label: "Requests per user", input: "actions", value: (v) => v.dau * v.actions, unit: "a day" },
    { id: "average", op: "÷", label: "86,400 seconds", value: (v) => v.daily / 86_400, unit: "/s average" },
    { id: "peak", op: "×", label: "Peak multiplier", input: "multiplier", value: (v) => v.average * v.multiplier, unit: "/s peak" },
    { id: "hour", op: "≈", label: "Busiest hour check", input: "share", value: (v) => (v.daily * v.share) / 3_600, unit: "/s that hour", aside: true },
    { id: "plan", op: "×", label: "Headroom", input: "headroom", value: (v) => v.peak * v.headroom, unit: "/s to plan for", tone: "work" },
    { id: "spike", op: "!", label: "A sale’s first minute", input: "burst", value: (v) => v.burst / 60, unit: "/s that minute", aside: true, tone: (v) => (v.spike > v.plan ? "hot" : undefined) },
  ],
  chart: { kind: "day", average: "average", peak: "peak", capacity: "plan", hour: "hour", burst: "spike", burstAt: 10 },
  steps: [
    {
      title: "Count a day of requests",
      short: "A day’s total",
      text: "Start from people, not accounts: daily active users times what each does. 864,000 active users making 10 requests each send 8.64 million requests a day.",
      focus: ["users", "daily"],
      facts: [["864,000 × 10", "8,640,000 a day"]],
    },
    {
      title: "Divide by the seconds in a day",
      short: "The average",
      text: "Average requests per second is the daily total divided by 86,400. 8.64 million a day is 100 a second. Rounding a day to 100,000 seconds gives a quick mental answer close enough for a first pass.",
      focus: ["average"],
      facts: [["8,640,000 ÷ 86,400", "100/s"], ["Mental: ÷ 100,000", "≈ 86/s"]],
    },
    {
      title: "Size for the busiest period",
      short: "The peak",
      text: "People aren’t spread evenly across the day. A peak-to-average ratio says how much higher the busiest period runs: a fivefold peak turns 100 a second into 500.",
      focus: ["peak"],
      facts: [["100/s × 5", "500/s"]],
    },
    {
      title: "Check it a second way",
      short: "Cross-check",
      text: "Guess differently and compare. If 20% of the day’s requests land in the busiest hour, that hour runs at 1.73 million ÷ 3,600 ≈ 480 a second, which roughly agrees with the fivefold peak.",
      focus: ["hour"],
      facts: [["8.64M × 20% ÷ 3,600", "≈ 480/s"], ["School portal: 60% in an hour", "14× average"]],
    },
    {
      title: "Leave room for a bad day",
      short: "Headroom",
      text: "Size against the peak plus room for a failed instance, growth or uneven load balancing. Here 1.5× turns 500 a second into 750. The cost is idle capacity at 4 a.m.",
      focus: ["plan"],
      changes: ["+ 250/s of headroom", "− capacity that sits idle overnight"],
    },
    {
      title: "Watch a burst break the average",
      short: "A burst",
      text: "Some products break the model. A ticket sale that draws a million requests in its first minute runs at about 16,700 a second, far above a plan built on the daily average.",
      focus: ["spike"],
      facts: [["1,000,000 ÷ 60 s", "≈ 16,700/s"]],
      changes: ["− 22× the plan for one minute"],
    },
  ],
};
