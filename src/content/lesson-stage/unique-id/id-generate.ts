import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Generate safely within one millisecond": one Worker (dc 3 · machine 7) reads its Clock and its Sequence for
// every call from the App server. At millisecond 1,000 it has issued sequence 4,094; the next call takes 4,095, the
// last value; the call after finds all 4,096 used, must not wrap to 0 (that repeats 1000·0), waits under 1 ms for
// 1,001 and takes sequence 0. At 25,000 IDs/s across a fleet, about 25 per ms of 4,096, exhaustion is rare. Two
// threads in ms 1,002 get 7 and 8, one pair per call. A restart within 1,002 waits past it and issues 1003·0. Last,
// quiet traffic leaves sequence mostly 0: Shard 0 and Shard 1 by ID mod 2 (nearly every row on Shard 0) or by
// hash(ID) mod 2 (about half each). IDs are written millisecond·sequence ("1000·4095") in labels.
// The worker's sources stand to its left (Clock above, Sequence below; lanes ±1.2 as in id-layout, so the Sequence's
// pill keeps clear of the Worker's tag) and the ID leaves to the right. The Clock and Sequence pills hold the state.
export const idGenerateStage: StageScene = {
  id: "id-generate",
  intro: "Watch one Worker spend the last sequence value of a millisecond, wait for the next, then stay unique across threads and a restart.",
  metrics: [
    { id: "ms", label: "Millisecond" },
    { id: "seq", label: "Sequence" },
    { id: "wait", label: "Waited" },
  ],
  nodes: [
    { id: "clock", role: "clock", label: "Clock", detail: "milliseconds", at: [0, -1.2] },
    { id: "seq", role: "counter", label: "Sequence", detail: "12 bits, per ms", at: [0, 1.2] },
    { id: "worker", role: "idgen", label: "Worker", detail: "dc 3 · machine 7", at: [1, 0] },
    { id: "app", role: "web", label: "App server", detail: "asks for IDs", at: [2, 0] },
    { id: "s0", role: "database", label: "Shard 0", detail: "ID mod 2 = 0", at: [3, -1], appear: 6 },
    { id: "s1", role: "database", label: "Shard 1", detail: "ID mod 2 = 1", at: [3, 1], appear: 6 },
  ],
  links: [
    { from: "clock", to: "worker" },
    { from: "seq", to: "worker" },
    { from: "worker", to: "app" },
    { from: "app", to: "s0" },
    { from: "app", to: "s1" },
  ],
  steps: [
    {
      title: "Same millisecond, next sequence",
      short: "Next sequence",
      text: "The Worker keeps its last millisecond and sequence in memory: millisecond 1,000, sequence 4,094. The App server asks for an ID. The Clock still reads 1,000, so the Sequence goes up by one to 4,095, the last value.",
      facts: [["Same millisecond", "sequence + 1"], ["New millisecond", "sequence back to 0"], ["This ID", "1000·4095"]],
      metrics: { ms: 1000, seq: 4095, wait: { n: 0, unit: " ms" } },
      changes: ["~ Sequence 4,094 → 4,095", "+ ID 1000·4095"],
      events: [
        { type: "state", node: "clock", light: "on", readout: "1,000" },
        { type: "state", node: "seq", light: "on", readout: "4,094", with: true },
        { type: "packet", path: ["app", "worker"], label: "next ID" },
        { type: "state", node: "worker", light: "on" },
        { type: "state", node: "seq", light: "work", readout: "4,095", with: true },
        { type: "note", node: "seq", text: "last value", with: true },
        { type: "packet", path: ["clock", "worker"], label: "1,000", with: true },
        { type: "packet", path: ["seq", "worker"], label: "4,095", with: true },
        { type: "state", node: "worker", light: "work" },
        { type: "packet", path: ["worker", "app"], label: "ID 1000·4095", kind: "response", with: true },
        { type: "note", node: "app", text: "got 1000·4095", tone: "work" },
      ],
    },
    {
      title: "All 4,096 values are spent",
      short: "Range spent",
      text: "The next call finds the Clock still at 1,000 and all 4,096 sequence values used. Wrapping to 0 would repeat millisecond 1,000, sequence 0, an ID already issued. So the Worker waits for the next millisecond, or rejects with a defined “slow down” error.",
      facts: [["Used", "0 to 4,095, all 4,096"], ["Wrap to 0", "repeats 1000·0"], ["Or reject", "a “slow down” error"]],
      metrics: { seq: { n: 4096, unit: " used", tone: "hot" } },
      changes: ["~ All 4,096 values used", "+ Never wrap to 0"],
      events: [
        { type: "state", nodes: ["worker", "seq"], light: "on" },
        { type: "packet", path: ["app", "worker"], label: "next ID" },
        { type: "packet", path: ["clock", "worker"], label: "still 1,000" },
        { type: "state", node: "seq", light: "hot", readout: "4,096 used", tone: "hot", with: true },
        { type: "state", node: "worker", light: "on" },
        { type: "note", node: "worker", text: "no wrap to 0", with: true },
      ],
    },
    {
      title: "Wait for 1,001, then take 0",
      short: "Wait, reset",
      text: "The Worker spins until the Clock reads 1,001. A new millisecond resets the Sequence to 0, so the call gets millisecond 1,001, sequence 0. The wait is under a millisecond, so waiting usually beats failing.",
      facts: [["Waited", "under 1 ms"], ["This ID", "1001·0"]],
      metrics: { ms: 1001, seq: 0, wait: "< 1 ms" },
      changes: ["~ Clock 1,000 → 1,001", "~ Sequence back to 0", "+ ID 1001·0"],
      events: [
        { type: "note", node: "worker", text: "waits < 1 ms for 1,001" },
        { type: "pause", ms: 700 },
        { type: "state", node: "clock", light: "work", readout: "1,001", opts: { level: 0.2 } },
        { type: "state", node: "seq", light: "work", readout: "0", tone: "", with: true },
        { type: "note", node: "seq", text: "reset to 0", tone: "work", with: true },
        { type: "packet", path: ["clock", "worker"], label: "1,001" },
        { type: "packet", path: ["seq", "worker"], label: "0", with: true },
        { type: "state", node: "worker", light: "work" },
        { type: "packet", path: ["worker", "app"], label: "ID 1001·0", kind: "response", with: true },
        { type: "note", node: "app", text: "got 1001·0", tone: "work" },
      ],
    },
    {
      title: "At fleet rates, exhaustion is rare",
      short: "Rarely spent",
      text: "At 25,000 IDs a second shared across a fleet, the average is 25 per millisecond, far below 4,096, so a Worker rarely runs out. Count exhaustions anyway: a rising count suggests traffic has concentrated on too few workers.",
      facts: [["Fleet", "25,000 IDs/s"], ["Per ms", "about 25 of 4,096"], ["Rising count", "too few workers"]],
      metrics: { seq: "about 25/ms", wait: "rarely" },
      changes: ["+ Fleet at 25,000 IDs/s", "~ About 25 of 4,096 per ms"],
      events: [
        { type: "state", node: "clock", light: "on", readout: "" },
        { type: "state", node: "seq", light: "on", readout: "25 of 4,096", with: true },
        { type: "state", node: "worker", light: "work", with: true },
        { type: "stream", every: 300, routes: [{ path: ["clock", "worker", "app"], kind: "work" }, { path: ["seq", "worker", "app"], kind: "work" }] },
        { type: "note", node: "worker", text: "exhaustion: rare", tone: "work", with: true },
      ],
    },
    {
      title: "Two threads never share a pair",
      short: "Two threads",
      text: "In millisecond 1,002, two App server threads ask at once. A lock, an atomic step or a single generator loop hands out one pair per call: one thread gets millisecond 1,002, sequence 7, the other sequence 8. Unguarded, both could take sequence 7.",
      facts: [["Thread 1", "1002·7"], ["Thread 2", "1002·8"], ["Guard", "lock, atomic step, loop"]],
      metrics: { ms: 1002, seq: 8, wait: { n: 0, unit: " ms" } },
      changes: ["+ Two threads in 1,002", "+ One pair per call", "+ IDs 1002·7 and 1002·8"],
      events: [
        { type: "state", node: "clock", light: "on", readout: "1,002", opts: { level: 0.23 } },
        { type: "state", node: "seq", light: "on", readout: "6", with: true },
        { type: "state", node: "worker", light: "on", with: true },
        { type: "packet", path: ["app", "worker"], label: "2 threads" },
        // one pair at a time: the Sequence steps 7, then 8, and one reply carries both (two replies on one cable
        // would stack under reduced motion and hide each other). Short labels keep the resting pair clear of the
        // Worker's drum on a wide screen; the App server's note carries the two IDs
        { type: "note", node: "worker", text: "lock: one pair per call" },
        { type: "state", node: "seq", light: "work", readout: "7", with: true },
        { type: "pause", ms: 450 },
        { type: "state", node: "seq", readout: "8" },
        { type: "state", node: "worker", light: "work" },
        { type: "packet", path: ["worker", "app"], label: "2 IDs", kind: "response", with: true },
        { type: "note", node: "app", text: "got 1002·7 and 1002·8", tone: "work" },
      ],
    },
    {
      title: "A restart waits past its last millisecond",
      short: "Safe restart",
      text: "The Worker restarts within millisecond 1,002 under the same worker ID. Starting again at sequence 0 would repeat millisecond 1,002, sequence 0. So it waits past 1,002 and issues millisecond 1,003, sequence 0. Keeping the last-issued time, or leasing a new worker ID, also works.",
      facts: [["Risk", "1002·0 again"], ["Fix", "wait past 1,002"], ["Or", "a new worker ID"]],
      metrics: { ms: 1003, seq: 0, wait: "< 1 ms" },
      changes: ["~ Worker restarted in 1,002", "~ Waited past 1,002", "+ ID 1003·0"],
      events: [
        { type: "state", node: "clock", light: "on", readout: "1,002" },
        { type: "state", node: "seq", light: "on", readout: "8", with: true },
        { type: "state", node: "worker", down: true, with: true },
        { type: "pause", ms: 500 },
        { type: "state", node: "worker", down: false, light: "on" },
        { type: "state", node: "seq", light: "idle", readout: "", with: true },
        { type: "note", node: "worker", text: "restarted in 1,002", with: true },
        { type: "pause", ms: 700 },
        { type: "state", node: "clock", light: "work", readout: "1,003", opts: { level: 0.26 } },
        { type: "state", node: "seq", light: "work", readout: "0", with: true },
        { type: "packet", path: ["clock", "worker"], label: "1,003" },
        { type: "packet", path: ["seq", "worker"], label: "0", with: true },
        { type: "state", node: "worker", light: "work" },
        { type: "packet", path: ["worker", "app"], label: "ID 1003·0", kind: "response", with: true },
        { type: "note", node: "app", text: "got 1003·0", tone: "work" },
      ],
    },
    {
      title: "Quiet traffic leaves the low bits at 0",
      short: "Shard by hash",
      text: "At low traffic most IDs carry sequence 0, so their low bits barely vary. Pick ID mod 2: nearly every row lands on Shard 0. Pick hash(ID) mod 2: rows split about evenly between Shard 0 and Shard 1. Hash the ID first.",
      facts: [["Quiet traffic", "sequence mostly 0"], ["ID mod 2", "nearly all to Shard 0"], ["Fix", "hash the ID first"]],
      metrics: { seq: "mostly 0", wait: { n: 0, unit: " ms" } },
      changes: ["− Clock", "− Sequence", "+ Shard 0 and Shard 1", "+ A choice: ID mod 2 or hash"],
      events: [
        { type: "hide", nodes: ["clock", "seq"] },
        { type: "show", nodes: ["s0", "s1"], with: true },
        { type: "state", nodes: ["worker", "app"], light: "on", with: true },
        { type: "note", node: "worker", text: "sequence mostly 0", with: true },
      ],
      control: {
        label: "Shard by",
        options: [
          {
            label: "ID mod 2",
            events: [
              { type: "state", node: "s0", light: "hot", readout: "nearly all", tone: "hot", meter: 0.9, detail: "ID mod 2 = 0" },
              { type: "state", node: "s1", light: "idle", readout: "almost none", tone: "", meter: 0.05, detail: "ID mod 2 = 1", with: true },
              { type: "note", node: "app", text: "shards by ID mod 2", with: true },
              { type: "stream", every: 360, routes: [{ path: ["worker", "app", "s0"], kind: "hot" }] },
            ],
          },
          {
            label: "hash(ID) mod 2",
            events: [
              { type: "state", nodes: ["s0", "s1"], light: "work", readout: "about half", tone: "", meter: 0.45 },
              { type: "state", node: "s0", detail: "hash(ID) mod 2 = 0", with: true },
              { type: "state", node: "s1", detail: "hash(ID) mod 2 = 1", with: true },
              { type: "note", node: "app", text: "hashes the ID first", tone: "work", with: true },
              { type: "stream", every: 360, routes: [{ path: ["worker", "app", "s0"], kind: "work" }, { path: ["worker", "app", "s1"], kind: "work" }] },
            ],
          },
        ],
      },
    },
  ],
};
