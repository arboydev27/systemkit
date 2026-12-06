import type { FlowScene } from "../../../lib/lesson-stage/method";

// Use rough numbers to test the shape: a feed's assumptions turn into rates and storage, and two findings follow.
export const frameworkEstimatesStage: FlowScene = {
  id: "framework-estimates",
  kind: "flow",
  intro: "Rough numbers for a feed, good to a factor of ten. Each move turns an assumption into a figure, and the figures point at a decision.",
  rail: { moves: ["Scope", "Requirements", "Estimates", "Blueprint", "Flows", "Iterate", "Deep dive", "Review"], current: 2 },
  lanes: [
    { id: "assume", label: "Assumptions" },
    { id: "rate", label: "Per second" },
    { id: "data", label: "Storage" },
    { id: "find", label: "Findings" },
  ],
  steps: [
    {
      title: "Start from what people do",
      short: "Behavior",
      text: "“Millions of users” alone is not a workload. Begin with active users, actions per user, peak-to-average traffic, item size and retention, each stated so a colleague can challenge it.",
      ask: "“Millions of users.” Is that a workload?",
      options: [{ label: "No: ask what active users do", settles: "Inputs: users, actions, peak, size", costs: "Each one is a guess to state" }],
      cards: [
        { lane: "assume", text: "1M daily users", open: true },
        { lane: "assume", text: "10 feed opens each", open: true },
        { lane: "assume", text: "1 in 10 posts once, 1 KB", open: true },
      ],
    },
    {
      title: "Turn a day into a rate",
      short: "The average",
      text: "One million users opening a feed ten times is 10 million reads a day. Divided by 86,400 seconds, that is about 116 reads a second on average.",
      ask: "10 million reads a day is how many a second?",
      options: [{ label: "÷ 86,400 ≈ 116 a second", settles: "An average read rate", costs: "An average hides the busy hours" }],
      cards: [{ lane: "rate", text: "116 reads/s average" }],
      facts: [["10,000,000 ÷ 86,400", "≈ 116/s"]],
    },
    {
      title: "Plan for the busy period",
      short: "The peak",
      text: "If the busiest period runs at five times the average, plan for roughly 580 reads a second. Sizing for the average works most of the day and fails every evening.",
      ask: "Which read rate do you plan for?",
      options: [
        { label: "5× the average: about 580/s", settles: "A peak to size the read path", costs: "Capacity that idles off-peak",
          cards: [{ lane: "rate", text: "≈ 580 reads/s at peak" }] },
        { label: "The average: 116/s", settles: "Enough for a quiet hour", costs: "Timeouts every evening", trouble: true,
          cards: [{ lane: "rate", text: "116/s (fails at peak)", open: true }] },
      ],
    },
    {
      title: "Size the writes and the data",
      short: "Storage",
      text: "One user in ten posting once a day is 100,000 writes a day at 1 KB each: about 100 MB a day, or 36.5 GB a year. That text fits comfortably on a single Postgres server.",
      ask: "100,000 posts a day at 1 KB. How much data?",
      options: [{ label: "100 MB a day, 36.5 GB a year", settles: "The text fits on one database server", costs: "Nothing forces splitting the data" }],
      cards: [
        { lane: "data", text: "100 MB a day" },
        { lane: "data", text: "36.5 GB a year" },
        { lane: "find", text: "Fits one Postgres server" },
      ],
    },
    {
      title: "Read what the numbers say",
      short: "Findings",
      text: "Ten million reads against 100,000 writes is 100 to 1. The read path deserves attention first; writes and storage can stay simple for now.",
      ask: "Which path deserves attention first?",
      options: [
        { label: "Reads: 100 to 1 over writes", settles: "Design the read path first", costs: "Writes stay simple for now",
          cards: [{ lane: "find", text: "Reads 100:1 over writes" }] },
        { label: "Writes: they change data", settles: "Effort on the quieter path", costs: "The read path meets the peak unready", trouble: true },
      ],
    },
    {
      title: "Keep the numbers honest",
      short: "Honest numbers",
      text: "116 looks exact but rests on guesses. Use it to compare options, not to promise capacity; recalculate when an assumption changes and check against real traffic once it exists.",
      ask: "116 looks exact. Do you promise it?",
      options: [{ label: "No: use it to compare options", settles: "An order of magnitude, assumptions shown", costs: "Recalculate when an assumption moves" }],
      changes: ["~ assumptions stay marked until traffic replaces them"],
    },
  ],
};
