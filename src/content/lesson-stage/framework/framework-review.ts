import type { FlowScene } from "../../../lib/lesson-stage/method";

// Close with failure and the next change: recap the paths, find the limit (3,000 queries a second), set the trigger
// (1,800), name the signals and ship changes safely.
export const frameworkReviewStage: FlowScene = {
  id: "framework-review",
  kind: "flow",
  intro: "The design meets its targets today. The review names where it stops being enough, how you’ll know, and what changes next.",
  rail: { moves: ["Scope", "Requirements", "Estimates", "Blueprint", "Flows", "Iterate", "Deep dive", "Review"], current: 7 },
  lanes: [
    { id: "recap", label: "Recap" },
    { id: "limit", label: "Limits" },
    { id: "signal", label: "Signals" },
    { id: "next", label: "Next change" },
  ],
  steps: [
    {
      title: "Recap each requirement’s path",
      short: "Recap",
      text: "Revisit the main requirements and the path that satisfies each. Here the feed peaks at 580 reads a second, and each read makes one database query.",
      ask: "Does every requirement have a path?",
      options: [{ label: "Walk them back, one by one", settles: "Each target maps to a request path", costs: "Gaps show up before launch" }],
      cards: [
        { lane: "recap", text: "Feed: 580 reads/s at peak" },
        { lane: "recap", text: "One query per read" },
      ],
    },
    {
      title: "Find where it stops being enough",
      short: "The limit",
      text: "A load test shows the database saturates near 3,000 queries a second. Tenfold growth means 5,800, so it would saturate at about five times today’s traffic, well before tenfold.",
      ask: "The database saturates at what load?",
      options: [{ label: "About 3,000 queries a second", settles: "Headroom to about 5× today", costs: "Tenfold growth (5,800/s) breaks it", trouble: true }],
      cards: [
        { lane: "limit", text: "DB saturates ≈ 3,000 q/s" },
        { lane: "limit", text: "Breaks near 5× today" },
      ],
      facts: [["580 × 10", "5,800 q/s"], ["3,000 ÷ 580", "≈ 5×"]],
    },
    {
      title: "Set the trigger for the next change",
      short: "The trigger",
      text: "A useful review names a trigger: alert when database load holds above 1,800 queries a second, 60% of the limit, and at that point add a cache or read replicas.",
      ask: "When does the design change?",
      options: [
        { label: "Alert at 1,800 q/s, 60% of limit", settles: "Time to act before saturation", costs: "Alerts to tune, someone to answer them",
          cards: [{ lane: "signal", text: "Alert: DB > 1,800 q/s" }, { lane: "next", text: "Add a cache or replicas" }] },
        { label: "When people complain", settles: "No early warning", costs: "Latency climbs before anyone acts", trouble: true,
          cards: [{ lane: "signal", text: "Complaints: too late", open: true }] },
      ],
    },
    {
      title: "Plan for day two",
      short: "Day two",
      text: "What happens when a dependency is unavailable, and which signals reveal it? Latency, error rate and saturation matter more than the tool that charts them.",
      ask: "A dependency fails. How do you find out?",
      options: [{ label: "Latency, errors, saturation", settles: "Signals on dashboards, with alerts", costs: "Metrics and logs to build and watch" }],
      cards: [{ lane: "signal", text: "Latency, errors, saturation" }],
    },
    {
      title: "Ship changes safely",
      short: "Rollout",
      text: "A canary release sends a small share of traffic, perhaps 5%, to a new version first, so a bad change hurts few people before it is rolled back.",
      ask: "How does a new version reach production?",
      options: [
        { label: "A canary: 5% of traffic first", settles: "A bad change hurts few people", costs: "Rollout tooling and a rollback path",
          cards: [{ lane: "next", text: "Canary at 5%, then all" }] },
        { label: "A manual script, all at once", settles: "No extra tooling", costs: "One bad change reaches everyone", trouble: true,
          cards: [{ lane: "next", text: "Manual deploy: a risk", open: true }] },
      ],
    },
    {
      title: "Match the rigor to the stakes",
      short: "The stakes",
      text: "This rigor has a cost. A prototype or a one-week experiment doesn’t need a capacity model or a canary, so match the review to what a failure would harm.",
      ask: "A one-week experiment. The same review?",
      options: [{ label: "No: scale it to what failure harms", settles: "Capacity models where they matter", costs: "Open questions logged for next time" }],
      changes: ["~ the review ends with owners, dates and a trigger"],
    },
  ],
};
