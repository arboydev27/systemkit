import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Measure the full delivery path": Monitoring labels every stage by channel, provider and priority; receipt
// n-7731’s timeline in Notification DB records 12:00:01 accepted and queued, 12:00:03 attempt 1 timed out, 12:00:09
// attempt 2 accepted by the provider and 12:00:20 a delivered callback (19 s end to end); an open is a product signal,
// not proof; 6 million a day × 5 events × 100 bytes is 3 GB a day, 90 GB over 30 days; a steady queue depth hides a
// 2-hour-old receipt, so the alert is on age; then two drills: the Email provider down, and a duplicate callback.
// A grid of three tiers and two lanes. In front (lane 0.9) our path runs Email queue → Email worker → Notification DB;
// behind it (lane −0.9) stand Monitoring, the Callback API (behind the worker) and, at the far end, the Email provider,
// which calls the Callback API back. The provider stands one tier past the worker, so the attempts run up open floor
// to its front corner on every screen, and a lost attempt's × lands just off its tag (straight behind the worker, the
// cable bent round the provider's own tag and, once the strip zoomed the stage out, ran under the next part's tag).
// Monitoring has no cable: it watches every stage (its detail says so), with the readout "by channel". Phone rows:
// Monitoring, Email queue | Callback API, Email worker | Email provider, Notification DB. The DB's row is the last, so
// its timeline strip lies under it with every cable arriving from above. On a wide stage the strip lies below the DB
// and arrives in step 2 with its first record; its short name, "n-7731", leaves room for all four records at 1440 (a
// phone shows the newest two). The far tier sits at 1.75: further out, a 375 phone shrinks its tags under 10 px in the
// steps with notes over the top row (6 and 7). The queue speaks in notes, not readouts (a wide stage puts a readout to
// the right of its part, on the worker), the DB takes a readout in step 5, and the timeout note sits on the provider.
export const notificationOperationsStage: StageScene = {
  id: "notification-operations",
  intro: "Watch one receipt’s timeline fill in under its notification ID, then see why age, not depth, is what to alert on.",
  metrics: [{ id: "e2e", label: "End to end" }, { id: "storage", label: "Storage" }, { id: "oldest", label: "Oldest item" }],
  nodes: [
    { id: "monitor", role: "monitor", label: "Monitoring", detail: "every stage", at: [0, -0.9] },
    { id: "emailq", role: "queue", label: "Email queue", detail: "receipts", at: [0, 0.9], opts: { items: 0 } },
    { id: "callbacks", role: "web", label: "Callback API", detail: "auth + dedupe", at: [0.85, -0.9] },
    { id: "emailw", role: "worker", label: "Email worker", detail: "email adapter", at: [0.85, 0.9] },
    { id: "emailp", role: "sender", label: "Email provider", detail: "accepts mail", at: [1.75, -0.9] },
    { id: "store", role: "database", label: "Notification DB", detail: "event timelines", at: [1.75, 0.9] },
  ],
  links: [
    { from: "emailq", to: "emailw" },
    { from: "emailw", to: "emailp" },
    { from: "emailp", to: "callbacks" },
    { from: "emailw", to: "store" },
  ],
  logs: [{ id: "n7731", node: "store", label: "n-7731", start: 1, side: "below", appear: 1 }],
  steps: [
    {
      title: "Measure each stage by channel and priority",
      short: "Stage metrics",
      text: "Monitoring tracks every stage of the email path: queue age, worker failures, provider latency and errors, retries and bounces. Each metric is labelled by channel, provider and priority, and none carries personal content.",
      facts: [["Labels", "channel, provider, priority"], ["Never in metrics", "personal content"]],
      changes: ["+ Metrics at every stage", "~ Labelled by channel and priority"],
      events: [
        { type: "state", nodes: ["emailq", "emailw", "emailp"], light: "on" },
        { type: "state", node: "monitor", light: "work", readout: "by channel", with: true },
        { type: "note", node: "monitor", text: "no personal content", with: true },
        { type: "stream", every: 280, routes: [{ path: ["emailq", "emailw", "emailp"], kind: "work" }] },
      ],
    },
    {
      title: "The timeline records a queue and a timeout",
      short: "Timeline starts",
      text: "Each event for receipt n-7731 joins one timeline in Notification DB, keyed by its notification ID, so support can answer what happened. At 12:00:01 it is accepted and queued; at 12:00:03 attempt 1 to the Email provider times out.",
      focus: ["emailq", "emailw", "emailp", "store"],
      frame: ["emailq", "emailw", "emailp", "callbacks", "monitor", "store"],
      facts: [["12:00:01", "accepted, queued"], ["12:00:03", "attempt 1 timed out"]],
      changes: ["+ Timeline keyed by n-7731", "+ Accepted and queued", "− Attempt 1 times out"],
      events: [
        { type: "state", nodes: ["emailw", "emailp", "monitor"], light: "idle", readout: "" },
        { type: "state", nodes: ["emailq", "store"], light: "on", with: true },
        { type: "state", node: "emailq", opts: { items: 1 }, with: true },
        { type: "append", log: "n7731", records: [{ text: "queued" }] },
        { type: "packet", path: ["emailq", "emailw"], label: "n-7731" },
        { type: "state", node: "emailq", light: "idle", opts: { items: 0 } },
        { type: "state", node: "emailw", light: "on", with: true },
        { type: "packet", path: ["emailw", "emailp"], label: "attempt 1", lost: true },
        { type: "note", node: "emailp", text: "12:00:03 timeout", tone: "hot" },
        { type: "append", log: "n7731", records: [{ text: "timed out", tone: "hot" }], with: true },
      ],
    },
    {
      title: "Delivered at 12:00:20: 19 s end to end",
      short: "Delivered, 19 s",
      text: "At 12:00:09 the Email provider accepts attempt 2, and at 12:00:20 its delivered callback reaches the Callback API. The receipt took 19 s end to end: from 12:00:01, when our service accepted it, to that callback.",
      focus: ["emailw", "emailp", "callbacks", "store"],
      frame: ["emailq", "emailw", "emailp", "callbacks", "monitor", "store"],
      facts: [["12:00:09", "accepted by provider"], ["12:00:20", "delivered callback"], ["12:00:01 → 12:00:20", "19 s"]],
      metrics: { e2e: { n: 19, unit: " s" } },
      changes: ["+ Attempt 2 accepted", "+ Delivered callback", "~ 19 s end to end"],
      events: [
        { type: "packet", path: ["emailw", "emailp"], label: "attempt 2" },
        { type: "state", nodes: ["emailw", "emailp"], light: "work" },
        { type: "append", log: "n7731", records: [{ text: "accepted" }], with: true },
        { type: "packet", path: ["emailp", "callbacks"], label: "delivered" },
        { type: "state", node: "callbacks", light: "work" },
        { type: "note", node: "callbacks", text: "12:00:20 delivered", tone: "work", with: true },
        { type: "append", log: "n7731", records: [{ text: "delivered", tone: "work" }], with: true },
      ],
    },
    {
      title: "An open is a product signal, not proof",
      short: "Open signals",
      text: "The Email provider reports an open to the Callback API. Opens and clicks are incomplete: Apple Mail Privacy Protection, for instance, can load tracking images without anyone reading. Treat them as product signals, not delivery proof, and keep only the personal data you need.",
      focus: ["emailp", "callbacks"],
      frame: ["emailq", "emailw", "emailp", "callbacks", "monitor", "store"],
      facts: [["Opens, clicks", "incomplete"], ["Treat as", "product signals"]],
      changes: ["+ Open event", "~ A signal, not delivery proof"],
      events: [
        { type: "state", nodes: ["emailw", "emailp", "callbacks"], light: "idle" },
        { type: "packet", path: ["emailp", "callbacks"], label: "open event", kind: "quiet" },
        { type: "state", node: "callbacks", light: "on" },
        { type: "note", node: "callbacks", text: "image load ≠ read", with: true },
      ],
    },
    {
      title: "Timelines cost 3 GB a day to keep",
      short: "Storage cost",
      text: "Timelines cost storage. At an example 6 million notifications a day, 5 events each and 100 bytes per event, Notification DB grows by 3 GB a day, or 90 GB over 30 days, so choose a retention period deliberately.",
      focus: ["store"],
      frame: ["emailq", "emailw", "emailp", "callbacks", "monitor", "store"],
      facts: [["Per day", "6M × 5 × 100 B"], ["30 days", "90 GB"]],
      metrics: { storage: { n: 3, unit: " GB/day" } },
      changes: ["+ 3 GB a day", "~ 90 GB over 30 days", "~ Choose retention deliberately"],
      events: [
        { type: "state", nodes: ["callbacks", "emailq", "emailw", "emailp"], light: "idle" },
        { type: "state", node: "store", light: "on", readout: "30 days: 90 GB", with: true },
      ],
    },
    {
      title: "Steady depth can hide two-hour-old receipts",
      short: "Queue age",
      text: "The Email queue’s depth holds steady while receipts flow, yet its oldest receipt has waited 2 hours. Depth alone hides that delay, so Monitoring alerts on oldest-item age and end-to-end time by priority.",
      focus: ["monitor", "emailq", "emailw"],
      frame: ["emailq", "emailw", "emailp", "callbacks", "monitor", "store"],
      facts: [["Queue depth", "steady"], ["Oldest receipt", "2 hours"]],
      metrics: { oldest: { n: 2, unit: " h", tone: "hot" } },
      changes: ["~ Depth steady", "+ Oldest receipt: 2 hours", "+ Alert on age, not depth"],
      events: [
        { type: "state", node: "store", light: "idle", readout: "" },
        { type: "state", nodes: ["emailq", "emailw"], light: "on", with: true },
        { type: "state", node: "emailq", opts: { items: 3 }, with: true },
        { type: "note", node: "emailq", text: "depth steady", with: true },
        { type: "state", node: "monitor", light: "hot" },
        { type: "note", node: "monitor", text: "age alert: 2 h", tone: "hot", with: true },
        { type: "stream", every: 300, routes: [{ path: ["emailq", "emailw"], kind: "work" }] },
      ],
    },
    {
      title: "Drill an outage and a duplicate callback",
      short: "Two drills",
      text: "Drill both before they happen. Provider down: the Email provider fails, so the email backlog is held and kept while SMS and push continue, and its age is watched against the promise. Duplicate callback: a second delivered callback for n-7731 leaves the timeline unchanged.",
      facts: [["Provider down", "hold the backlog"], ["Duplicate", "timeline unchanged"]],
      changes: ["~ Each drill has a recovery path"],
      events: [
        { type: "state", node: "monitor", light: "on" },
        { type: "state", nodes: ["emailw", "emailp"], light: "idle", with: true },
        { type: "state", node: "emailq", light: "idle", opts: { items: 1 }, with: true },
      ],
      control: {
        label: "Drill",
        options: [
          {
            label: "Provider down",
            metrics: { oldest: "rising" },
            events: [
              { type: "state", node: "emailp", light: "hot", tone: "hot", down: true },
              { type: "packet", path: ["emailw", "emailp"], label: "attempt", lost: true },
              { type: "state", node: "emailq", light: "on", opts: { items: 4 } },
              { type: "note", node: "emailq", text: "held · kept", with: true },
              { type: "note", node: "monitor", text: "SMS, push continue", with: true },
            ],
          },
          {
            label: "Duplicate callback",
            metrics: { oldest: "low" },
            events: [
              { type: "packet", path: ["emailp", "callbacks"], label: "delivered" },
              { type: "state", node: "callbacks", light: "work" },
              { type: "note", node: "callbacks", text: "seen: no new event", tone: "work", with: true },
            ],
          },
        ],
      },
    },
  ],
};
