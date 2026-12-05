import type { CalcScene } from "../../../lib/lesson-stage/method";

// Start with user behavior: 5 million accounts, 20% active (1 million DAU), 10 feed opens each (10 million a day),
// 5% posting once (50,000 writes, 200 to 1), and the fivefold inflation of treating every account as active.
export const estimateWorkloadStage: CalcScene = {
  id: "estimate-workload",
  kind: "calc",
  intro: "Five million accounts, turned into a day of real work. Slide any assumption and the workload follows.",
  inputs: [
    { id: "accounts", label: "Registered accounts", value: 5_000_000, ladder: [100_000, 500_000, 1_000_000, 2_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000] },
    { id: "active", label: "Active on a typical day", value: 0.2, format: "percent", ladder: [0.02, 0.05, 0.1, 0.2, 0.3, 0.5, 1] },
    { id: "opens", label: "Feed opens per active user", value: 10, ladder: [1, 2, 5, 10, 20, 50] },
    { id: "posters", label: "Active users who post once", value: 0.05, format: "percent", ladder: [0.01, 0.02, 0.05, 0.1, 0.2, 0.5] },
  ],
  rows: [
    { id: "acct", op: "", label: "Registered accounts", input: "accounts", value: (v) => v.accounts, unit: "accounts" },
    { id: "dau", op: "×", label: "Active today", input: "active", value: (v) => v.accounts * v.active, unit: "daily users" },
    { id: "reads", op: "×", label: "Feed opens each", input: "opens", value: (v) => v.dau * v.opens, unit: "opens a day" },
    { id: "writes", op: "×", label: "Users who post", input: "posters", value: (v) => v.dau * v.posters, unit: "posts a day", aside: true },
    { id: "ratio", op: "=", label: "Reads per write", value: (v) => v.reads / v.writes, unit: "to 1", tone: "work" },
    { id: "inflated", op: "!", label: "All accounts active", value: (v) => v.accounts * v.opens, unit: "opens a day", aside: true, tone: (v) => (v.inflated > v.reads * 1.5 ? "hot" : undefined) },
  ],
  chart: {
    kind: "bars",
    unit: "",
    title: "To scale",
    bars: [
      { row: "acct", label: "Registered accounts" },
      { row: "dau", label: "Active today" },
      { row: "reads", label: "Feed opens a day", tone: "work" },
      { row: "writes", label: "Posts a day" },
      { row: "inflated", label: "Opens if all were active", tone: "hot" },
    ],
  },
  steps: [
    {
      title: "Count people who show up today",
      short: "Active users",
      text: "Registered accounts can’t tell you how many requests arrive today, because many are dormant. Five million accounts with 20% active on a typical day is one million daily active users.",
      focus: ["acct", "dau"],
      facts: [["5,000,000 × 20%", "1,000,000 DAU"]],
    },
    {
      title: "Multiply by what each one does",
      short: "Actions",
      text: "Each active user opens the feed ten times, so one million daily users make ten million feed opens a day. Keep the assumption beside its unit so someone can challenge it.",
      focus: ["reads"],
      facts: [["1,000,000 × 10", "10,000,000 opens"]],
    },
    {
      title: "Separate reads from writes",
      short: "Reads vs writes",
      text: "If 5% of active users post once, that is 50,000 writes a day against ten million reads: 200 to 1. The two paths stress different parts of the system.",
      focus: ["writes", "ratio"],
      facts: [["1,000,000 × 5%", "50,000 posts"], ["10,000,000 ÷ 50,000", "200 : 1"]],
    },
    {
      title: "See what dormant accounts cost",
      short: "The trap",
      text: "Using all five million accounts as daily users inflates the estimate fivefold, to 50 million opens a day, and might push the team toward infrastructure it doesn’t need.",
      focus: ["inflated"],
      changes: ["− 5× the work the product really sees"],
    },
    {
      title: "Measure once it runs",
      short: "Measure",
      text: "Spend minutes, not days: you need the order of magnitude. Once the system runs, access logs and Postgres’s pg_stat_statements replace guesses, and a payroll tool used twice a month is better modeled by its busiest day.",
      focus: [],
      changes: ["~ guesses give way to measurements"],
    },
  ],
};
