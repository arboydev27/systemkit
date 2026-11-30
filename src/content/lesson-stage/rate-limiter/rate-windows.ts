import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Pick the accuracy and memory tradeoff": a limit of 100 requests per minute per key. A fixed window's
// Window counter lets 100 at 12:00:59 and 100 at 12:01:00 all pass, 200 in about a second. A Sliding log stores a
// timestamp per admitted request (the 100 from 12:00:59), finds at 12:01:00 that the last 60 s already hold 100 and
// refuses the second 100, at 800 MB for one million clients (1M × 100 × 8 B) against about 16 MB for two counters.
// A sliding counter's Previous minute 80 and Current minute 30, 15 s in, give 80 × 0.75 + 30 = 90, under 100, which
// holds only if the 80 were spread evenly (all 80 in the last 15 s make 110). The last step replays the boundary
// burst through the lab's three window algorithms: Fixed window 200 pass, Sliding log 100, and Sliding counter, at
// 12:01:00, 100 × 1.0 + 0 = 100 (the lab spreads each burst over 6 s, so its Sliding counter admits 110).
export const rateWindowsStage: StageScene = {
  id: "rate-windows",
  intro: "Watch 100 requests at 12:00:59 and 100 at 12:01:00 meet a fixed window, a sliding log and a sliding counter, and see what each stores to decide.",
  metrics: [
    { id: "last", label: "Last 60 s" },
    { id: "rejected", label: "Rejected" },
    { id: "state", label: "Stored per key" },
  ],
  // One path, left to right: API client, Rate limiter, API service. The Minute window stands in front of the client
  // (no link: nothing travels through it), its sand the time left in the minute and its pill the clock. What the
  // limiter keeps stands in front of it on the same spot, one at a time: the Window counter, then the Sliding log with
  // its strip of timestamps lying below it (beside it, the strip would widen the view and shrink every part), then the
  // Previous minute with the Current minute beside it. The counters' pills are bare counts ("100", "80"): on a 375-wide
  // phone a wider pill over a counter sends the Rate limiter's link round it in a long detour. Phone rows: API client,
  // Minute window | Rate limiter, what it keeps (the strip under them) | API service, Current minute.
  nodes: [
    { id: "client", role: "client", label: "API client", detail: "one API key", at: [0, 0] },
    { id: "timer", role: "timer", label: "Minute window", detail: "60 s, then resets", at: [0, 1.65] },
    { id: "limiter", role: "limiter", label: "Rate limiter", detail: "100 per minute", at: [1, 0] },
    { id: "fixed", role: "counter", label: "Window counter", detail: "one per minute", at: [1, 1.65] },
    { id: "slog", role: "cache", label: "Sliding log", detail: "timestamps per key", at: [1, 1.65], appear: 2 },
    { id: "prev", role: "counter", label: "Previous minute", detail: "its final count", at: [1, 1.65], appear: 5 },
    { id: "curr", role: "counter", label: "Current minute", detail: "counting now", at: [2, 1.65], appear: 5 },
    { id: "api", role: "web", label: "API service", detail: "small backend", at: [2, 0] },
  ],
  links: [
    { from: "client", to: "limiter" },
    { from: "limiter", to: "api" },
    { from: "limiter", to: "fixed" },
    { from: "limiter", to: "slog" },
    { from: "limiter", to: "prev" },
    { from: "limiter", to: "curr" },
  ],
  // The strip stands for the newest of the 100 timestamps: offsets are request numbers, and older ones sit behind the
  // ellipsis (5 show on a wide screen, 3 on a phone). The bracket over them all is the rolling minute.
  logs: [{ id: "stamps", node: "slog", start: 95, side: "below", appear: 2 }],
  steps: [
    {
      title: "One counter per key per minute",
      short: "Fixed window",
      text: "A fixed window keeps one counter per key for each minute, and the limit is 100 per minute. At 12:00:59 the API client sends 100 requests. The Window counter reaches 100 of 100, and all 100 pass to the API service.",
      facts: [["Limit", "100 per minute"], ["Stored", "1 counter per key"]],
      metrics: { last: 100, rejected: 0, state: "1 counter" },
      changes: ["+ 100 requests at 12:00:59", "~ Window counter: 100 of 100"],
      events: [
        { type: "state", node: "timer", light: "on", meter: 0.02, readout: "12:00:59" },
        { type: "state", nodes: ["client", "limiter"], light: "on", with: true },
        { type: "packet", path: ["client", "limiter"], label: "100 requests" },
        { type: "packet", path: ["limiter", "fixed"], label: "INCR count" },
        { type: "state", node: "fixed", light: "on", readout: "100" },
        { type: "packet", path: ["limiter", "api"], label: "100 requests", kind: "work", with: true },
        { type: "state", node: "api", light: "work" },
        { type: "note", node: "api", text: "100 pass", tone: "work", with: true },
      ],
    },
    {
      title: "The reset lets 200 through in a second",
      short: "Boundary burst",
      text: "At 12:01:00 a new minute starts and the Window counter resets to 0, so 100 more requests pass: 200 in about a second. That is harmless for a monthly plan quota, and a real problem when the limit protects a small backend like this API service.",
      facts: [["12:00:59", "100 pass"], ["12:01:00", "100 pass"]],
      metrics: { last: { n: 200, tone: "hot" } },
      changes: ["~ Window counter resets to 0", "+ 100 more at 12:01:00", "~ 200 in about a second"],
      events: [
        { type: "state", node: "timer", meter: 1, readout: "12:01:00" },
        { type: "state", node: "fixed", readout: "0", with: true },
        { type: "note", node: "fixed", text: "reset → 100", with: true },
        { type: "packet", path: ["client", "limiter"], label: "100 more", gap: 500 },
        { type: "packet", path: ["limiter", "fixed"], label: "INCR count" },
        { type: "state", node: "fixed", readout: "100" },
        { type: "packet", path: ["limiter", "api"], label: "100 requests", kind: "hot", with: true },
        { type: "state", node: "api", light: "hot", tone: "hot", readout: "200 in about 1 s" },
        { type: "note", node: "api", text: "over the limit", tone: "hot", with: true },
      ],
    },
    {
      title: "A sliding log keeps every timestamp",
      short: "Sliding log",
      text: "Replay the burst with a Sliding log: the Rate limiter stores a timestamp for every request it admits. At 12:00:59 the 100 requests pass to the API service, and the log now holds 100 timestamps, all from 12:00:59.",
      facts: [["Checks", "the real last 60 s"], ["Stores", "a timestamp per request"]],
      metrics: { last: 100, rejected: 0, state: "100 timestamps" },
      changes: ["− Window counter", "+ Sliding log", "+ 100 timestamps from 12:00:59"],
      events: [
        { type: "hide", nodes: ["fixed"] },
        { type: "show", nodes: ["slog"] },
        { type: "state", node: "api", light: "idle", tone: "", readout: "", with: true },
        { type: "state", node: "timer", meter: 0.02, readout: "12:00:59", with: true },
        { type: "state", node: "slog", light: "on", with: true },
        { type: "packet", path: ["client", "limiter"], label: "100 requests" },
        { type: "packet", path: ["limiter", "slog"], label: "log 100 timestamps" },
        {
          type: "append", log: "stamps", with: true, records: [
            { text: "12:00:59" }, { text: "12:00:59" }, { text: "12:00:59" },
            { text: "12:00:59" }, { text: "12:00:59" }, { text: "12:00:59" },
          ],
        },
        { type: "packet", path: ["limiter", "api"], label: "100 requests", kind: "work", with: true },
        { type: "state", node: "api", light: "work" },
      ],
    },
    {
      title: "At 12:01:00 the last minute is already full",
      short: "Rolling minute",
      text: "At 12:01:00 the API client sends 100 more. The Sliding log counts the timestamps in the last 60 seconds and finds 100 already there, so all 100 new requests get a 429. It checks the true rolling minute, not the clock’s.",
      facts: [["12:00:59", "100 pass"], ["12:01:00", "100 get 429"]],
      metrics: { rejected: 100 },
      changes: ["+ 100 more at 12:01:00", "~ Last 60 s already hold 100", "~ 100 new requests get 429"],
      events: [
        { type: "state", node: "timer", meter: 1, readout: "12:01:00" },
        { type: "packet", path: ["client", "limiter"], label: "100 more", with: true },
        { type: "bracket", log: "stamps", id: "last", from: 95, to: 100, label: "last 60 s: 100" },
        { type: "packet", path: ["limiter", "client"], label: "429", kind: "quiet" },
        { type: "note", node: "client", text: "100 more get 429", with: true },
      ],
    },
    {
      title: "Every timestamp costs memory",
      short: "Memory",
      text: "The Sliding log’s precision costs memory: up to 100 timestamps per key, at 8 bytes each. For one million active clients that is 800 MB before overhead. Two counters per client take about 16 MB.",
      focus: ["slog"],
      frame: ["client", "timer", "limiter", "slog"],
      facts: [["Sliding log", "1M × 100 × 8 B = 800 MB"], ["Two counters", "about 16 MB"]],
      changes: ["~ 100 timestamps × 8 bytes per key", "+ 800 MB for 1M clients"],
      events: [
        { type: "state", node: "slog", readout: "800 MB" },
        { type: "note", node: "slog", text: "1M keys", with: true },
      ],
    },
    {
      title: "Weigh the previous minute by its overlap",
      short: "Sliding counter",
      // framed without the leaving Sliding log, so the camera moves once, to where the step ends
      frame: ["client", "timer", "limiter", "prev", "curr", "api"],
      text: "A sliding counter keeps two counters per key. The Previous minute saw 80 requests, the Current minute has 30, and we are 15 s in. The rolling minute still covers 75% of the previous one: 80 × 0.75 + 30 = 90, under 100, so the request passes.",
      facts: [["Previous", "80 × 0.75 = 60"], ["Current", "30"], ["Estimate", "90 of 100"]],
      metrics: { last: 90, rejected: 0, state: "2 counters" },
      changes: ["− Sliding log", "+ Previous minute: 80, Current minute: 30", "~ Estimate 90: the request passes"],
      events: [
        { type: "hide", nodes: ["slog"] },
        { type: "show", nodes: ["prev", "curr"] },
        { type: "state", node: "api", light: "idle", with: true },
        { type: "state", node: "timer", meter: 0.75, readout: "15 s in", with: true },
        { type: "state", node: "prev", light: "on", readout: "80", with: true },
        { type: "state", node: "curr", light: "on", readout: "30", with: true },
        { type: "packet", path: ["client", "limiter"], label: "request", with: true },
        { type: "packet", path: ["prev", "limiter"], label: "count 80", kind: "response" },
        { type: "packet", path: ["curr", "limiter"], label: "count 30", kind: "response", with: true },
        { type: "note", node: "limiter", text: "80 × 0.75 + 30 = 90" },
        { type: "packet", path: ["limiter", "api"], label: "request", kind: "work", with: true },
        { type: "state", node: "api", light: "work" },
      ],
    },
    {
      title: "The estimate assumes an even spread",
      short: "Even spread",
      text: "The weighting assumes the previous minute’s 80 requests were spread evenly. If all 80 came in its last 15 s, the real last 60 s hold 110 while the estimate still says 90. Choose it when approximation is acceptable; a hard rolling cap needs a stricter method.",
      facts: [["Estimate", "90"], ["Real last 60 s", "80 + 30 = 110"], ["Cloudflare", "wrote about using it"]],
      metrics: { last: { n: 110, tone: "hot" } },
      changes: ["~ All 80 in the previous minute’s last 15 s", "~ Real last 60 s: 110, estimate: 90"],
      events: [
        { type: "note", node: "limiter", text: "estimate: 90" },
        { type: "packet", path: ["client", "limiter", "api"], label: "request", kind: "hot" },
        { type: "state", node: "api", light: "hot", tone: "hot", readout: "110 in last 60 s" },
        { type: "note", node: "api", text: "all 80 in last 15 s", with: true },
      ],
    },
    {
      title: "Same burst, three algorithms",
      short: "Compare",
      text: "Pick an algorithm to replay the burst. Fixed window passes all 200 and stores 1 counter. Sliding log passes 100 and stores 100 timestamps. Sliding counter, at 12:01:00, counts the previous minute in full: 100 × 1.0 + 0 = 100, and refuses the second 100.",
      facts: [["Burst", "100 at 12:00:59, 100 at 12:01:00"], ["Lab, 6 s bursts", "Sliding counter: 110 pass"]],
      changes: ["− Previous and Current minute", "~ The boundary burst again"],
      events: [
        { type: "hide", nodes: ["prev", "curr"] },
        { type: "state", node: "timer", meter: 1, readout: "12:01:00", with: true },
        { type: "state", node: "api", light: "idle", tone: "", readout: "", with: true },
      ],
      control: {
        label: "Algorithm",
        options: [
          {
            label: "Fixed window",
            metrics: { last: { n: 200, tone: "hot" }, rejected: 0, state: "1 counter" },
            events: [
              { type: "show", nodes: ["fixed"] },
              { type: "state", node: "fixed", light: "on", readout: "100", with: true },
              { type: "state", node: "limiter", detail: "Fixed window", with: true },
              { type: "state", node: "api", light: "hot", tone: "hot", readout: "200 in about 1 s" },
              { type: "stream", every: 240, with: true, routes: [{ path: ["client", "limiter", "api"], kind: "hot" }] },
              { type: "note", node: "api", text: "all 200 pass", tone: "hot", gap: 500 },
            ],
          },
          {
            label: "Sliding log",
            metrics: { last: 100, rejected: 100, state: "100 timestamps" },
            events: [
              { type: "show", nodes: ["slog"] },
              { type: "state", node: "slog", readout: "", with: true },
              { type: "state", node: "limiter", detail: "Sliding log", with: true },
              { type: "state", node: "api", light: "work", readout: "100 in last 60 s" },
              {
                type: "stream", every: 260, with: true, routes: [
                  { path: ["client", "limiter"] },
                  { path: ["limiter", "client"], kind: "quiet" },
                ],
              },
              { type: "note", node: "client", text: "100 more get 429", gap: 500 },
            ],
          },
          {
            label: "Sliding counter",
            metrics: { last: 100, rejected: 100, state: "2 counters" },
            events: [
              { type: "show", nodes: ["prev", "curr"] },
              { type: "state", node: "prev", readout: "100", with: true },
              { type: "state", node: "curr", readout: "0", with: true },
              { type: "state", node: "limiter", detail: "Sliding counter", with: true },
              { type: "state", node: "api", light: "work", readout: "100 in last 60 s" },
              {
                type: "stream", every: 260, with: true, routes: [
                  { path: ["client", "limiter"] },
                  { path: ["limiter", "client"], kind: "quiet" },
                ],
              },
              { type: "note", node: "limiter", text: "100 × 1.0 + 0 = 100", gap: 500 },
            ],
          },
        ],
      },
    },
  ],
};
