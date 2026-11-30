import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Make each decision atomic": a timeline of three lifelines, Worker A, Shared counter (a Redis key) and Worker
// B, so every message goes between neighbours. The limit is 100 per minute and the counter reads 99: both workers GET
// 99, both decide 99 < 100, A writes SET 100 and allows the 100th, B writes SET 100 too and allows the 101st, so 101
// are admitted while the counter says 100. Replayed with INCR, which returns the new value: A gets 100 and allows, B
// gets 101 and returns 429 (the counter ends at 101, admitted 100). Replayed with the check and update in one Lua
// script (the lesson's reason for scripts is a token bucket's several fields; the picture keeps the 99 race so its
// numbers agree): A's script reads 99 and sets 100 while B's waits, then B's is rejected. Replayed for expiry: A's INCR
// starts a new window's key at 1 and A dies before its separate EXPIRE, so the key never expires; once the count passes
// 100, B's INCR returns 101 and that client is blocked for good. Last, the store goes down: Worker A, serving product
// search, fails open; Worker B, sending SMS codes (rq15), fails closed with a 429. Each worker's policy is in its
// detail ("search: fail open", "SMS: fail closed"; a load pill there would widen the heads' column and shrink the whole
// wide drawing) and its marks stay short ("allow", "429"), so on a phone neither pill lies across the store's "store
// down" sleeve. The expiry run starts "never expires" three quarters of a beat after the crash, so the crash's pill
// keeps clear of the sleeve on a phone, and B's later INCR and its 101 take three quarters of a beat each, so its last
// mark lands at 5, half a beat before the scene's longest run ends (a mark at the very end hangs past the rails and the
// wide camera zooms out for it). The clock runs (no ticks); runs of 6, 3, 4, 5.5 and 2 beats (A allows half a beat
// after its write lands, so on a 375 phone its pill and the counter's "100" don't push each other out of order). A
// `state` runs before the timeline items it goes with (then `with: true`) or after them, never beside them.
export const rateAtomicStage: StageScene = {
  id: "rate-atomic",
  layout: "timeline",
  intro: "Watch two limiter workers both claim the last slot under a limit of 100, then replay the race with INCR, a Lua script, a lost expiry and a store that goes down.",
  metrics: [
    { id: "count", label: "Counter" },
    { id: "admitted", label: "Admitted" },
  ],
  nodes: [
    { id: "a", role: "limiter", label: "Worker A", detail: "limiter worker", at: [0, 0] },
    { id: "count", role: "counter", label: "Shared counter", detail: "Redis key", at: [1, 0] },
    { id: "b", role: "limiter", label: "Worker B", detail: "limiter worker", at: [2, 0] },
  ],
  links: [],
  steps: [
    {
      title: "Both workers read 99",
      short: "Both read",
      text: "One client may make 100 requests per minute, and its shared counter reads 99. Worker A and Worker B each hold one of its requests. Both send GET count at the same moment, both read 99, and each decides 99 < 100: allow.",
      metrics: { count: 99, admitted: { n: 99, unit: " of 100" } },
      facts: [["Limit", "100 per minute"], ["Both read", "99"]],
      changes: ["+ A reads 99", "+ B reads 99", "+ Both decide to allow"],
      events: [
        { type: "state", nodes: ["a", "b"], light: "on" },
        { type: "state", node: "count", light: "on", readout: "99", with: true },
        { type: "packet", path: ["a", "count"], label: "GET count", gap: 160 },
        { type: "packet", path: ["b", "count"], label: "GET count", with: true },
        { type: "packet", path: ["count", "a"], label: "99", kind: "response" },
        { type: "packet", path: ["count", "b"], label: "99", kind: "response", with: true },
        { type: "mark", node: "a", text: "99 < 100: allow" },
        { type: "mark", node: "b", text: "99 < 100: allow", with: true },
      ],
    },
    {
      title: "A writes 100 and allows its request",
      short: "A writes",
      text: "Worker A writes back SET 100 and lets its request through: the 100th, exactly the limit. Worker B still holds the 99 it read, and nothing tells it the counter has moved.",
      focus: ["a", "count"],
      metrics: { count: 100, admitted: { n: 100, unit: " of 100" } },
      facts: [["A’s request", "the 100th"]],
      changes: ["~ Counter 100", "+ A’s request allowed"],
      events: [
        { type: "packet", path: ["a", "count"], label: "SET 100" },
        { type: "mark", node: "count", text: "100", tone: "work" },
        { type: "mark", node: "a", text: "allowed: 100th", tone: "work", t: 4 },
        { type: "state", node: "count", readout: "100" },
      ],
    },
    {
      title: "B writes 100 too: 101 get in",
      short: "B overwrites",
      text: "Worker B writes the 100 it worked out from its stale read and lets its request through too. Two requests passed, so 101 were admitted while the counter says 100. With one process owning a counter, a local atomic variable is enough; the race appears once workers share state.",
      metrics: { admitted: { n: 101, unit: " of 100", tone: "hot" } },
      facts: [["Counter says", "100"], ["Admitted", "101"]],
      changes: ["~ Counter 100 again", "+ B’s request allowed", "~ 101 admitted"],
      events: [
        { type: "packet", path: ["b", "count"], label: "SET 100" },
        { type: "mark", node: "count", text: "100 again", tone: "hot" },
        { type: "mark", node: "b", text: "allowed: 101st", tone: "hot", with: true },
      ],
    },
    {
      title: "INCR counts and answers in one step",
      short: "INCR",
      text: "Replay the race with INCR, which Redis runs atomically and which returns the new value, so a worker increments first and rejects above the limit. A gets 100 and allows; B gets 101 and returns 429. Calling INCR after a separate GET does not solve the race.",
      metrics: { count: 101, admitted: { n: 100, unit: " of 100" } },
      facts: [["INCR returns", "the new value"], ["GET, then INCR", "still races"]],
      changes: ["~ Both send INCR", "+ A gets 100: allowed", "+ B gets 101: 429"],
      events: [
        { type: "state", node: "count", readout: "99" },
        { type: "rewind", with: true },
        { type: "packet", path: ["a", "count"], label: "INCR", gap: 160 },
        { type: "packet", path: ["b", "count"], label: "INCR", with: true },
        { type: "packet", path: ["count", "a"], label: "100", kind: "response" },
        { type: "packet", path: ["count", "b"], label: "101", kind: "response", t: 1.5, with: true },
        { type: "mark", node: "a", text: "100 ≤ 100: allow", tone: "work", t: 2 },
        { type: "mark", node: "b", text: "101 > 100: 429", tone: "quiet", t: 2.5 },
        { type: "state", node: "count", readout: "101" },
      ],
    },
    {
      title: "A Lua script runs without interleaving",
      short: "Lua script",
      text: "A token bucket reads and writes several fields, so it needs a short Lua script. Redis runs a script without interleaving other commands: here A’s reads 99 and sets 100 while B’s waits, then finds 100 and rejects. Keep scripts short: a slow one delays everyone.",
      metrics: { count: 100, admitted: { n: 100, unit: " of 100" } },
      facts: [["Token bucket", "several fields"], ["Slow script", "delays everyone"]],
      changes: ["~ Check and update in one script", "+ B’s script waits", "+ B’s request rejected"],
      events: [
        { type: "state", node: "count", readout: "99" },
        { type: "rewind", with: true },
        { type: "packet", path: ["a", "count"], label: "run script", gap: 160 },
        { type: "packet", path: ["b", "count"], label: "run script", with: true },
        { type: "span", id: "lua", node: "count", label: "Lua script", tone: "work" },
        { type: "span", id: "wait", node: "b", label: "waits", tone: "quiet", with: true },
        { type: "mark", node: "count", text: "99 → 100", tone: "work", t: 1.5 },
        { type: "span", id: "lua", end: true, t: 2.5 },
        { type: "span", id: "wait", end: true, with: true },
        { type: "packet", path: ["count", "a"], label: "allow", kind: "response" },
        { type: "packet", path: ["count", "b"], label: "reject", kind: "quiet", t: 3, with: true },
        { type: "state", node: "count", readout: "100" },
      ],
    },
    {
      title: "Set the expiry with the count",
      short: "Expiry",
      text: "Expiry reclaims counters. Worker A’s INCR starts a new window’s key at 1, then A dies before its separate EXPIRE, so the key never expires. The count never resets: once it passes 100, Worker B’s INCR returns 101 and that client is blocked for good. Set both together.",
      metrics: { count: 101, admitted: { n: 100, unit: " of 100" } },
      facts: [["Fix", "INCR + EXPIRE together"]],
      changes: ["+ New key at 1", "− Worker A dies before EXPIRE", "+ Key never expires", "+ Client blocked for good"],
      events: [
        { type: "state", node: "count", readout: "" },
        { type: "rewind", with: true },
        { type: "packet", path: ["a", "count"], label: "INCR", gap: 160 },
        { type: "packet", path: ["count", "a"], label: "1", kind: "response" },
        { type: "state", node: "count", readout: "1", gap: 0 },
        { type: "mark", node: "a", text: "dies before EXPIRE", tone: "hot" },
        { type: "state", node: "a", light: "hot", tone: "hot", down: true, gap: 0 },
        { type: "span", id: "ttl", node: "count", label: "never expires", tone: "hot", t: 2.75, gap: 160 },
        { type: "packet", path: ["b", "count"], label: "INCR", t: 3.5, dur: 0.75 },
        { type: "packet", path: ["count", "b"], label: "101", kind: "response", dur: 0.75 },
        { type: "state", node: "count", readout: "101", gap: 0 },
        { type: "mark", node: "b", text: "429 for good", tone: "hot" },
      ],
    },
    {
      title: "Choose fail-open or fail-closed per endpoint",
      short: "Store down",
      text: "If the store fails, each endpoint needs an explicit policy. Worker A serves product search, a low-risk read, so it fails open and allows. Worker B sends SMS codes, expensive and open to abuse, so it fails closed with a 429. Monitor store latency: every enforced request may depend on it.",
      metrics: { count: "down", admitted: "search only" },
      facts: [["Product search", "fail open"], ["Send SMS code", "fail closed"]],
      changes: ["~ Store down", "+ Search fails open", "+ SMS codes fail closed"],
      events: [
        { type: "state", node: "a", light: "on", tone: "", down: false, detail: "search: fail open" },
        { type: "state", node: "b", detail: "SMS: fail closed", with: true },
        { type: "state", node: "count", light: "hot", tone: "hot", down: true, readout: "", with: true },
        { type: "rewind", with: true },
        { type: "span", id: "out", node: "count", label: "store down", tone: "hot", t: 0, gap: 160 },
        { type: "packet", path: ["a", "count"], label: "INCR", t: 0.5, lost: true },
        { type: "packet", path: ["b", "count"], label: "INCR", lost: true, with: true },
        { type: "mark", node: "a", text: "allow", tone: "work" },
        { type: "mark", node: "b", text: "429", tone: "quiet", with: true },
      ],
    },
  ],
};
