import type { FlowScene } from "../../../lib/lesson-stage/method";

// Invite feedback and revise the model: one sentence from a reviewer (add video) changes storage, the write path and
// the cost; a reuse decision is recorded with the traffic that would reopen it.
export const frameworkIterateStage: FlowScene = {
  id: "framework-iterate",
  kind: "flow",
  intro: "A text feed meets its first review. One sentence of feedback changes the figures, the write path and the cost.",
  rail: { moves: ["Scope", "Requirements", "Estimates", "Blueprint", "Flows", "Iterate", "Deep dive", "Review"], current: 5 },
  lanes: [
    { id: "req", label: "Requirements" },
    { id: "fig", label: "Figures" },
    { id: "change", label: "Design changes" },
    { id: "record", label: "Decision record" },
  ],
  steps: [
    {
      title: "Explain each choice early",
      short: "Share early",
      text: "Explain the reasoning behind each choice before code exists. Teammates may know about another priority, an existing service, or a dependency that can’t meet the traffic.",
      ask: "When do you share the reasoning?",
      options: [{ label: "Before any code exists", settles: "Feedback lands while it is cheap", costs: "Some plans will change" }],
      cards: [
        { lane: "req", text: "Text posts only" },
        { lane: "fig", text: "100,000 posts/day × 1 KB" },
        { lane: "fig", text: "100 MB a day" },
      ],
    },
    {
      title: "A reviewer adds video",
      short: "Add video",
      text: "A reviewer adds video. If 5% of 100,000 daily posts carry a 100 MB video, that is 5,000 × 100 MB = 500 GB a day, about 5,000 times more data.",
      ask: "5% of posts now carry 100 MB video. How much?",
      options: [{ label: "5,000 × 100 MB = 500 GB a day", settles: "About 5,000 times more data", costs: "Storage, write path and cost all move", trouble: true }],
      cards: [
        { lane: "req", text: "Video on 5% of posts", strikes: "Text posts only" },
        { lane: "fig", text: "500 GB a day", strikes: "100 MB a day" },
      ],
      changes: ["~ the requirement and its figures change together"],
    },
    {
      title: "Replay the upload flow",
      short: "Uploads",
      text: "Uploads that size can’t pass comfortably through the API servers. A presigned S3 URL, a time-limited link, lets the client write straight to the store.",
      ask: "Can 100 MB uploads pass through the API?",
      options: [
        { label: "No: direct upload, presigned URL", settles: "Clients write straight to S3", costs: "A time-limited link to issue and check",
          cards: [{ lane: "change", text: "Direct upload to S3" }] },
        { label: "Yes, through the API servers", settles: "No new flow", costs: "API servers choke on video bytes", trouble: true,
          cards: [{ lane: "change", text: "Video via API servers" }] },
      ],
    },
    {
      title: "Add what video needs",
      short: "Processing",
      text: "Video needs processing into several resolutions. That work is slow and doesn’t belong in the request, so it becomes a background job.",
      ask: "Video plays at several sizes. Who makes them?",
      options: [{ label: "A background processing job", settles: "Renditions off the request path", costs: "A queue and workers to run" }],
      cards: [{ lane: "change", text: "Background transcode job" }],
    },
    {
      title: "Reuse or build",
      short: "Reuse or build",
      text: "A reviewer notes an existing image service capped at 100 requests a second; the estimate peaks at 400. Compare reuse, perhaps with a queue to smooth the peak, against building your own.",
      ask: "An existing service caps at 100/s; you peak at 400.",
      options: [
        { label: "Reuse it behind a queue", settles: "The queue smooths the peak", costs: "Work waits at peak; ask to raise the cap",
          cards: [{ lane: "change", text: "Queue before the service" }, { lane: "record", text: "Reuse; reopen above 400/s" }] },
        { label: "Build our own", settles: "Full control of capacity", costs: "One more service to build and run",
          cards: [{ lane: "record", text: "Build; we run it" }] },
      ],
    },
    {
      title: "Record it, and hold steady",
      short: "Record it",
      text: "An architecture decision record notes what was decided and why, so the next reviewer doesn’t reopen it. Not every comment should change the design: if a suggestion serves no requirement, say so.",
      ask: "A suggestion serves no stated requirement?",
      options: [{ label: "Say so, and keep the plan", settles: "Settled questions stay settled", costs: "Write the reason in the record" }],
      cards: [{ lane: "record", text: "ADR: direct video uploads" }],
    },
  ],
};
