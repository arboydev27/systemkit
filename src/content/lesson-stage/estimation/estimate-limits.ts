import type { CalcScene } from "../../../lib/lesson-stage/method";

// Give latency and availability a budget: one request's 200 ms split across a round trip, app work and data access;
// ten backend calls make a slow one likely; 99.9% a month is 43.2 minutes.
export const estimateLimitsStage: CalcScene = {
  id: "estimate-limits",
  kind: "calc",
  intro: "A 200 ms target and a 99.9% uptime goal, turned into budgets a design can be checked against.",
  inputs: [
    { id: "target", label: "Response target in ms", value: 200, ladder: [100, 150, 200, 300, 500, 1000] },
    { id: "rtt", label: "Network round trip in ms", value: 100, ladder: [0.5, 5, 50, 100, 150, 200] },
    { id: "app", label: "Application work in ms", value: 30, ladder: [5, 10, 20, 30, 50, 100] },
    { id: "data", label: "Data access in ms", value: 50, ladder: [0.1, 1, 10, 50, 100, 180, 300] },
    { id: "calls", label: "Backend calls per page", value: 10, ladder: [1, 2, 5, 10, 20, 50] },
    { id: "avail", label: "Availability target", value: 0.999, format: "percent", ladder: [0.99, 0.995, 0.999, 0.9995, 0.9999, 0.99999] },
  ],
  rows: [
    { id: "goal", op: "", label: "Response target", input: "target", value: (v) => v.target, unit: "ms" },
    { id: "net", op: "+", label: "Round trip", input: "rtt", value: (v) => v.rtt, unit: "ms" },
    { id: "work", op: "+", label: "Application", input: "app", value: (v) => v.app, unit: "ms" },
    { id: "store", op: "+", label: "Data access", input: "data", value: (v) => v.data, unit: "ms" },
    { id: "spent", op: "=", label: "One request", value: (v) => v.rtt + v.app + v.data, unit: "ms", tone: (v) => (v.spent > v.target ? "hot" : "work") },
    { id: "slow", op: "≈", label: "Calls per page", input: "calls", value: (v) => 1 - Math.pow(0.99, v.calls), unit: "chance of a slow one", format: "percent", aside: true },
    { id: "down", op: "", label: "Uptime", input: "avail", value: (v) => (1 - v.avail) * 30 * 24 * 60, unit: "min down a month", tone: "work" },
  ],
  chart: {
    kind: "bars",
    unit: "ms",
    stacked: true,
    bars: [
      { row: "net", label: "Round trip" },
      { row: "work", label: "App" },
      { row: "store", label: "Data" },
    ],
    limit: { row: "goal", label: "target" },
  },
  steps: [
    {
      title: "A target is a budget",
      short: "The budget",
      text: "A response-time target is a budget shared by network travel, application work, data access and serialization. Start from the target, then see what each part of one request spends.",
      focus: ["goal", "spent"],
    },
    {
      title: "Spend it on distance first",
      short: "Round trip",
      text: "A round trip within one data center takes about 0.5 ms; between continents, 100 to 200 ms. One intercontinental round trip can use most of a 200 ms target before any work is done.",
      focus: ["net"],
      facts: [["Same data center", "≈ 0.5 ms"], ["Between continents", "100–200 ms"]],
    },
    {
      title: "Leave room for the work",
      short: "The work",
      text: "Memory reads take about 100 ns and SSD reads about 100 µs; the database query is usually what grows. Push data access to 180 ms and this request overshoots its target.",
      focus: ["work", "store"],
      facts: [["Memory read", "≈ 100 ns"], ["SSD read", "≈ 100 µs"]],
    },
    {
      title: "Percentiles don’t add",
      short: "Percentiles",
      text: "Targets use percentiles: a p95 of 180 ms means 95% finish within it. Slow parts rarely line up, so measure the whole request. And a page waiting on ten calls has about a 10% chance one lands in its slowest 1%.",
      focus: ["slow"],
      facts: [["1 − 0.99¹⁰", "≈ 9.6%"]],
    },
    {
      title: "Turn nines into minutes",
      short: "Nines",
      text: "Availability needs a window. At 99.9% over a 30-day month the allowance is 43.2 minutes; at 99.99%, 4.3. Each extra nine costs more, so a back-office tool rarely needs checkout’s target.",
      focus: ["down"],
      facts: [["0.1% × 30 × 24 × 60", "43.2 min"], ["99.99%", "4.3 min"]],
    },
  ],
};
