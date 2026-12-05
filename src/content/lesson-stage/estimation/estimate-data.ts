import type { CalcScene } from "../../../lib/lesson-stage/method";

// Budget storage and transfer separately: 200,000 images a day at 4 MB is 800 GB a day, 292 TB a year, 876 TB with
// three copies; 50 million views at 500 KB deliver 25 TB a day (about 2.3 Gbit/s), and a 90% CDN leaves 2.5 TB at origin.
export const estimateDataStage: CalcScene = {
  id: "estimate-data",
  kind: "calc",
  intro: "An image service, budgeted twice: bytes stored, from writes, and bytes delivered, from reads. They grow from different inputs.",
  inputs: [
    { id: "uploads", label: "Images uploaded a day", value: 200_000, ladder: [10_000, 50_000, 100_000, 200_000, 500_000, 1_000_000, 2_000_000] },
    { id: "mb", label: "Average size in MB", value: 4, ladder: [0.1, 0.5, 1, 2, 4, 10, 50, 100] },
    { id: "days", label: "Days kept", value: 365, ladder: [30, 90, 180, 365, 730, 1825] },
    { id: "copies", label: "Copies kept", value: 3, ladder: [1, 2, 3, 5] },
    { id: "views", label: "Views a day", value: 50_000_000, ladder: [1_000_000, 5_000_000, 10_000_000, 50_000_000, 100_000_000, 500_000_000] },
    { id: "kb", label: "KB delivered per view", value: 500, ladder: [50, 100, 250, 500, 1000, 2000] },
    { id: "hit", label: "CDN hit rate", value: 0.9, format: "percent", ladder: [0, 0.5, 0.8, 0.9, 0.95, 0.99] },
  ],
  rows: [
    { id: "ups", op: "", label: "Uploads a day", input: "uploads", value: (v) => v.uploads, unit: "images" },
    { id: "gbDay", op: "×", label: "MB each", input: "mb", value: (v) => (v.uploads * v.mb) / 1000, unit: "GB a day" },
    { id: "logical", op: "×", label: "Days kept", input: "days", value: (v) => (v.gbDay * v.days) / 1000, unit: "TB logical" },
    { id: "physical", op: "×", label: "Copies", input: "copies", value: (v) => v.logical * v.copies, unit: "TB stored", tone: "work" },
    { id: "vw", op: "", label: "Views a day", input: "views", value: (v) => v.views, unit: "views" },
    { id: "delivered", op: "×", label: "KB each", input: "kb", value: (v) => (v.views * v.kb) / 1e9, unit: "TB a day" },
    { id: "gbps", op: "÷", label: "86,400 s, in bits", value: (v) => (v.delivered * 8e12) / 86_400 / 1e9, unit: "Gbit/s average", tone: "work" },
    { id: "origin", op: "×", label: "Misses the CDN", input: "hit", value: (v) => v.delivered * (1 - v.hit), unit: "TB a day at origin", tone: "work" },
  ],
  // two sets: what is stored (from writes, log scale: a day is tiny next to a year) and what moves (from reads)
  chart: {
    kind: "bars",
    unit: "TB",
    bars: [],
    groups: [
      { title: "Stored, in TB (log scale)", unit: "TB", scale: "log", bars: [
        { row: "gbDay", label: "Written a day", per: 0.001 },
        { row: "logical", label: "Kept for the retention" },
        { row: "physical", label: "Stored, every copy", tone: "work" },
      ] },
      { title: "Moved a day, in TB", unit: "TB", bars: [
        { row: "gbDay", label: "Written", per: 0.001 },
        { row: "delivered", label: "Delivered to viewers" },
        { row: "origin", label: "Served by the origin", tone: "work" },
      ], note: { row: "gbps", unit: "Gbit/s on average" } },
    ],
  },
  steps: [
    {
      title: "Storage follows writes",
      short: "Writes",
      text: "Logical storage starts from new items a day times their size. 200,000 images a day at an average of 4 MB is about 800 GB of new data each day, in decimal units.",
      focus: ["ups", "gbDay"],
      facts: [["200,000 × 4 MB", "800 GB a day"]],
    },
    {
      title: "Keep it for its retention",
      short: "Retention",
      text: "Multiply by how long it is kept. A year of 800 GB days is about 292 TB. Retention is a strong lever: moving old data to a colder tier lowers cost without touching the write path.",
      focus: ["logical"],
      facts: [["800 GB × 365", "292 TB"]],
    },
    {
      title: "Count every physical copy",
      short: "Copies",
      text: "What you pay for also includes replicas, renditions, indexes and backups. A system keeping three copies, as HDFS does by default, turns 292 TB into 876 TB.",
      focus: ["physical"],
      facts: [["292 TB × 3", "876 TB"]],
    },
    {
      title: "Delivery follows reads",
      short: "Delivery",
      text: "Transfer is a separate budget: views times bytes per view. 50 million views a day at 500 KB each deliver 25 TB a day, thirty times what is written.",
      focus: ["vw", "delivered"],
      facts: [["50,000,000 × 500 KB", "25 TB a day"]],
    },
    {
      title: "Links are sold in bits",
      short: "Bits a second",
      text: "Convert to the unit a network link is sold in: 25 TB × 8 ÷ 86,400 seconds is about 2.3 gigabits a second on average, and around 12 at a fivefold peak.",
      focus: ["gbps"],
      facts: [["25 TB × 8 ÷ 86,400", "≈ 2.3 Gbit/s"], ["At a 5× peak", "≈ 12 Gbit/s"]],
    },
    {
      title: "Let a CDN take the repeats",
      short: "A CDN",
      text: "A popular image is stored once but fetched millions of times. With a 90% CDN hit rate the origin serves 2.5 TB a day, while total delivery stays at 25 TB.",
      focus: ["origin"],
      changes: ["− 22.5 TB a day off the origin", "~ total delivery unchanged"],
    },
  ],
};
