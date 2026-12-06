import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Stop slow work from spreading": a Page server with 200 threads calls Recommendations 100 times a second.
// Recommendations hangs with no timeout, and the pool is gone in 2 s (200 ÷ 100/s), so every page stalls. A 1-second
// Timeout caps the threads held by the call at about 100 (100/s × 1 s). A Circuit breaker in the page server opens:
// calls fail at once, Recommendations gets room to recover, and pages render without recs. After a pause it goes
// half-open, trial calls succeed, and it closes. Then the server's own defense: a Load shedder admits what the 200
// threads can finish (200 in flight) and sends the rest a fast 503, shedding recommendations before checkout.
export const ptProtectStage: StageScene = {
  id: "pt-protect",
  intro: "Watch a hanging dependency drain a page server’s threads, then the timeout, breaker and shedding that contain it.",
  metrics: [
    { id: "threads", label: "Threads held" },
    { id: "breaker", label: "Breaker" },
    { id: "pages", label: "Pages" },
  ],
  // One path, left to right: Visitors, Page server, Recommendations. The Timeout stands in front of the Page server
  // with no link (nothing travels through it). The Circuit breaker arrives between the Page server and
  // Recommendations, which moves on a tier. For shedding, the caller's defences and Recommendations leave the view,
  // and the Load shedder takes the Page server's place in front of it.
  // Phone rows: Visitors | Page server, Timeout | Circuit breaker | Recommendations (step 3, the busiest; step 4 frames
  // the same without Visitors), and Visitors | Load shedder | Page server in steps 5–6.
  nodes: [
    { id: "visitors", role: "crowd", label: "Visitors", detail: "page views", at: [0, 0] },
    { id: "shedder", role: "gate", label: "Load shedder", detail: "in the page server", at: [1, 0], appear: 4, opts: { open: "half" } },
    { id: "page", role: "web", label: "Page server", detail: "200 threads", at: [1, 0] },
    { id: "timeout", role: "timer", label: "Timeout", detail: "1 s per recs call", at: [1, 1.4], appear: 1 },
    { id: "breaker", role: "breaker", label: "Circuit breaker", detail: "in the page server", at: [2, 0], appear: 2 },
    { id: "recs", role: "web", label: "Recommendations", detail: "100 calls/s", at: [2, 0] },
  ],
  links: [
    { from: "visitors", to: "page", unless: "shedder" },
    { from: "visitors", to: "shedder" },
    { from: "shedder", to: "page" },
    { from: "page", to: "recs", unless: "breaker" },
    { from: "page", to: "breaker" },
    { from: "breaker", to: "recs" },
  ],
  steps: [
    {
      title: "A hang takes every thread in 2 s",
      short: "No timeout",
      text: "The Page server has 200 threads and calls Recommendations 100 times a second. Recommendations hangs and no timeout is set, so each call holds its thread. The pool is gone in 2 s, and pages that never needed recommendations stop too.",
      facts: [["Pool", "200 threads"], ["Gone in", "200 ÷ 100/s = 2 s"]],
      metrics: { threads: { n: 200, unit: " of 200", tone: "hot" }, breaker: "none", pages: "stalled" },
      changes: ["~ Recommendations hangs", "+ Each call holds a thread", "~ 200 of 200 threads held"],
      events: [
        { type: "state", node: "page", light: "on" },
        { type: "state", node: "recs", light: "on", with: true },
        { type: "stream", every: 260, routes: [{ path: ["visitors", "page"] }, { path: ["page", "recs"] }] },
        { type: "state", node: "recs", light: "hot", tone: "hot", readout: "hanging", gap: 700 },
        { type: "state", node: "page", readout: "100 of 200 threads", gap: 900 },
        { type: "state", node: "page", light: "hot", tone: "hot", readout: "200 of 200 threads", gap: 900 },
        // No thread is left to make a call, so only page views keep arriving.
        { type: "stream", every: 260, routes: [{ path: ["visitors", "page"] }] },
        { type: "note", node: "page", text: "pool gone in 2 s", tone: "hot" },
        { type: "note", node: "visitors", text: "every page stalls", tone: "hot", with: true },
      ],
    },
    {
      title: "A 1-second timeout caps the damage",
      short: "1 s timeout",
      text: "The Timeout gives up on each Recommendations call after 1 s and frees its thread. At 100 calls a second, that caps the threads held at about 100, and the Page server stays up. Set timeouts from measured latency, and pass the remaining deadline downstream.",
      facts: [["Held at most", "100/s × 1 s = 100"], ["Deadline", "passed downstream"]],
      metrics: { threads: { n: 100, unit: " of 200" }, pages: "served" },
      changes: ["+ Timeout: 1 s per recs call", "~ About 100 of 200 threads held", "~ Pages served again"],
      events: [
        { type: "stream", every: 260, routes: [{ path: ["visitors", "page"] }, { path: ["page", "recs"] }] },
        { type: "show", nodes: ["timeout"], with: true },
        // The sand runs out in two moves (a meter would put a bar in the pill), then the call is given up.
        { type: "state", node: "timeout", light: "on", opts: { level: 1 }, readout: "1 s per call", with: true },
        { type: "state", node: "timeout", opts: { level: 0.5 }, gap: 450 },
        { type: "state", node: "timeout", opts: { level: 0 }, readout: "gave up at 1 s", gap: 450 },
        { type: "state", node: "page", light: "work", tone: "", readout: "about 100 threads" },
        { type: "note", node: "page", text: "thread freed at 1 s", tone: "work", with: true },
        {
          type: "stream", every: 240, routes: [
            { path: ["visitors", "page"], w: 2 },
            { path: ["page", "recs"], w: 1 },
            { path: ["page", "visitors"], w: 2, kind: "response" },
          ],
        },
      ],
    },
    {
      title: "The breaker opens: calls fail at once",
      short: "Breaker opens",
      text: "Failures pass the Circuit breaker’s threshold and it opens. Calls now fail at once without touching Recommendations, which gives it room to recover, and no thread waits. The fallback renders the page with no recommendations.",
      focus: ["visitors", "page", "breaker", "recs"],
      frame: ["visitors", "page", "timeout", "breaker", "recs"],
      facts: [["Open", "fail fast, no call"], ["Fallback", "page, no recs"]],
      metrics: { threads: { n: 0, unit: " of 200" }, breaker: "open", pages: "no recs" },
      changes: ["+ Circuit breaker, open", "~ Calls fail fast", "+ Fallback: page without recs"],
      events: [
        // The Timeout's pill would sit under the breaker's tag, so it clears; the page's count moves to a note.
        { type: "show", nodes: ["breaker"], at: { recs: [3, 0] } },
        { type: "state", node: "breaker", light: "on", with: true },
        { type: "state", node: "timeout", readout: "", with: true },
        { type: "state", node: "page", readout: "", with: true },
        { type: "state", node: "breaker", opts: { open: true }, readout: "open" },
        { type: "state", node: "recs", light: "idle", tone: "", readout: "", with: true },
        { type: "note", node: "recs", text: "room to recover", with: true },
        { type: "note", node: "page", text: "no thread waits", tone: "work", with: true },
        { type: "packet", path: ["page", "breaker"], label: "call recs" },
        { type: "packet", path: ["breaker", "page"], label: "fail fast", kind: "quiet" },
        { type: "packet", path: ["page", "visitors"], label: "page, no recs", kind: "response" },
      ],
    },
    {
      title: "Half-open trials close it again",
      short: "Half-open trials",
      text: "After a pause the Circuit breaker goes half-open and lets a few trial calls through. They succeed, so it closes, and pages carry recommendations again. Track failures per dependency or shard, so one failing shard doesn’t open the breaker for all.",
      focus: ["page", "breaker", "recs"],
      // Visitors play no part here, so a phone frames three rows rather than four and its tags stay larger.
      frame: ["page", "timeout", "breaker", "recs"],
      facts: [["Half-open", "a few trial calls"], ["Track failures", "per dependency or shard"]],
      metrics: { threads: "few", breaker: "closed", pages: "with recs" },
      changes: ["~ Breaker half-open", "+ Trial calls succeed", "~ Breaker closed: recs back"],
      events: [
        { type: "pause", ms: 500 },
        { type: "state", node: "breaker", opts: { open: "half" }, readout: "half-open" },
        { type: "packet", path: ["page", "breaker", "recs"], label: "trial calls" },
        { type: "state", node: "recs", light: "work" },
        { type: "note", node: "recs", text: "trials succeed", tone: "work", with: true },
        { type: "packet", path: ["recs", "breaker", "page"], label: "200 OK", kind: "response" },
        { type: "state", node: "breaker", opts: { open: false }, readout: "closed" },
        { type: "note", node: "page", text: "few threads held", tone: "work", with: true },
        {
          type: "stream", every: 260, routes: [
            { path: ["page", "breaker", "recs"] },
            { path: ["recs", "breaker", "page"], kind: "response" },
          ],
        },
      ],
    },
    {
      title: "The server sheds what it can’t finish",
      short: "Load shedding",
      text: "Load shedding is the server’s own defense. The Load shedder lets in what the Page server’s 200 threads can finish and rejects the rest early with a fast 503, so accepted requests still finish within their deadline. It decides from in-flight count or queue delay.",
      facts: [["In flight", "at most 200"], ["Decide from", "in-flight or queue delay"]],
      // A string, so the chip doesn’t repeat step 1’s outage value for a server that is busy but healthy.
      metrics: { threads: "200 working", pages: "fast 503s" },
      changes: ["− Timeout, breaker, recs, out of view", "+ Load shedder", "~ 200 in flight, the rest get 503"],
      events: [
        { type: "hide", nodes: ["timeout", "breaker", "recs"] },
        { type: "show", nodes: ["shedder"], at: { page: [2, 0] } },
        { type: "state", node: "shedder", light: "on", with: true },
        { type: "state", node: "page", light: "work", tone: "", readout: "200 in flight", with: true },
        { type: "note", node: "visitors", text: "traffic spike" },
        {
          type: "stream", every: 140, with: true, routes: [
            { path: ["visitors", "shedder", "page"], w: 3 },
            { path: ["shedder", "visitors"], w: 2, kind: "quiet" },
          ],
        },
        // shedding is the defense working, so its rejections are quiet with ink labels, as the breaker’s fail-fast above and
        // pt-backpressure’s queue-full errors
        { type: "packet", path: ["shedder", "visitors"], label: "fast 503", kind: "quiet" },
        { type: "note", node: "shedder", text: "the rest: a fast 503", with: true },
        { type: "note", node: "page", text: "accepted work finishes", tone: "work", with: true },
      ],
    },
    {
      title: "Shed by priority: checkout first",
      short: "By priority",
      text: "Shed by priority, so checkout survives when recommendations do not: a recommendations request gets a fast 503 while checkout goes through. The costs: rejected users see errors, thresholds need tuning, and a rejection must be far cheaper than the work it avoids.",
      facts: [["Kept", "checkout"], ["Shed first", "recommendations"]],
      metrics: { pages: "checkout kept" },
      changes: ["+ Priority: checkout first", "~ Recommendations get 503", "~ Rejected users see errors"],
      events: [
        {
          type: "stream", every: 180, routes: [
            { path: ["visitors", "shedder", "page"], w: 2, kind: "work" },
            { path: ["shedder", "visitors"], w: 2, kind: "quiet" },
          ],
        },
        { type: "packet", path: ["visitors", "shedder"], label: "recs" },
        { type: "packet", path: ["shedder", "visitors"], label: "503", kind: "quiet" },
        { type: "note", node: "shedder", text: "recs shed first", with: true },
        { type: "packet", path: ["visitors", "shedder", "page"], label: "checkout", kind: "work" },
        { type: "note", node: "page", text: "checkout kept", tone: "work" },
      ],
    },
  ],
};
