import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Handle clocks that move backward": a timeline whose rails run in real time (no ticks: the axis is real time,
// and the Clock's readings live in its marks), so the readings 104, 105, then 104 again read as a step back against
// forward time. Lifelines Clock (Worker A's), Worker A, App server, Worker B, so every message goes between neighbours.
// Worker A issues IDs in ms 104 and 105 (last issued T = 105); NTP steps the Clock back 1 ms to 104; asked for an ID,
// Worker A finds 104 < 105 (issuing could repeat any ID from 104) and pauses until the Clock reads 106, then issues at
// 106. Replayed with a 20-second step: a pause would stall every caller 20 s, so Worker A stops and alerts (as Twitter's
// Snowflake refused until the clock passed its last issued time), and the App server turns to Worker B: the cost is
// availability. Replayed across regions: Worker A's region 1 runs 40 ms ahead, so R1, created at T = 200, is stamped
// 240, while R2, created in region 2 at T = 210, is stamped 210 and sorts first. The chips follow Worker A: its last
// issued millisecond, what its Clock reads and whether it issues. The Clock's minute hand moves back with each step back.
// States run before the step's marks and messages, never `with` one (the engine would undo them when it finished).
// Marks on one rail sit a beat apart (dur 1): half a beat lets a phone push their labels past each other, which put
// "IDs at 105" above "IDs at 104" and R2 above R1. So the step back is one mark, "NTP: back to 104", and in step 1
// Worker A's issuing is a span beside the Clock's marks: marks or messages there pushed one another's labels out of
// order on a phone. Worker A's spans then read issuing (blue), pauses (dashed), stopped (orange). Step 7's marks sit
// a beat and a half apart, so on a 375 phone R2's flag can't climb above R1's; "104 < last 105" holds the clock a beat
// and a half too, so its flag stays above "reads 105". Runs: steps 1–4 8 beats, 5–6 4.5, 7 5.5. Step 7 follows a
// rewind, so its items come 160 ms apart (the default is 320) and it plays in about 6 s.
export const idClockStage: StageScene = {
  id: "id-clock",
  layout: "timeline",
  timeline: {},
  intro: "Watch Worker A’s clock step back behind the last ID it issued, then see what a small step, a 20-second step and a clock 40 ms ahead each cost.",
  metrics: [
    { id: "last", label: "Last issued" },
    { id: "reads", label: "Clock reads" },
    { id: "a", label: "Worker A" },
  ],
  nodes: [
    { id: "clock", role: "clock", label: "Clock", detail: "Worker A’s clock", at: [0, 0] },
    { id: "a", role: "idgen", label: "Worker A", detail: "issues IDs", at: [1, 0] },
    { id: "app", role: "web", label: "App server", detail: "asks for IDs", at: [2, 0] },
    { id: "b", role: "idgen", label: "Worker B", detail: "another worker", at: [3, 0], appear: 5 },
  ],
  links: [],
  steps: [
    {
      title: "Worker A issues in ms 104 and 105",
      short: "Two milliseconds",
      text: "Worker A takes each ID’s time from its Clock. It issues IDs in millisecond 104, then 105, and remembers 105 as its last issued millisecond. Real time runs along the lines.",
      metrics: { last: 105, reads: 105, a: "issuing" },
      facts: [["Issued", "in ms 104 and 105"], ["Last issued", "T = 105"]],
      changes: ["+ IDs at 104", "+ IDs at 105", "+ Last issued 105"],
      events: [
        { type: "state", node: "clock", light: "on", opts: { level: 0.1 } },
        { type: "state", node: "a", light: "work", with: true },
        { type: "span", id: "issue", node: "a", label: "issues IDs", tone: "work" },
        { type: "mark", node: "clock", text: "reads 104", dur: 1, with: true },
        { type: "state", node: "clock", opts: { level: 0.18 } },
        { type: "mark", node: "clock", text: "reads 105", dur: 1 },
        { type: "span", id: "issue", end: true },
      ],
    },
    {
      title: "NTP steps the clock back to 104",
      short: "Clock steps back",
      text: "A wall clock can be adjusted. NTP, which aligns machines with time servers, steps the Clock back 1 ms, so it reads 104 again. A virtual machine’s clock can jump the same way after a migration.",
      metrics: { reads: { n: 104, tone: "hot" } },
      facts: [["Clock reads", "T = 104"], ["Last issued", "T = 105"], ["Steps it back", "NTP, a VM migration"]],
      focus: ["clock", "a"],
      changes: ["+ NTP steps back 1 ms", "~ Clock reads 104"],
      events: [
        { type: "state", node: "clock", light: "hot", opts: { level: 0.1 } },
        { type: "mark", node: "clock", text: "NTP: back to 104", tone: "hot", dur: 1 },
      ],
    },
    {
      title: "104 is behind the last ID, 105",
      short: "Behind last ID",
      text: "The App server asks for an ID. The Clock reads 104, less than the last issued 105. Issuing now could repeat any ID from millisecond 104, and new IDs would sort before older ones, so Worker A doesn’t.",
      metrics: { a: "won’t issue" },
      facts: [["Could repeat", "any ID from ms 104"], ["Would sort", "before IDs from 105"]],
      changes: ["+ App server asks for an ID", "~ 104 < last 105", "~ Worker A won’t issue"],
      events: [
        { type: "state", node: "a", light: "on" },
        { type: "packet", path: ["app", "a"], label: "next ID" },
        { type: "mark", node: "a", text: "104 < last 105", tone: "hot", dur: 1.5 },
      ],
    },
    {
      title: "Pause until the clock passes 105",
      short: "Pause",
      text: "For a rollback this small, Worker A pauses briefly. The Clock reads 105, then 106; once it has passed 105, Worker A issues the ID at 106. The caller waits a moment, and no ID repeats.",
      metrics: { last: 106, reads: 106, a: "issuing" },
      facts: [["1 ms back", "pause briefly"], ["Next ID", "at T = 106"]],
      changes: ["+ Worker A pauses", "~ Clock reads 105, then 106", "+ ID at 106"],
      events: [
        { type: "state", node: "clock", light: "on", opts: { level: 0.26 } },
        { type: "span", id: "pause", node: "a", label: "pauses", tone: "quiet" },
        { type: "mark", node: "clock", text: "reads 105", dur: 1 },
        { type: "mark", node: "clock", text: "reads 106" },
        { type: "span", id: "pause", end: true },
        { type: "packet", path: ["a", "app"], label: "ID at 106", kind: "response" },
      ],
    },
    {
      title: "A 20-second step: stop and alert",
      short: "Stop and alert",
      text: "Replay it with a 20-second step back. A pause doesn’t suit this: every caller would stall for 20 seconds. Worker A stops issuing and alerts. Twitter’s Snowflake did the same, refusing until the clock passed its last issued time.",
      metrics: { reads: { n: 20, unit: " s behind", tone: "hot" }, a: "stopped" },
      facts: [["A pause", "stalls callers 20 s"], ["Instead", "stop and alert"], ["Or", "a fresh worker identity"]],
      changes: ["~ Clock 20 s behind", "~ Worker A stops issuing", "+ Alert"],
      events: [
        { type: "rewind" },
        { type: "state", node: "clock", light: "hot", opts: { level: 0.02 } },
        { type: "state", node: "a", light: "on", with: true },
        { type: "mark", node: "clock", text: "NTP: back 20 s", tone: "hot" },
        { type: "packet", path: ["app", "a"], label: "next ID" },
        { type: "span", id: "stop", node: "a", label: "stopped, alert", tone: "hot" },
        { type: "packet", path: ["a", "app"], label: "unavailable", kind: "hot", with: true },
        { type: "state", node: "a", light: "hot" },
      ],
    },
    {
      title: "Callers turn to another worker",
      short: "Another worker",
      text: "The cost is availability: Worker A serves nothing until its Clock passes its last issued time. So the App server turns to Worker B, another worker, and gets its ID there. Callers need other workers to turn to.",
      focus: ["a", "app", "b"],
      facts: [["Cost", "availability"], ["Worker A", "serves nothing"]],
      changes: ["+ Worker B", "~ App server asks Worker B"],
      events: [
        { type: "state", node: "b", light: "work" },
        { type: "packet", path: ["app", "b"], label: "next ID" },
        { type: "packet", path: ["b", "app"], label: "new ID", kind: "response" },
      ],
    },
    {
      title: "Across regions, order is only rough",
      short: "Across regions",
      text: "Worker A is in region 1, whose clocks run 40 ms ahead. R1 is created there at T = 200 and stamped 240; R2 is created in region 2 at T = 210 and stamped 210. By ID, R2 sorts first. For exact order, use a coordinated sequencer or an ordering protocol, and monitor clock skew.",
      metrics: { last: 240, reads: { n: 40, unit: " ms ahead" }, a: "issuing" },
      facts: [["Created", "R1, then R2 10 ms later"], ["Sorted by ID", "R2, then R1"], ["IDs are", "roughly time ordered"]],
      changes: ["~ Worker A in region 1, 40 ms ahead", "+ R1 stamped 240", "+ R2 stamped 210", "~ R2 sorts first"],
      events: [
        { type: "rewind" },
        { type: "state", node: "clock", light: "on", opts: { level: 0.3 } },
        { type: "state", node: "a", light: "work", detail: "region 1, +40 ms", with: true },
        { type: "state", node: "b", light: "work", detail: "region 2", with: true },
        { type: "mark", node: "clock", text: "runs 40 ms ahead", dur: 1.5 },
        { type: "mark", node: "a", text: "R1, stamped 240", tone: "work", dur: 1.5, gap: 160 },
        { type: "mark", node: "b", text: "R2, stamped 210", tone: "work", dur: 1, gap: 160 },
        { type: "packet", path: ["a", "app"], label: "R1 · 240", kind: "response", gap: 160 },
        { type: "packet", path: ["b", "app"], label: "R2 · 210", kind: "response", with: true },
        { type: "mark", node: "app", text: "by ID: R2, R1", tone: "hot", gap: 160 },
      ],
    },
  ],
};
