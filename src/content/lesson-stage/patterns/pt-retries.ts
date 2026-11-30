import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Keep retries from sustaining an outage": Clients send 800 requests a second through a Request queue to an
// API service that finishes 1,000. A 30-second slowdown cuts it to 200 a second (the lab's 20%), clients time out
// after 5 s (the lab's timeout) and retry up to 3 times, so load can reach 800 × 4 = 3,200 a second, and the overload
// outlasts the slowdown because the queue is full of work whose callers have left. Backoff (100, 200, 400 ms) and
// jitter spread the retries without bounding them; 3 attempts at each of 3 layers make 27 database calls; a retry
// budget of 10% caps load at 880 a second, under 1,000, and the queue drains. RetryStormLab sits under the stage: its
// names (Offered load, Capacity, Attempts for its "Attempts per request", cut so the chips fit a phone; Immediate,
// Exponential, With jitter; Retry budget, 10% of traffic) are used here, its own defaults (100/s, 120/s, a 20 s outage)
// are not.
export const ptRetriesStage: StageScene = {
  id: "pt-retries",
  intro: "Watch a 30-second slowdown turn into a lasting overload as clients retry, then see what caps it.",
  metrics: [
    { id: "offered", label: "Offered load" },
    { id: "capacity", label: "Capacity" },
    { id: "attempts", label: "Attempts" },
  ],
  // One path, left to right: Clients, Request queue, API service, with the Backoff timer standing in front of the
  // Clients (no link: nothing travels through it), so the notes over the Clients stay clear of its tag. The Database
  // joins at the end of the path for the layers step and leaves again for the budget step, where the Retry budget takes
  // the queue's place and the queue and service move on a tier. On a phone, Clients and Backoff share the top row;
  // steps 6 and 7 have four rows.
  nodes: [
    { id: "clients", role: "crowd", label: "Clients", detail: "800 req/s", at: [0, 0] },
    { id: "backoff", role: "timer", label: "Backoff", detail: "100, 200, 400 ms", at: [0, 1.6], appear: 4 },
    { id: "budget", role: "gate", label: "Retry budget", detail: "10% of traffic", at: [1, 0], appear: 6, opts: { open: "half" } },
    { id: "queue", role: "queue", label: "Request queue", detail: "first in, first out", at: [1, 0], opts: { items: 1 } },
    { id: "svc", role: "web", label: "API service", detail: "capacity 1,000/s", at: [2, 0] },
    { id: "db", role: "database", label: "Database", detail: "behind the API", at: [3, 0], appear: 5 },
  ],
  links: [
    { from: "clients", to: "queue", unless: "budget" },
    { from: "clients", to: "budget" },
    { from: "budget", to: "queue" },
    { from: "queue", to: "svc" },
    { from: "svc", to: "db" },
  ],
  steps: [
    {
      title: "800 a second, room for 1,000",
      short: "Normal load",
      text: "Clients send 800 requests a second through the Request queue to the API service, which can finish 1,000 a second. With capacity to spare, a retry after a brief failure helps: it soon succeeds.",
      metrics: { offered: { n: 800, unit: "/s" }, capacity: { n: 1000, unit: "/s" }, attempts: 1 },
      changes: ["+ 800 requests/s","~ API service at 800 of 1,000/s"],
      events: [
        { type: "state", node: "clients", light: "on" },
        { type: "state", node: "queue", light: "on", with: true },
        { type: "state", node: "svc", light: "work", readout: "800 of 1,000/s", with: true },
        { type: "stream", every: 260, routes: [{ path: ["clients", "queue"] }, { path: ["queue", "svc"], kind: "work" }] },
      ],
    },
    {
      title: "A slowdown makes requests time out",
      short: "Requests time out",
      text: "A 30-second slowdown cuts the API service to 200 requests a second. Requests wait in the Request queue, and clients give up after 5 s. The timed-out requests are still queued.",
      facts: [["Slowdown", "200/s for 30 s"], ["Client timeout", "5 s"]],
      metrics: { capacity: { n: 200, unit: "/s", tone: "hot" } },
      changes: ["~ Capacity falls to 200/s for 30 s", "+ Requests time out after 5 s", "~ Timed-out requests stay queued"],
      events: [
        { type: "state", node: "svc", light: "hot", tone: "hot", readout: "200/s for 30 s" },
        { type: "state", node: "queue", light: "hot", tone: "hot", opts: { items: 4 }, readout: "still queued", with: true },
        { type: "stream", every: 220, routes: [{ path: ["clients", "queue"], w: 4 }, { path: ["queue", "svc"], w: 1, kind: "work" }] },
        { type: "note", node: "clients", text: "timeout after 5 s", tone: "hot", gap: 900 },
      ],
    },
    {
      title: "Each timeout comes back as retries",
      short: "Retries pile on",
      text: "Clients retry each timed-out request up to 3 times, so one request can make 4 attempts and load can reach 3,200 a second. The retries add work just when the API service can’t finish what it has.",
      facts: [["Per request", "1 + 3 retries"], ["Worst case", "800 × 4 = 3,200/s"]],
      metrics: { offered: { n: 3200, unit: "/s", tone: "hot" }, attempts: { n: 4, tone: "hot" } },
      changes: ["+ Up to 3 retries per request", "~ Offered load up to 3,200/s"],
      events: [
        { type: "note", node: "clients", text: "up to 3 retries each", tone: "hot" },
        {
          type: "stream", every: 110, routes: [
            { path: ["clients", "queue"], w: 4 },
            { path: ["clients", "queue"], w: 12, kind: "hot" },
            { path: ["queue", "svc"], w: 1, kind: "work" },
          ],
        },
        { type: "state", node: "queue", readout: "3,200/s arriving", gap: 600 },
      ],
    },
    {
      title: "The slowdown ends; the overload doesn’t",
      short: "Overload stays",
      text: "After 30 s the API service is back to 1,000 a second, but the overload continues. It spends its capacity on queued requests whose callers have left, so almost everything still times out, and each timeout brings more retries.",
      metrics: { capacity: { n: 1000, unit: "/s" } },
      changes: ["~ Capacity back to 1,000/s", "~ Work for callers who left", "~ Retries sustain the overload"],
      events: [
        { type: "state", node: "svc", tone: "", readout: "back to 1,000/s" },
        {
          type: "stream", every: 110, routes: [
            { path: ["clients", "queue"], w: 4 },
            { path: ["clients", "queue"], w: 12, kind: "hot" },
            { path: ["queue", "svc"], w: 4, kind: "quiet" },
            { path: ["queue", "svc"], w: 1, kind: "work" },
          ],
        },
        { type: "note", node: "svc", text: "work for callers who left", tone: "hot", gap: 600 },
      ],
    },
    {
      title: "Backoff and jitter spread the retries",
      short: "Backoff, jitter",
      text: "Exponential backoff doubles the wait, 100, 200, 400 ms, but clients failing together retry in waves. Jitter randomizes each wait, between zero and the backoff, so retries spread out. Immediate retries come at once. None sets a bound: load can still reach 3,200 a second.",
      changes: ["+ Backoff: 100, 200, 400 ms", "+ Jitter: a random wait", "~ Still up to 3,200/s"],
      events: [
        { type: "show", nodes: ["backoff"] },
        { type: "state", node: "backoff", light: "on", with: true },
      ],
      control: {
        label: "Backoff",
        options: [
          {
            label: "Exponential",
            events: [
              { type: "stream", every: 240, routes: [{ path: ["clients", "queue"] }, { path: ["queue", "svc"], kind: "quiet" }] },
              { type: "note", node: "clients", text: "retries come in waves", tone: "hot", with: true },
              // Three waves, the quiet spells before them doubling (250, 500, 1,000 ms) as the waits do (100, 200,
              // 400 ms); `gap: 0` keeps each spell to its pause alone. The waves carry no label: on the short wide-screen
              // link a labelled pill has no room to ride, and three of them pile up on the Clients under reduced
              // motion. The text, the changes and the Backoff's detail give the waits.
              { type: "pause", ms: 250 },
              { type: "packet", path: ["clients", "queue"], label: "", kind: "hot", gap: 0 },
              { type: "pause", ms: 500, gap: 0 },
              { type: "packet", path: ["clients", "queue"], label: "", kind: "hot", gap: 0 },
              { type: "pause", ms: 1000, gap: 0 },
              { type: "packet", path: ["clients", "queue"], label: "", kind: "hot", gap: 0 },
            ],
          },
          {
            label: "With jitter",
            events: [
              { type: "note", node: "clients", text: "spread out at random" },
              {
                type: "stream", every: 130, with: true, routes: [
                  { path: ["clients", "queue"], w: 4 },
                  { path: ["clients", "queue"], w: 12, kind: "hot" },
                  { path: ["queue", "svc"], w: 5, kind: "quiet" },
                ],
              },
            ],
          },
          {
            label: "Immediate",
            events: [
              { type: "note", node: "clients", text: "no wait: all at once", tone: "hot" },
              {
                type: "stream", every: 70, with: true, routes: [
                  { path: ["clients", "queue"], w: 4 },
                  { path: ["clients", "queue"], w: 12, kind: "hot" },
                  { path: ["queue", "svc"], w: 5, kind: "quiet" },
                ],
              },
            ],
          },
        ],
      },
    },
    {
      title: "Retries multiply across layers",
      short: "Layers multiply",
      text: "In this example the client, API service and database driver each make 3 attempts, so one user action can become 27 database calls. Retry at one layer, and only for failures that can succeed: not a validation error, or a charge with no idempotency key.",
      focus: ["clients", "svc", "db"],
      frame: ["clients", "backoff", "queue", "svc", "db"],
      facts: [["Each layer", "3 attempts"], ["One action", "3 × 3 × 3 = 27 calls"]],
      metrics: { attempts: { n: 27, tone: "hot" } },
      changes: ["+ Database", "~ 3 attempts at each of 3 layers", "+ 27 database calls"],
      events: [
        { type: "show", nodes: ["db"] },
        { type: "state", node: "svc", light: "on", tone: "", readout: "", with: true },
        { type: "state", node: "queue", readout: "", with: true },
        { type: "packet", path: ["clients", "queue", "svc"], label: "1 user action" },
        { type: "note", node: "clients", text: "3 attempts", tone: "hot" },
        { type: "note", node: "svc", text: "API 3 × driver 3", tone: "hot", with: true },
        { type: "stream", every: 120, routes: [{ path: ["svc", "db"], kind: "hot" }] },
        { type: "state", node: "db", light: "hot", tone: "hot", readout: "3 × 3 × 3 = 27 calls", with: true },
      ],
    },
    {
      title: "A retry budget caps the total",
      short: "Retry budget",
      text: "A retry budget caps retries at 10 percent of normal traffic, 80 a second on top of 800. Load tops out at 880 a second, below 1,000, so the Request queue drains. The cost: retries over the budget fail fast instead of eventually succeeding.",
      facts: [["Budget", "10% of 800 = 80/s"], ["Worst case", "880/s, under 1,000"]],
      metrics: { offered: { n: 880, unit: "/s" }, capacity: { n: 1000, unit: "/s" }, attempts: "1.1" },
      changes: ["− Database, out of view", "+ Retry budget: 10%", "~ At most 880/s: the queue drains", "+ Over-budget retries fail fast"],
      events: [
        { type: "hide", nodes: ["db"] },
        { type: "show", nodes: ["budget"], at: { queue: [2, 0], svc: [3, 0] } },
        { type: "state", node: "budget", light: "on", with: true },
        // The queue drains once the budget is in place, not while it is still arriving.
        { type: "state", node: "queue", light: "on", tone: "", opts: { items: 1 }, readout: "draining" },
        { type: "state", node: "svc", light: "work", tone: "", readout: "880 of 1,000/s", with: true },
        { type: "stream", every: 240, gap: 0, routes: [{ path: ["clients", "budget", "queue"] }, { path: ["queue", "svc"], kind: "work" }] },
        // A retry over the budget (orange, as retries are throughout) reaches it and is refused at once: it fails fast
        // instead of eventually succeeding. It carries no label, so under reduced motion only "refused" rests by the
        // Clients.
        { type: "packet", path: ["clients", "budget"], label: "", kind: "hot" },
        { type: "packet", path: ["budget", "clients"], label: "refused", kind: "hot", gap: 0 },
        { type: "note", node: "budget", text: "fails fast", tone: "hot", gap: 200 },
      ],
    },
  ],
};
