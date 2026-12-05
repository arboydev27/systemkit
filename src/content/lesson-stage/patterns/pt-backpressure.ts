import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Decide what happens when the queue is full": a Batch importer sends 1,200 jobs a second into a Job queue
// whose Workers finish 1,000, so the backlog grows by 200 a second. With no limit it holds 120,000 jobs after
// 10 minutes and a new job waits 2 minutes. A limit of 5,000 jobs (about 5 s at 1,000/s) makes the overload visible:
// 200 jobs a second don't fit. Then four policies for those 200/s, each with the producer that fits it: backpressure
// slows the Batch importer to 1,000/s, the queue rejects API callers with an explicit error, drops the oldest of the
// Phones' live locations, and spills the Order service's jobs to a Disk queue that is still filling.
export const ptBackpressureStage: StageScene = {
  id: "pt-backpressure",
  intro: "Watch a queue fill when jobs arrive faster than workers finish, then choose what happens at its limit.",
  metrics: [
    { id: "arrivals", label: "Arrivals" },
    { id: "backlog", label: "Backlog" },
    { id: "wait", label: "New job waits" },
  ],
  // One path, left to right: the producer, the Job queue, the Workers. The producer slot [0,0] holds a different
  // producer from step 5 on, each replacing the one before. The Disk queue stands below the Job queue in step 7.
  // Phone rows: producer | Job queue (with the Disk queue beside it in step 7) | Workers.
  nodes: [
    { id: "importer", role: "web", label: "Batch importer", detail: "reads a file", at: [0, 0] },
    { id: "callers", role: "crowd", label: "API callers", detail: "people on HTTP", at: [0, 0], appear: 4 },
    { id: "phones", role: "phone", label: "Phones", detail: "live locations", at: [0, 0], appear: 5, opts: { many: true } },
    { id: "orders", role: "web", label: "Order service", detail: "work must survive", at: [0, 0], appear: 6 },
    { id: "queue", role: "queue", label: "Job queue", detail: "no limit", at: [1, 0], opts: { items: 0 } },
    { id: "workers", role: "worker", label: "Workers", detail: "finish 1,000/s", at: [2, 0] },
    { id: "disk", role: "disk", label: "Disk queue", detail: "spilled jobs", at: [1, 1.5], appear: 6 },
  ],
  links: [
    { from: "importer", to: "queue" },
    { from: "callers", to: "queue" },
    { from: "phones", to: "queue" },
    { from: "orders", to: "queue" },
    { from: "queue", to: "workers" },
    { from: "queue", to: "disk" },
  ],
  steps: [
    {
      title: "Jobs arrive faster than workers finish",
      short: "Falling behind",
      text: "The Batch importer sends 1,200 jobs a second into the Job queue, and the Workers finish 1,000. A queue smooths a burst only if arrivals stay below the service rate on average. Here the backlog grows by 200 every second.",
      facts: [["In", "1,200 jobs/s"], ["Out", "1,000 jobs/s"]],
      metrics: { arrivals: { n: 1200, unit: "/s" }, backlog: "+200/s", wait: "rising" },
      changes: ["+ 1,200 jobs/s arrive", "+ Workers finish 1,000/s", "~ Backlog grows 200/s"],
      events: [
        { type: "state", node: "importer", light: "on", readout: "1,200/s" },
        { type: "state", node: "workers", light: "work", readout: "1,000/s", with: true },
        { type: "state", node: "queue", light: "on", with: true },
        {
          type: "stream", every: 220, routes: [
            { path: ["importer", "queue"], w: 6 },
            { path: ["queue", "workers"], w: 5, kind: "work" },
          ],
        },
        { type: "state", node: "queue", opts: { items: 1 }, gap: 900 },
        { type: "state", node: "queue", opts: { items: 2 }, readout: "+200 jobs/s", gap: 900 },
      ],
    },
    {
      title: "An unbounded queue hides the overload",
      short: "No limit",
      text: "The Job queue has no limit. After 10 minutes it holds 120,000 jobs, and a new job waits 2 minutes. This goes on until memory runs out or every job is too old to matter: the queue hides the overload rather than fixing it.",
      facts: [["After 10 min", "200/s × 600 s = 120,000"], ["New job waits", "120,000 ÷ 1,000/s = 2 min"]],
      metrics: { backlog: { n: 120000, tone: "hot" }, wait: { n: 2, unit: " min", tone: "hot" } },
      changes: ["~ 10 minutes pass", "~ 120,000 jobs queued", "~ New job waits 2 min"],
      events: [
        {
          type: "stream", every: 220, routes: [
            { path: ["importer", "queue"], w: 6 },
            { path: ["queue", "workers"], w: 5, kind: "work" },
          ],
        },
        { type: "state", node: "queue", opts: { items: 3 }, gap: 700 },
        { type: "state", node: "queue", light: "hot", tone: "hot", opts: { items: 4 }, readout: "120,000 jobs", gap: 700 },
        { type: "note", node: "queue", text: "new job waits 2 min", tone: "hot", with: true },
      ],
    },
    {
      title: "Size the bound from the wait",
      short: "Set a limit",
      text: "Instead, a limit makes the overload visible. Size it from the wait you can accept: at 1,000 a second, a limit of 5,000 jobs means about 5 seconds of waiting at most. Now the Job queue is full, and 200 jobs a second don’t fit.",
      facts: [["Workers finish", "1,000/s"], ["Limit", "5,000 jobs"], ["Longest wait", "about 5 s"]],
      metrics: { backlog: 5000, wait: { n: 5, unit: " s" } },
      changes: ["+ Limit: 5,000 jobs", "~ Longest wait about 5 s", "~ 200 jobs/s don’t fit"],
      events: [
        { type: "state", node: "queue", detail: "limit 5,000", light: "on", tone: "", readout: "5,000 jobs" },
        {
          type: "stream", every: 220, routes: [
            { path: ["importer", "queue"], w: 6 },
            { path: ["queue", "workers"], w: 5, kind: "work" },
          ],
        },
        { type: "note", node: "queue", text: "full: 200/s don’t fit", gap: 900 },
      ],
    },
    {
      title: "Backpressure slows a producer that can",
      short: "Slow the producer",
      text: "Backpressure is a signal telling producers to slow down. The Batch importer reads a file, so it can wait: it drops to 1,000 jobs a second and nothing is lost. Block the producer like this when it can wait and the data matters.",
      facts: [["Signal", "slow down"], ["Use when", "the producer can wait"]],
      metrics: { arrivals: { n: 1000, unit: "/s" } },
      changes: ["+ Slow-down signal", "~ Importer sends 1,000/s", "~ Nothing lost"],
      events: [
        { type: "packet", path: ["queue", "importer"], label: "slow down" },
        { type: "state", node: "importer", readout: "1,000/s" },
        { type: "note", node: "importer", text: "waits; nothing lost", tone: "work", with: true },
        {
          type: "stream", every: 240, with: true, routes: [
            { path: ["importer", "queue"], w: 1 },
            { path: ["queue", "workers"], w: 1, kind: "work" },
          ],
        },
      ],
    },
    {
      title: "Reject when a person is waiting",
      short: "Reject new work",
      text: "API callers are people on HTTP, who can’t be slowed without holding their connections open until they give up. So the Job queue rejects the 200 a second that don’t fit with an explicit error, and each caller decides what to do next.",
      facts: [["Rejected", "200/s, explicit error"], ["Use when", "the caller can decide"]],
      metrics: { arrivals: { n: 1200, unit: "/s" } },
      changes: ["− Batch importer", "+ API callers, 1,200 req/s", "+ Error: queue full, 200/s"],
      events: [
        { type: "hide", nodes: ["importer"] },
        { type: "show", nodes: ["callers"] },
        { type: "state", node: "callers", light: "on", readout: "1,200/s", with: true },
        {
          type: "stream", every: 200, routes: [
            { path: ["callers", "queue"], w: 6 },
            { path: ["queue", "workers"], w: 5, kind: "work" },
            // The rejection is the chosen policy doing its job, so it is quiet with an ink note, as rate-token’s full
            // Leaky bucket refuses its 21st request; orange stays for the overload this step contains.
            { path: ["queue", "callers"], w: 1, kind: "quiet" },
          ],
        },
        { type: "packet", path: ["queue", "callers"], label: "error: queue full", kind: "quiet", gap: 500 },
        { type: "note", node: "queue", text: "200/s rejected" },
      ],
    },
    {
      title: "Drop the oldest when fresh data replaces it",
      short: "Drop the oldest",
      text: "Phones send live locations, and fresh data replaces stale data. So at the limit the Job queue drops its oldest location to make room for the newest, 200 a second. The Workers spend their time on the newest positions.",
      facts: [["Dropped", "oldest, 200/s"], ["Use when", "fresh replaces stale"]],
      changes: ["− API callers", "+ Phones: live locations", "~ Oldest dropped, 200/s"],
      events: [
        { type: "hide", nodes: ["callers"] },
        { type: "show", nodes: ["phones"] },
        { type: "state", node: "phones", light: "on", readout: "1,200/s", with: true },
        {
          type: "stream", every: 220, routes: [
            { path: ["phones", "queue"], w: 6 },
            { path: ["queue", "workers"], w: 5, kind: "work" },
          ],
        },
        { type: "packet", path: ["phones", "queue"], label: "new location", gap: 500 },
        { type: "note", node: "queue", text: "oldest location dropped" },
      ],
    },
    {
      title: "Spill to disk: a larger queue, still filling",
      short: "Spill to disk",
      text: "The Order service’s work must survive, so jobs past the limit spill to the Disk queue, 200 a second. Disk is a larger queue with its own limit and a backlog to repay. Depth still reads 5,000, so watch the oldest job’s age.",
      facts: [["Spilled", "200 jobs/s to disk"], ["Disk", "its own limit"], ["Watch", "oldest-job age"]],
      metrics: { backlog: "5,000 + disk", wait: "growing" },
      changes: ["− Phones", "+ Order service", "+ Disk queue: +200 jobs/s"],
      events: [
        { type: "hide", nodes: ["phones"] },
        { type: "show", nodes: ["orders", "disk"] },
        { type: "state", node: "orders", light: "on", readout: "1,200/s", with: true },
        { type: "state", node: "disk", light: "on", with: true },
        {
          type: "stream", every: 200, routes: [
            { path: ["orders", "queue"], w: 6 },
            { path: ["queue", "workers"], w: 5, kind: "work" },
            { path: ["queue", "disk"], w: 1 },
          ],
        },
        { type: "state", node: "disk", readout: "+200 jobs/s", gap: 900 },
        { type: "note", node: "queue", text: "watch oldest-job age", gap: 600 },
      ],
    },
  ],
};
