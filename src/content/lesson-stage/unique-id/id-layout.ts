import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Budget the 64 bits": the example Snowflake-style layout told as composition. The Clock (41 bits of ms since
// the start of 2024), the Worker (5 data-center + 5 machine bits, dc 3 · machine 7) and the Sequence (12 bits) share
// 64 bits with one sign bit: 1 + 41 + 5 + 5 + 12. 41 bits span about 69.7 years (from 1970 to 2039, from 2024 to 2093);
// 32 × 32 workers; 4,096 values per ms. Millisecond 1,000, dc 3, machine 7, sequence 5 shift into
// (1000 << 22) | (3 << 17) | (7 << 12) | 5 = 4,194,725,893, a positive key in the Orders DB. One worker can issue
// 4,096,000 IDs/s against the 25,000/s the system needs. Last, a control spends the budget as 41 · 12 or 43 · 10
// (1,024 per ms, about 279 years). Lifespans are strings: metric numbers round to whole numbers.
// The worker's sources stand to its left (Clock above, Sequence below) and the ID leaves to the right. Their lanes are
// ±1.2, not ±1: at ±1 a wide screen puts the Sequence's pill under the Worker's tag once the Orders DB is on stage.
// Step 4 gives Clock and Sequence no pills (the packets and facts carry 1,000 and 5): that keeps 375 names at 10 px,
// and it clears step 3's pills before it shows the Orders DB. Step 5 puts the Worker's rate in a note, not a readout:
// played on from step 4 the camera keeps that step's framing, where a right-hand pill runs into the Orders DB.
export const idLayoutStage: StageScene = {
  id: "id-layout",
  intro: "Watch one Worker split 64 bits among time, identity and sequence, then shift four fields into one ID.",
  metrics: [
    { id: "bits", label: "Bits" },
    { id: "life", label: "Lifespan" },
    { id: "rate", label: "Per worker" },
  ],
  nodes: [
    { id: "clock", role: "clock", label: "Clock", detail: "ms since 2024", at: [0, -1.2] },
    { id: "seq", role: "counter", label: "Sequence", detail: "12 bits, per ms", at: [0, 1.2] },
    { id: "worker", role: "idgen", label: "Worker", detail: "dc 3 · machine 7", at: [1, 0] },
    { id: "db", role: "database", label: "Orders DB", detail: "signed 64-bit key", at: [2, 0], appear: 3 },
  ],
  links: [
    { from: "clock", to: "worker" },
    { from: "seq", to: "worker" },
    { from: "worker", to: "db" },
  ],
  steps: [
    {
      title: "Five fields share 64 bits",
      short: "Five fields",
      text: "One example layout splits 64 bits into five fields, always in this order: 1 sign bit, 41 bits of time from the Clock, 5 data-center and 5 machine bits naming the Worker, and 12 bits of Sequence. Together they fill exactly 64.",
      facts: [["Sign, time", "1 + 41 bits"], ["Data center, machine", "5 + 5 bits"], ["Sequence", "12 bits"]],
      metrics: { bits: { n: 64, unit: " of 64" } },
      changes: ["+ Sign: 1 bit", "+ Time: 41 bits", "+ Worker: 5 + 5 bits", "+ Sequence: 12 bits"],
      events: [
        { type: "state", node: "clock", light: "on", readout: "41 bits" },
        { type: "state", node: "seq", light: "on", readout: "12 bits", with: true },
        { type: "state", node: "worker", light: "on", readout: "5 + 5 bits" },
        { type: "note", node: "worker", text: "1 + 41 + 5 + 5 + 12 = 64", with: true },
      ],
    },
    {
      title: "41 bits count ms from your own epoch",
      short: "Epoch",
      text: "The Clock counts milliseconds since a custom epoch, a start date you choose in place of 1970. 41 bits span about 69.7 years: from 1970 they run out in 2039; from the start of 2024 they last until 2093. Record the epoch permanently, because decoding old IDs depends on it.",
      focus: ["clock"],
      frame: ["clock", "seq", "worker"],
      facts: [["From 1970", "runs out in 2039"], ["From 2024", "lasts until 2093"]],
      metrics: { life: "69.7 years" },
      changes: ["+ Epoch: start of 2024", "~ Lasts until 2093, not 2039"],
      events: [
        { type: "state", node: "clock", light: "work", opts: { level: 0.25 } },
        { type: "note", node: "clock", text: "epoch: 2024", tone: "work", with: true },
      ],
    },
    {
      title: "The rest is identity and sequence",
      short: "Worker, sequence",
      text: "5 data-center bits give 32 values, and 5 machine bits give 32 within each: 32 × 32 workers, and this Worker is data center 3, machine 7. The Sequence’s 12 bits give 4,096 values per millisecond per worker.",
      focus: ["worker", "seq"],
      frame: ["clock", "seq", "worker"],
      facts: [["Workers", "32 × 32 = 1,024"], ["This worker", "dc 3 · machine 7"], ["Sequence", "4,096 per ms"]],
      metrics: { rate: { n: 4096, unit: "/ms" } },
      changes: ["+ 32 × 32 workers", "+ 4,096 values per ms"],
      events: [
        { type: "state", node: "clock", light: "on" },
        { type: "state", node: "worker", light: "work", readout: "32 × 32 workers" },
        { type: "note", node: "worker", text: "data center 3, machine 7", tone: "work", with: true },
        { type: "state", node: "seq", light: "work", readout: "4,096 per ms" },
      ],
    },
    {
      title: "Shift each field into place",
      short: "Compose",
      text: "Millisecond 1,000 shifts into the high bits (1000 << 22), then data center 3 and machine 7 (3 << 17, 7 << 12), then sequence 5. OR them together: 4,194,725,893. The sign bit stays 0, so the Orders DB’s signed 64-bit key stores a positive number.",
      facts: [["Fields", "1,000 · 3 · 7 · 5"], ["ID", "4,194,725,893"], ["Sign bit", "0: positive"]],
      changes: ["+ Orders DB", "+ ID 4,194,725,893", "~ Sign bit kept 0"],
      events: [
        { type: "state", node: "clock", light: "on", readout: "" },
        { type: "state", node: "seq", light: "on", readout: "", with: true },
        { type: "state", node: "worker", light: "on", readout: "", with: true },
        { type: "show", nodes: ["db"] },
        { type: "packet", path: ["clock", "worker"], label: "1000 << 22" },
        { type: "packet", path: ["seq", "worker"], label: "5", with: true },
        { type: "state", node: "worker", light: "work" },
        { type: "note", node: "worker", text: "3 << 17 | 7 << 12", tone: "work", with: true },
        { type: "packet", path: ["worker", "db"], label: "4,194,725,893", kind: "work" },
        { type: "state", node: "db", light: "work", readout: "4,194,725,893" },
        { type: "note", node: "db", text: "sign bit 0: positive", with: true },
      ],
    },
    {
      title: "Far more than 25,000 a second",
      short: "Headroom",
      text: "4,096 values per millisecond let one Worker issue up to 4,096,000 IDs a second, far more than a 25,000-per-second system needs. Real infrastructure may not deliver that figure anyway.",
      facts: [["One worker", "up to 4,096,000 IDs/s"], ["System needs", "25,000 IDs/s"]],
      metrics: { rate: { n: 4096000, unit: "/s" } },
      changes: ["~ Up to 4,096,000 IDs/s", "+ Needed: 25,000 IDs/s"],
      events: [
        { type: "state", nodes: ["clock", "seq", "db"], readout: "" },
        { type: "state", node: "worker", light: "work", readout: "", with: true },
        { type: "stream", every: 220, routes: [{ path: ["clock", "worker", "db"], kind: "work" }, { path: ["seq", "worker", "db"], kind: "work" }] },
        { type: "note", node: "worker", text: "up to 4,096,000/s", tone: "work", with: true },
        { type: "note", node: "db", text: "system needs 25,000/s", with: true },
      ],
    },
    {
      title: "Spend the budget another way",
      short: "Another budget",
      text: "The widths are a budget: 41 · 12 gives 4,096 values per millisecond for about 69.7 years. Try 43 · 10: moving 2 bits from sequence to time leaves 1,024 per millisecond for about 279 years. Never change a layout silently if IDs from two schemes share a namespace.",
      facts: [["Twitter’s Snowflake", "41 · 10 · 12 bits"], ["Discord", "42-bit time from 2015"]],
      changes: ["+ A choice: 41 · 12 or 43 · 10", "~ 43 · 10: 1,024/ms, about 279 years"],
      events: [],
      control: {
        label: "Time · sequence",
        options: [
          {
            label: "41 · 12",
            metrics: { rate: { n: 4096, unit: "/ms" }, life: "69.7 years" },
            events: [
              { type: "state", nodes: ["clock", "seq", "worker"], light: "on" },
              { type: "state", node: "db", light: "on", readout: "", with: true },
              { type: "state", node: "clock", readout: "41 bits", with: true },
              { type: "state", node: "seq", readout: "12 bits", detail: "12 bits, per ms", with: true },
              { type: "state", node: "worker", readout: "", with: true },
              { type: "note", node: "worker", text: "1 + 41 + 5 + 5 + 12 = 64", with: true },
            ],
          },
          {
            label: "43 · 10",
            metrics: { rate: { n: 1024, unit: "/ms" }, life: "about 279 years" },
            events: [
              { type: "state", nodes: ["clock", "seq", "worker"], light: "on" },
              { type: "state", node: "db", light: "on", readout: "", with: true },
              { type: "state", node: "clock", light: "work", readout: "43 bits", with: true },
              { type: "state", node: "seq", light: "work", readout: "10 bits", detail: "10 bits, per ms", with: true },
              { type: "state", node: "worker", readout: "", with: true },
              { type: "note", node: "worker", text: "1 + 43 + 5 + 5 + 10 = 64", tone: "work", with: true },
              { type: "note", node: "db", text: "also holds 41 · 12 IDs", with: true },
            ],
          },
        ],
      },
    },
  ],
};
