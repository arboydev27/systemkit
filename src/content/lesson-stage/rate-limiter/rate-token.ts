import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Allow controlled bursts with tokens": a Token bucket with capacity 10 and a refill of 2 tokens a second
// stands between an API client and the API service. After idle time it is full; at 0 s a burst of 10 takes every
// token; at 1.5 s it has earned 3 (1.5 × 2); four arrive, three pass and the 4th gets a 429 (13 passed so far). No
// timer refills it: it stores its count and last update time and works out the refill when a request arrives, capped
// at 10, so a minute admits at most 10 + 120 = 130. Then a Leaky bucket takes its place: 20 queued requests drain at
// 5 a second, the last waits 4 s, and a 21st finds the queue full and is rejected.
export const rateTokenStage: StageScene = {
  id: "rate-token",
  intro: "Watch a token bucket spend a burst of 10 tokens and earn them back at 2 a second, then a leaky bucket queue requests and let them out at a steady pace.",
  metrics: [
    { id: "time", label: "Time" },
    { id: "tokens", label: "Tokens" },
    { id: "passed", label: "Passed" },
  ],
  // One path, left to right: API client, the bucket, API service. The Leaky bucket takes the Token bucket's place in
  // step 6. Phone rows: API client | Token bucket or Leaky bucket | API service. The bucket's fill is tokens ÷ 10; its
  // drawn tokens follow the fill (8 at most), so the count lives in the pill and the chip.
  nodes: [
    { id: "client", role: "client", label: "API client", detail: "one API key", at: [0, 0] },
    { id: "bucket", role: "bucket", label: "Token bucket", detail: "capacity 10, 2/s", at: [1, 0] },
    { id: "leaky", role: "queue", label: "Leaky bucket", detail: "20 slots, 5/s out", at: [1, 0], appear: 5, opts: { items: 0 } },
    { id: "api", role: "web", label: "API service", detail: "protected system", at: [2, 0] },
  ],
  links: [
    { from: "client", to: "bucket" },
    { from: "bucket", to: "api" },
    { from: "client", to: "leaky" },
    { from: "leaky", to: "api" },
  ],
  steps: [
    {
      title: "A full bucket holds 10 tokens",
      short: "Full bucket",
      text: "The Token bucket holds up to 10 tokens and refills at 2 a second, never past 10. Each request takes one token if one is left; with none left, it is throttled. After idle time the bucket is full: 10 of 10.",
      facts: [["Capacity", "10 tokens"], ["Refill", "2 per second"], ["A request", "costs 1 token"]],
      metrics: { time: "0 s", tokens: { n: 10, unit: " of 10" }, passed: 0 },
      changes: ["+ Token bucket: 10 of 10", "~ Refills 2 a second, up to 10"],
      events: [
        { type: "state", node: "bucket", light: "on", meter: 1, readout: "10 of 10" },
        { type: "note", node: "bucket", text: "2 a second, up to 10", gap: 400 },
      ],
    },
    {
      title: "A burst of 10 empties it",
      short: "Burst",
      text: "At 0 seconds the bucket is full and 10 requests arrive at once. Each takes a token, so all 10 pass to the API service and the bucket is left with none. Its capacity sets the largest burst.",
      facts: [["Burst", "10 at 0 s"], ["Tokens left", "0 of 10"]],
      metrics: { tokens: { n: 0, unit: " of 10" }, passed: 10 },
      changes: ["+ 10 requests at 0 s", "~ Tokens: 10 → 0"],
      events: [
        { type: "state", node: "client", light: "on" },
        { type: "packet", path: ["client", "bucket"], label: "10 requests" },
        { type: "state", node: "bucket", meter: 0, readout: "0 of 10" },
        { type: "packet", path: ["bucket", "api"], label: "10 requests", kind: "work", with: true },
        { type: "state", node: "api", light: "work" },
        { type: "note", node: "api", text: "10 pass", tone: "work", with: true },
      ],
    },
    {
      title: "1.5 seconds later it holds 3",
      short: "Refill",
      text: "No requests come for 1.5 seconds. The tap drips 2 tokens a second into the Token bucket, so it has earned 3: 1.5 × 2 = 3. Refill sets the long-run pace, about 2 requests a second.",
      focus: ["bucket"],
      frame: ["client", "bucket", "api"],
      facts: [["Refill", "1.5 s × 2 = 3"], ["Long-run pace", "about 2 a second"]],
      metrics: { time: "1.5 s", tokens: { n: 3, unit: " of 10" } },
      changes: ["~ 1.5 s pass", "+ 3 tokens earned"],
      events: [
        { type: "state", nodes: ["client", "api"], light: "idle" },
        { type: "state", node: "bucket", meter: 0.1, readout: "1 of 10", gap: 500 },
        { type: "state", node: "bucket", meter: 0.2, readout: "2 of 10", gap: 500 },
        { type: "state", node: "bucket", meter: 0.3, readout: "3 of 10", gap: 500 },
        { type: "note", node: "bucket", text: "1.5 s × 2 = 3", with: true },
      ],
    },
    {
      title: "Four arrive: three pass, one is refused",
      short: "Three pass",
      text: "At 1.5 seconds four requests arrive. Three take the 3 tokens and pass to the API service; the 4th finds the bucket empty and gets a 429. 13 requests have passed so far.",
      facts: [["Arrive", "4 requests"], ["Pass", "3, one per token"], ["Throttled", "the 4th: 429"]],
      metrics: { tokens: { n: 0, unit: " of 10" }, passed: 13 },
      changes: ["+ 4 requests at 1.5 s", "~ 3 pass, the 4th gets 429", "~ Tokens: 3 → 0"],
      events: [
        { type: "state", node: "client", light: "on" },
        { type: "packet", path: ["client", "bucket"], label: "4 requests" },
        { type: "state", node: "bucket", meter: 0, readout: "0 of 10" },
        { type: "packet", path: ["bucket", "api"], label: "3 requests", kind: "work", with: true },
        { type: "packet", path: ["bucket", "client"], label: "429", kind: "quiet", with: true },
        { type: "state", node: "api", light: "work" },
        { type: "note", node: "api", text: "3 pass", tone: "work", with: true },
        { type: "note", node: "client", text: "4th request: 429", with: true },
      ],
    },
    {
      title: "No timer: refill on arrival, capped at 10",
      short: "Lazy refill",
      text: "No background timer adds tokens. The Token bucket stores its count and last update time, and works out the refill when a request arrives, never past 10. So a full minute admits at most 130: the starting 10 plus 60 × 2 = 120 from refill.",
      facts: [["Stored", "count + last time"], ["Per minute", "10 + 120 = 130"], ["Amazon API Gateway", "a rate and a burst"]],
      metrics: { time: "60 s", passed: { n: 130, unit: " max" } },
      changes: ["~ Refill worked out on arrival", "~ At most 130 a minute"],
      events: [
        { type: "state", node: "bucket", readout: "count + time" },
        { type: "state", node: "api", light: "work", with: true },
        { type: "stream", every: 500, with: true, routes: [{ path: ["client", "bucket", "api"], kind: "work" }] },
        { type: "note", node: "bucket", text: "refill on arrival, max 10", gap: 600 },
      ],
    },
    {
      title: "A leaky bucket drains at a steady 5/s",
      short: "Leaky bucket",
      text: "If the API service can’t absorb a burst, a full Token bucket is a poor fit: it releases all 10 at once. A Leaky bucket queues requests and drains them at a steady 5 a second, as NGINX’s limit_req does. With 20 queued at 0 s, the last waits 4 s.",
      facts: [["Queue", "room for 20"], ["Drain", "5 per second"], ["Last waits", "20 ÷ 5 = 4 s"]],
      metrics: { time: "0 s", tokens: "—", passed: { n: 5, unit: "/s" } },
      changes: ["− Token bucket", "+ Leaky bucket: 20 queued", "~ Drains 5 a second"],
      events: [
        { type: "hide", nodes: ["bucket"] },
        { type: "show", nodes: ["leaky"], with: true },
        { type: "state", node: "api", detail: "can’t take bursts", light: "idle", with: true },
        { type: "packet", path: ["client", "leaky"], label: "20 requests" },
        { type: "state", node: "leaky", light: "on", readout: "20 queued", opts: { items: 4 } },
        { type: "stream", every: 200, routes: [{ path: ["leaky", "api"], kind: "work" }] },
        { type: "state", node: "api", light: "work", with: true },
        { type: "note", node: "leaky", text: "last waits 4 s", gap: 700 },
        { type: "note", node: "api", text: "steady 5 a second", tone: "work", with: true },
      ],
    },
    {
      title: "A full queue still has to refuse",
      short: "Queue full",
      text: "A 21st request arrives while all 20 wait. The queue is full, so it gets a 429, or another explicit policy handles it. The Leaky bucket gives the API service a smooth 5 a second, but every queued request pays in delay, up to 4 s here.",
      facts: [["Queue full", "reject, or another policy"], ["Output", "a steady 5 per second"], ["Price", "queue delay, up to 4 s"]],
      changes: ["+ 21st request rejected", "~ Smooth output, with queue delay"],
      events: [
        { type: "stream", every: 200, routes: [{ path: ["leaky", "api"], kind: "work" }] },
        { type: "packet", path: ["client", "leaky"], label: "21st request", with: true },
        { type: "state", node: "leaky", readout: "20 of 20" },
        { type: "packet", path: ["leaky", "client"], label: "429", kind: "quiet", with: true },
        { type: "note", node: "leaky", text: "queue full" },
        { type: "note", node: "client", text: "21st request: 429", with: true },
      ],
    },
  ],
};
