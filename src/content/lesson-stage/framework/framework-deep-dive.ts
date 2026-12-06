import type { FlowScene } from "../../../lib/lesson-stage/method";

// Deep dive where risk is highest: feed assembly, fan-out on read against fan-out on write, a 10-million-follower
// hot spot, and a choice made with its cost in view.
export const frameworkDeepDiveStage: FlowScene = {
  id: "framework-deep-dive",
  kind: "flow",
  intro: "The feed reads far more than it writes, so feed assembly gets the detail. Two designs, their numbers and where each breaks.",
  rail: { moves: ["Scope", "Requirements", "Estimates", "Blueprint", "Flows", "Iterate", "Deep dive", "Review"], current: 6 },
  lanes: [
    { id: "target", label: "Target" },
    { id: "read", label: "Fan-out on read" },
    { id: "write", label: "Fan-out on write" },
    { id: "decision", label: "Decision" },
  ],
  steps: [
    {
      title: "Pick where the risk is",
      short: "The target",
      text: "Requirements, estimates and feedback choose the target. Here reads dwarf writes, so feed generation under heavy reads is where the design succeeds or fails.",
      ask: "Which part gets the detail?",
      options: [
        { label: "Feed assembly: reads dominate", settles: "Detail where the numbers point", costs: "Other boxes stay rough for now",
          cards: [{ lane: "target", text: "Feed assembly, read-heavy" }] },
        { label: "Every box, equally", settles: "Even coverage", costs: "Time spent where nothing is decided", trouble: true,
          cards: [{ lane: "target", text: "Everything, no focus" }] },
      ],
    },
    {
      title: "Assemble each feed on read",
      short: "On read",
      text: "Fan-out on read assembles each feed when it opens. At 580 opens a second, each looking up 300 followed accounts, that is about 174,000 lookups a second at peak.",
      ask: "Build each feed when it opens?",
      options: [{ label: "580 opens × 300 follows", settles: "≈ 174,000 lookups a second at peak", costs: "Heavy read work, repeated every open" }],
      cards: [
        { lane: "read", text: "≈ 174,000 lookups/s" },
        { lane: "read", text: "Always fresh, no copies" },
      ],
      facts: [["580 × 300", "≈ 174,000/s"]],
    },
    {
      title: "Copy each post on write",
      short: "On write",
      text: "Fan-out on write copies each new post into every follower’s stored feed, so reads are cheap. 100,000 posts a day to 200 followers each is 20 million inserts a day, about 230 a second.",
      ask: "Copy each post into followers’ feeds?",
      options: [{ label: "100,000 posts × 200 followers", settles: "20 million inserts a day, ≈ 230/s", costs: "Many stored copies of each post" }],
      cards: [
        { lane: "write", text: "≈ 230 inserts/s" },
        { lane: "write", text: "A read is one lookup" },
      ],
      facts: [["100,000 × 200 ÷ 86,400", "≈ 230/s"]],
    },
    {
      title: "Find where it breaks",
      short: "The hot spot",
      text: "Fan-out on write looks better until an account with 10 million followers posts once and triggers 10 million inserts.",
      ask: "An account with 10 million followers posts.",
      options: [{ label: "10 million inserts at once", settles: "Fan-out on write has a hot spot", costs: "One post floods the write path", trouble: true }],
      cards: [{ lane: "write", text: "10M followers: 10M inserts", open: true }],
    },
    {
      title: "Choose, with the cost in view",
      short: "Choose",
      text: "Twitter has described a hybrid: fan out most accounts on write and merge very large accounts at read time. But at 50 feed opens a second, the on-demand query may be all you need.",
      ask: "Which design for this feed?",
      options: [
        { label: "Hybrid: write most, merge the big", settles: "Cheap reads without the hot spot", costs: "Two paths to build and merge",
          cards: [{ lane: "decision", text: "Hybrid fan-out" }, { lane: "decision", text: "Big accounts merged on read" }] },
        { label: "On read: only 50 opens a second", settles: "The simple query is enough", costs: "Revisit as opens grow",
          cards: [{ lane: "decision", text: "On-demand query at 50/s" }] },
      ],
    },
    {
      title: "Stop when it’s decided",
      short: "Stop",
      text: "For each option, say what improves, what becomes more complex and what measurement would settle it. Then stop: further detail rarely changes the outcome.",
      ask: "More detail on the chosen path?",
      options: [{ label: "Name the measurement, then stop", settles: "Read latency and insert rate decide it", costs: "Some questions stay open until measured" }],
      cards: [{ lane: "decision", text: "Measure latency, inserts/s" }],
    },
  ],
};
