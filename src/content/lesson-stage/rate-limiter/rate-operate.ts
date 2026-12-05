import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Explain throttling and tune the rule": the conversation after a 429. A Rate limiter (100 per minute, the
// chapter’s quota) answers an over-quota request from the Clients with HTTP 429 and Retry-After: 30, plus quota headers
// (x-ratelimit-limit 100, x-ratelimit-remaining 0). Then 5,000 Clients are rejected in the same second and each is told
// 30 s: one Retry wait hourglass stands for all 5,000 identical waits. It runs out, all 5,000 come back together
// (5,000/s) and most are rejected again: a retry storm. Replayed with jitter of up to 10 s, each waits 30–40 s and the
// return spreads to about 500/s. Monitoring then counts allowed and rejected requests by rule, endpoint and client
// segment; after a new rule ships, load on the API service (checkout) falls while checkout rejects surge, so lower load
// alone isn’t success. Last, a new rule runs in shadow mode: nothing is rejected and Monitoring logs what it would
// have rejected; that delays protection, so it doesn’t suit a rule written during an active attack.
export const rateOperateStage: StageScene = {
  id: "rate-operate",
  intro: "Watch a rate limiter tell rejected clients when to come back, see 5,000 identical waits end in a retry storm, then see what operators measure and how a new rule is tried safely.",
  metrics: [
    { id: "rejected", label: "Rejected" },
    { id: "returning", label: "Returning" },
    { id: "wait", label: "Wait" },
  ],
  // One path, left to right: Clients, Rate limiter, API service. The Retry wait (an hourglass, no link: nothing travels
  // through it) stands in front of the Clients for the retry story, steps 2–4, as pt-retries’ Backoff does; it leaves
  // when Monitoring arrives for the operators’ steps. Monitoring stands in front of the API service, so the
  // Rate limiter’s cable to it runs straight down the floor; in front of the Rate limiter (the plan’s place) the cable
  // left by the face the Clients’ cable uses and read as a branch from the Clients, and on a phone it looped over the
  // row. Phone rows: Clients, Retry wait | Rate limiter | API service, Monitoring. The monitor is labelled Monitoring,
  // as in every chapter; its detail says what it counts here.
  nodes: [
    { id: "clients", role: "crowd", label: "Clients", detail: "5,000 callers", at: [0, 0] },
    { id: "wait", role: "timer", label: "Retry wait", detail: "30 s for all 5,000", at: [0, 1.65], appear: 1 },
    { id: "limiter", role: "limiter", label: "Rate limiter", detail: "100 per minute", at: [1, 0] },
    { id: "api", role: "web", label: "API service", detail: "checkout", at: [2, 0] },
    { id: "metrics", role: "monitor", label: "Monitoring", detail: "rejects by rule", at: [2, 1.65], appear: 4 },
  ],
  links: [
    { from: "clients", to: "limiter" },
    { from: "limiter", to: "api" },
    { from: "limiter", to: "metrics" },
  ],
  steps: [
    {
      title: "A 429 says when to try again",
      short: "429 reply",
      text: "One of the Clients has used its 100 requests this minute. Its next request gets HTTP 429 with Retry-After: 30, a wait in seconds, plus quota headers like GitHub’s x-ratelimit-remaining: 0, so it can pace itself. Queue instead only when the API’s contract allows delay.",
      facts: [["x-ratelimit-limit", "100"], ["x-ratelimit-remaining", "0"], ["Retry-After", "30 s"]],
      metrics: { rejected: 1, wait: "30 s" },
      changes: ["+ 429 · Retry-After: 30", "+ Quota headers: 100, 0 left"],
      events: [
        { type: "state", node: "clients", light: "on" },
        { type: "packet", path: ["clients", "limiter"], label: "request", with: true },
        { type: "state", node: "limiter", light: "on", readout: "100 of 100" },
        // The note before its message: under reduced motion a resting message keeps clear of earlier notes only.
        { type: "note", node: "clients", text: "429: wait 30 s" },
        { type: "packet", path: ["limiter", "clients"], label: "429 · Retry-After: 30", kind: "quiet", with: true },
      ],
    },
    {
      title: "5,000 clients get the same 30 s",
      short: "Same wait",
      text: "A retry storm is easy to cause. 5,000 Clients are rejected in the same second, and every one is told Retry-After: 30. They back off, but their waits are identical: one Retry wait stands for all 5,000, ending for all at once.",
      facts: [["Rejected", "5,000 in one second"], ["Each told", "wait 30 s"]],
      metrics: { rejected: 5000, returning: "in 30 s" },
      changes: ["+ 5,000 rejected in 1 s", "+ Retry wait: 30 s for all"],
      events: [
        { type: "state", node: "limiter", readout: "" },
        { type: "packet", path: ["clients", "limiter"], label: "5,000 requests" },
        { type: "state", node: "limiter", readout: "5,000 × 429" },
        { type: "note", node: "clients", text: "all told 30 s", with: true },
        { type: "packet", path: ["limiter", "clients"], label: "429 · Retry-After: 30", kind: "quiet", with: true },
        { type: "show", nodes: ["wait"] },
        { type: "state", node: "wait", light: "on", meter: 1, readout: "30 s", with: true },
      ],
    },
    {
      title: "All 5,000 return together 30 s later",
      short: "Retry storm",
      text: "The Retry wait runs out for all 5,000 Clients at once, so they come back in the same second and most are rejected again. One shared wait turned a burst of rejections into a retry storm: 5,000 requests a second at the Rate limiter.",
      facts: [["Back at", "30 s, all together"], ["Arriving", "5,000 in one second"]],
      metrics: { rejected: "most, again", returning: { n: 5000, unit: "/s", tone: "hot" } },
      changes: ["~ Retry wait runs out", "+ All 5,000 back at once", "~ Most rejected again"],
      events: [
        { type: "state", node: "wait", meter: 0.5, readout: "15 s" },
        { type: "state", node: "wait", meter: 0, readout: "0 s", gap: 500 },
        { type: "state", node: "limiter", light: "hot", readout: "5,000/s", tone: "hot", gap: 200 },
        { type: "note", node: "clients", text: "all 5,000 back at once", with: true },
        {
          type: "stream", every: 110, with: true, routes: [
            { path: ["clients", "limiter"], w: 4, kind: "hot" },
            { path: ["limiter", "clients"], w: 3, kind: "quiet" },
            { path: ["limiter", "api"], w: 1, kind: "work" },
          ],
        },
        { type: "note", node: "limiter", text: "retry storm", tone: "hot", gap: 700 },
      ],
    },
    {
      title: "Jitter spreads them to about 500/s",
      short: "Add jitter",
      text: "With jitter, each of the 5,000 rejected Clients adds a random extra delay of up to 10 seconds, so its wait is 30–40 seconds. The waits no longer end together, and the return spreads to about 500 a second instead of 5,000 in one.",
      facts: [["Jitter", "up to 10 s extra"], ["Return", "5,000 over 10 s"], ["Rate", "about 500/s"]],
      metrics: { rejected: 5000, returning: { n: 500, unit: "/s" }, wait: "30–40 s" },
      changes: ["+ Jitter: up to 10 s", "~ Waits 30–40 s", "~ About 500/s return"],
      events: [
        { type: "state", node: "limiter", light: "on", readout: "", tone: "" },
        { type: "state", node: "wait", meter: 1, detail: "30 s + up to 10 s", readout: "30–40 s", with: true },
        { type: "note", node: "clients", text: "+ up to 10 s at random", with: true },
        { type: "state", node: "wait", meter: 0.4, gap: 500 },
        {
          type: "stream", every: 380, with: true, routes: [
            { path: ["clients", "limiter"], w: 2 },
            { path: ["limiter", "clients"], w: 1, kind: "quiet" },
            { path: ["limiter", "api"], w: 1, kind: "work" },
          ],
        },
        { type: "state", node: "limiter", readout: "about 500/s", gap: 600 },
      ],
    },
    {
      title: "Count whom the rule blocks",
      short: "Count decisions",
      text: "Monitoring counts every decision, allowed and rejected, by rule, endpoint and client segment. It also measures decision latency, counter-store errors and load on the API service, so operators see both what the rule protects and whom it blocks.",
      facts: [["Count by", "rule, endpoint, segment"], ["Also measure", "latency, store errors"], ["Downstream", "API service load"]],
      metrics: { rejected: "by rule", returning: "—", wait: "—" },
      changes: ["− Retry wait", "+ Monitoring", "+ Rejects counted by rule"],
      events: [
        { type: "hide", nodes: ["wait"] },
        { type: "show", nodes: ["metrics"], with: true },
        // The decision Monitoring counts. The pill also spaces a phone’s rows: without one on the Rate limiter,
        // its cable to Monitoring looped up over the bottom row.
        { type: "state", node: "limiter", readout: "allow or 429", with: true },
        { type: "state", node: "metrics", light: "on" },
        { type: "state", node: "api", light: "work", with: true },
        {
          type: "stream", every: 300, with: true, routes: [
            { path: ["clients", "limiter", "api"], w: 2, kind: "work" },
            { path: ["limiter", "clients"], w: 1, kind: "quiet" },
            { path: ["limiter", "metrics"], w: 2 },
          ],
        },
        { type: "note", node: "metrics", text: "counted by rule", gap: 700 },
      ],
    },
    {
      title: "Lower load alone isn’t success",
      short: "False blocks",
      text: "A new rule ships. API service load falls, but Monitoring shows checkout rejects surging: real buyers may be blocked. A high reject rate can mean too strict a rule, an attack, or a key grouping unrelated users: watch false blocks, not just load.",
      facts: [["Protection", "API service load down"], ["False blocks", "checkout rejects up"], ["High rejects", "strict, attack or key"]],
      metrics: { rejected: "high" },
      changes: ["~ New rule ships", "~ API service load down", "+ Checkout rejects up"],
      events: [
        { type: "state", node: "limiter", readout: "new rule" },
        { type: "state", node: "api", readout: "load down", with: true },
        {
          type: "stream", every: 240, with: true, routes: [
            { path: ["clients", "limiter"], w: 3 },
            // Real buyers turned away are the rule’s harm here, so these rejects are orange.
            { path: ["limiter", "clients"], w: 3, kind: "hot" },
            { path: ["limiter", "api"], w: 1, kind: "work" },
            { path: ["limiter", "metrics"], w: 2 },
          ],
        },
        { type: "state", node: "metrics", light: "hot", gap: 700 },
        { type: "note", node: "metrics", text: "checkout rejects up", tone: "hot", with: true },
      ],
    },
    {
      title: "Try a new rule in shadow mode",
      short: "Shadow mode",
      text: "A new rule can start in shadow mode: the Rate limiter lets every request through, and Monitoring logs what the rule would have rejected. Shadow mode delays protection, so it doesn’t suit a rule written during an active attack.",
      facts: [["Shadow mode", "logs, rejects nothing"], ["Not for", "a rule during an attack"], ["Load-test", "boundary bursts, concurrency"]],
      metrics: { rejected: 0, returning: { n: 0, unit: "/s" }, wait: "none" },
      changes: ["~ New rule in shadow mode", "~ Nothing rejected", "+ Would-be rejects logged"],
      events: [
        { type: "state", node: "limiter", light: "work", readout: "shadow mode" },
        { type: "state", node: "metrics", light: "on", with: true },
        { type: "state", node: "api", readout: "", with: true },
        {
          type: "stream", every: 260, with: true, routes: [
            { path: ["clients", "limiter", "api"], w: 3, kind: "work" },
            { path: ["limiter", "metrics"], w: 1 },
          ],
        },
        { type: "note", node: "metrics", text: "would reject: logged", gap: 700 },
      ],
    },
  ],
};
