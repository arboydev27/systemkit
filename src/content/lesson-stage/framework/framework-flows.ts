import type { FlowScene } from "../../../lib/lesson-stage/method";

// Walk through real requests: Ana posts at 12:00:00, Ben reads at 12:00:02, and a lagging replica turns the trace
// into a product question.
export const frameworkFlowsStage: FlowScene = {
  id: "framework-flows",
  kind: "flow",
  intro: "One write and one read, traced step by step. The boxes looked complete; the trace finds what they hid.",
  rail: { moves: ["Scope", "Requirements", "Estimates", "Blueprint", "Flows", "Iterate", "Deep dive", "Review"], current: 4 },
  lanes: [
    { id: "write", label: "Ana posts", hint: "12:00:00", ordered: true },
    { id: "read", label: "Ben reads", hint: "12:00:02", ordered: true },
    { id: "gap", label: "Gaps found" },
    { id: "ask", label: "Product calls" },
  ],
  steps: [
    {
      title: "Trace one write",
      short: "The write",
      text: "At 12:00:00 Ana publishes a post. The client sends the request, the service validates it, writes a row to the database and confirms.",
      ask: "What happens when Ana publishes?",
      options: [{ label: "Validate, write a row, confirm", settles: "The write path, step by step", costs: "Nothing hidden yet" }],
      cards: [
        { lane: "write", text: "Client sends the post" },
        { lane: "write", text: "Service validates it" },
        { lane: "write", text: "Row written, confirmed" },
      ],
    },
    {
      title: "Trace one read",
      short: "The read",
      text: "At 12:00:02 Ben, her friend, opens his feed. The service looks up the 300 accounts he follows, fetches their recent posts, sorts them and returns the first 20.",
      ask: "Ben opens his feed two seconds later. Then?",
      options: [{ label: "Follows, fetch, sort, return 20", settles: "The read path: 300 follows, top 20", costs: "Far more work than the write" }],
      cards: [
        { lane: "read", text: "Look up 300 follows" },
        { lane: "read", text: "Fetch their recent posts" },
        { lane: "read", text: "Sort, return the first 20" },
      ],
    },
    {
      title: "Send reads to a replica",
      short: "A replica",
      text: "Now reads go to a read replica, a copy that receives changes after a delay. If it is three seconds behind, Ben doesn’t see the post, and Ana may not see her own.",
      ask: "The replica runs 3 s behind. Does Ben see it?",
      options: [{ label: "No: the replica hasn’t caught up", settles: "A gap the boxes hid", costs: "Ben misses it; Ana may miss her own", trouble: true }],
      cards: [
        { lane: "gap", text: "Replica 3 s behind" },
        { lane: "ask", text: "Is a short delay fine?", open: true },
      ],
    },
    {
      title: "Decide what authors see",
      short: "Authors",
      text: "The walkthrough has found a product question. A short delay for friends may be fine, but an author who can’t see her own post may think it failed.",
      ask: "Should Ana see her own post at once?",
      options: [
        { label: "Yes: her reads go to the primary", settles: "Authors see their own posts at once", costs: "Route some reads to the primary",
          cards: [{ lane: "ask", text: "Authors see own posts now" }] },
        { label: "No: a few seconds is fine", settles: "Every read from replicas", costs: "Ana may think her post failed", trouble: true,
          cards: [{ lane: "ask", text: "Delay accepted for all" }] },
      ],
    },
    {
      title: "Test an edge case",
      short: "Edge cases",
      text: "Concrete examples test the arrows: an image, a person with no recent posts, a retry after a timeout. Each reveals a missing responsibility while the blueprint is cheap to change.",
      ask: "Which edge case earns the time?",
      options: [
        { label: "A retry after a timeout", settles: "Avoid posting twice", costs: "An idempotency key on the write",
          cards: [{ lane: "gap", text: "A retry may post twice" }] },
        { label: "A post with an image", settles: "Bytes take another path", costs: "A media store in the write flow",
          cards: [{ lane: "gap", text: "Image upload path" }] },
        { label: "Someone with no posts yet", settles: "An empty feed has a state", costs: "A fallback feed for new people",
          cards: [{ lane: "gap", text: "Empty feed, new users" }] },
      ],
    },
    {
      title: "Stop at the risky paths",
      short: "Enough",
      text: "You can’t trace every path and shouldn’t try. One important write, one important read and the riskiest edge case usually earn the time spent.",
      ask: "Trace every path?",
      options: [{ label: "One write, one read, one edge", settles: "Enough to fix the blueprint cheaply", costs: "Rarer paths wait for review" }],
      changes: ["~ the gaps go back into the blueprint"],
    },
  ],
};
