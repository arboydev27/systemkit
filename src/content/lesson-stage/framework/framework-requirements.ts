import type { FlowScene } from "../../../lib/lesson-stage/method";

// Separate behavior from constraints: a feed's requirements sheet, filled in one move at a time. Choices change what
// the sheet settles and what the design will need.
export const frameworkRequirementsStage: FlowScene = {
  id: "framework-requirements",
  kind: "flow",
  intro: "A feed brief, turned into a requirements sheet. Each move settles something, and some choices cost the design more than others.",
  rail: { moves: ["Scope", "Requirements", "Estimates", "Blueprint", "Flows", "Iterate", "Deep dive", "Review"], current: 1 },
  lanes: [
    { id: "does", label: "Behavior" },
    { id: "how", label: "Qualities" },
    { id: "assume", label: "Assumptions" },
    { id: "needs", label: "Design needs" },
  ],
  steps: [
    {
      title: "Write down what people can do",
      short: "Behaviors",
      text: "Functional requirements are observable actions: publish a post, view a feed, attach a photo. They say what happens, not how well.",
      ask: "What must the product do?",
      options: [{ label: "Post, read, attach", settles: "Three behaviors a demo can show", costs: "Nothing yet: a demo can do all three" }],
      cards: [
        { lane: "does", text: "Publish a post" },
        { lane: "does", text: "View a feed" },
        { lane: "does", text: "Attach a photo" },
      ],
      changes: ["+ three behaviors on the sheet"],
    },
    {
      title: "Put a number on how fast",
      short: "Latency target",
      text: "Quality requirements say how well and under what load. Numbers change designs: a strict target at high load needs very different parts from a loose one at low load.",
      ask: "How fast must the feed load, at what load?",
      options: [
        { label: "300 ms p99 at 5,000 req/s", settles: "A strict target under real load", costs: "Pushes toward a cache or precomputed feeds",
          cards: [{ lane: "how", text: "Feed p99 ≤ 300 ms at 5,000/s" }, { lane: "needs", text: "Cache or precomputed feed" }] },
        { label: "About 1 s at 50 req/s", settles: "A loose target at low load", costs: "One database query may be enough",
          cards: [{ lane: "how", text: "Feed about 1 s at 50/s" }, { lane: "needs", text: "Query on read is fine" }] },
      ],
      facts: [["Same behavior", "View a feed"], ["Different design", "Cache vs plain query"]],
    },
    {
      title: "Keep up and not lost apart",
      short: "Availability",
      text: "Availability means the service answers now; durability means stored data is not lost. S3 Standard is designed for 99.99% availability and eleven nines of durability, so a file can be briefly unreachable without being lost.",
      ask: "How many nines does this feed need?",
      cards: [{ lane: "how", text: "Posts durable: never lost" }],
      options: [
        { label: "99.99%, a public feed", settles: "About 4.3 minutes down a month", costs: "Replicas across zones, failover drills",
          cards: [{ lane: "how", text: "Available 99.99%" }, { lane: "needs", text: "Replicas in two zones" }] },
        { label: "99.9%, a tool for 50 people", settles: "About 43 minutes down a month", costs: "One region and good backups",
          cards: [{ lane: "how", text: "Available 99.9%" }, { lane: "needs", text: "Backups, one region" }] },
      ],
      facts: [["99.9% a month", "43.2 min"], ["99.99% a month", "4.3 min"]],
    },
    {
      title: "Say what nobody specified",
      short: "Assumptions",
      text: "Nobody said how the feed is ordered. Ask; if no answer exists, write an explicit assumption with a reason and mark it for confirmation before it hardens into architecture.",
      ask: "Ordering wasn’t specified. What do you write?",
      options: [
        { label: "Assume newest first", settles: "A simple, stated product choice", costs: "Must be confirmed: ranking later is a rebuild",
          cards: [{ lane: "assume", text: "Newest first (to confirm)", open: true }] },
        { label: "Ask for a ranked feed", settles: "The product owner decides now", costs: "Ranking signals and a scoring step",
          cards: [{ lane: "assume", text: "Ranked: owner confirmed" }, { lane: "needs", text: "Ranking service" }] },
      ],
      changes: ["+ one assumption, visible on the sheet"],
    },
    {
      title: "Name the load, even as a guess",
      short: "Load",
      text: "Expected load is a quality too. Without usage figures, state one with its reason, such as one million daily users opening the feed ten times, and mark it for the estimate that comes next.",
      ask: "No traffic figures exist. What load do you design for?",
      options: [{ label: "1M daily users, 10 opens each", settles: "A load to design and estimate against", costs: "To check in the estimate step" }],
      cards: [{ lane: "assume", text: "1M DAU, 10 opens (to check)", open: true }],
      changes: ["+ one more assumption, carried to Estimates"],
    },
    {
      title: "Read the sheet back",
      short: "Read it back",
      text: "Behavior says what happens, qualities say how well, assumptions say what is still a guess. Read them back to the interviewer: the design needs listed last are what the blueprint must answer.",
      ask: "Is the sheet ready for estimates?",
      options: [{ label: "Read back and confirm", settles: "Shared requirements, open items marked", costs: "Each strict target adds parts to build" }],
      changes: ["~ open items stay marked until confirmed"],
    },
  ],
};
