import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Enforce one quota across many servers": one API client with a quota of 100 requests per minute. A Load
// balancer spreads it over Worker A, B and C, each with a private counter, so each admits 100: 300 in the minute.
// Sticky routing sends it all to Worker A, until a deploy replaces A and its count with it: a fresh 100, 200 in the
// minute. A shared Counter store (Redis; Envoy’s reference service keeps its counters there) gives every worker one
// count, so all three return 429 after 100. Across regions the API client and Worker A sit in Frankfurt and the store
// in Virginia: tens of milliseconds a check (the 43rd of a new minute, chosen). Regional stores answer locally but,
// last synced with 100 left, each spends all 100: 200 admitted, an overshoot of 100. Back on one shared Virginia store
// at 100 of 100, Redis replicates asynchronously: its replica last heard 70 (chosen), takes over at 70 when the store
// fails, and 30 more pass: 130. Last, a choice between one shared store (100 admitted, tens of ms) and per-region
// counters (200 admitted, local).
export const rateDistributedStage: StageScene = {
  id: "rate-distributed",
  intro: "Watch one caller’s quota of 100 a minute meet three workers, one shared counter store, stores in two regions and a failover.",
  metrics: [
    { id: "admitted", label: "Admitted" },
    { id: "over", label: "Over quota" },
    { id: "check", label: "Check time" },
  ],
  // Steps 1–3: one path, API client → Load balancer → three workers → the Counter store. From step 4 the Load
  // balancer and Worker C leave and the picture becomes two regions: Worker A (Frankfurt) in the upper lane, Worker B
  // and the store (Virginia) in the lower one, the Frankfurt store beside it in step 5. The Virginia replica stands past
  // the Virginia store in step 6 and stays there when it takes over, so the camera frames it from the step's start. The
  // two stores share no cable: on a phone they sit in one row, and their sync lives in a note. Phone rows: API client |
  // Load balancer | Worker A, B, C | Counter store, then API client | Worker A, B | Frankfurt store, Virginia store |
  // Virginia replica.
  nodes: [
    { id: "client", role: "client", label: "API client", detail: "100 per minute", at: [0, 0] },
    { id: "lb", role: "balancer", label: "Load balancer", detail: "spreads requests", at: [1, 0] },
    { id: "a", role: "limiter", label: "Worker A", detail: "own counter", at: [2, -1.4] },
    { id: "b", role: "limiter", label: "Worker B", detail: "own counter", at: [2, 0] },
    { id: "c", role: "limiter", label: "Worker C", detail: "own counter", at: [2, 1.4] },
    { id: "store", role: "cache", label: "Counter store", detail: "shared, Redis", at: [3, 0], appear: 2 },
    { id: "fra", role: "cache", label: "Frankfurt store", detail: "local counters", at: [2, -0.8], appear: 4 },
    { id: "replica", role: "cache", label: "Virginia replica", detail: "async copy", at: [3, 0.8], appear: 5 },
  ],
  links: [
    { from: "client", to: "lb" },
    { from: "lb", to: "a" },
    { from: "lb", to: "b" },
    { from: "lb", to: "c" },
    { from: "client", to: "a", unless: "lb" },
    { from: "client", to: "b", unless: "lb" },
    { from: "a", to: "store", unless: "fra" },
    { from: "b", to: "store" },
    { from: "c", to: "store" },
    { from: "a", to: "fra" },
    { from: "store", to: "replica" },
    { from: "a", to: "replica", unless: "store" },
    { from: "b", to: "replica", unless: "store" },
  ],
  steps: [
    {
      title: "Private counters triple the quota",
      short: "Private counts",
      text: "The API client may send 100 requests a minute. The Load balancer spreads them over Worker A, B and C, each with a private counter. Each sees only its own requests, counts to 100 of 100 and admits them all: 300 in one minute.",
      facts: [["Quota", "100 per minute"], ["Each worker", "counts alone"], ["3 × 100", "300 admitted"]],
      metrics: { admitted: { n: 300, unit: " of 100", tone: "hot" }, over: { n: 200, tone: "hot" }, check: "in memory" },
      changes: ["+ 3 workers, a counter each", "~ 300 admitted in one minute"],
      events: [
        { type: "state", nodes: ["client", "lb"], light: "on" },
        { type: "state", nodes: ["a", "b", "c"], light: "work", readout: "0 of 100", with: true },
        {
          type: "stream", every: 200, with: true, routes: [
            { path: ["client", "lb", "a"] },
            { path: ["client", "lb", "b"] },
            { path: ["client", "lb", "c"] },
          ],
        },
        { type: "state", nodes: ["a", "b", "c"], readout: "33 of 100", gap: 1100 },
        // About 100 have passed between them: from here every admitted request is over the quota, though each worker
        // has used only a third of its own 100.
        {
          type: "stream", every: 200, routes: [
            { path: ["client", "lb", "a"], kind: "hot" },
            { path: ["client", "lb", "b"], kind: "hot" },
            { path: ["client", "lb", "c"], kind: "hot" },
          ],
        },
        { type: "state", nodes: ["a", "b", "c"], readout: "67 of 100", gap: 900 },
        { type: "state", nodes: ["a", "b", "c"], readout: "100 of 100", gap: 900 },
        { type: "note", node: "lb", text: "300 in one minute", tone: "hot", with: true },
      ],
    },
    {
      title: "Sticky routing hides it until a restart",
      short: "Sticky routing",
      text: "Sticky sessions send every request to Worker A, so one counter sees them all and the 101st gets a 429. A deploy then replaces Worker A. Its count goes with it, and the caller gets a fresh 100 in the same minute: 200.",
      // No focus: Worker B and C stand idle (grey) instead, since a dimmed part by a 375 phone's playback bar fades out.
      frame: ["client", "lb", "a", "b", "c"],
      facts: [["Sticky sessions", "same caller, same worker"], ["Worker replaced", "count lost"]],
      metrics: { admitted: { n: 200, unit: " of 100", tone: "hot" }, over: { n: 100, tone: "hot" } },
      changes: ["~ Every request to Worker A", "~ Worker A replaced", "+ A fresh 100"],
      events: [
        { type: "state", nodes: ["b", "c"], light: "idle", readout: "" },
        { type: "state", node: "a", light: "work", readout: "0 of 100", with: true },
        { type: "note", node: "client", text: "sticky: always Worker A", with: true },
        { type: "stream", every: 220, with: true, routes: [{ path: ["client", "lb", "a"] }] },
        { type: "state", node: "a", readout: "100 of 100", gap: 1000 },
        // The 101st and after are refused: the one counter is right.
        {
          type: "stream", every: 260, routes: [
            { path: ["client", "lb", "a"] },
            { path: ["a", "lb", "client"], kind: "quiet" },
          ],
        },
        { type: "state", node: "a", light: "on", with: true },
        // A down part drops its pill, so the note waits for the new Worker A's "0 of 100": a note laid out with no pill
        // would cover the pill when it returns on a phone.
        { type: "state", node: "a", down: true, readout: "0 of 100", gap: 800 },
        { type: "state", node: "a", down: false, light: "work", readout: "0 of 100", gap: 400 },
        { type: "note", node: "a", text: "count lost", tone: "hot", with: true },
        { type: "stream", every: 220, with: true, routes: [{ path: ["client", "lb", "a"], kind: "hot" }] },
        { type: "state", node: "a", readout: "100 of 100", tone: "hot", gap: 1000 },
      ],
    },
    {
      title: "A shared store gives one answer",
      short: "Shared store",
      text: "A Counter store in Redis now holds one count for the caller. Worker A, B and C each send INCR count and get the same answer, so at 100 of 100 all three return 429. Envoy’s global rate limiting works this way.",
      facts: [["Envoy", "asks a service per decision"], ["Reference service", "counters in Redis"]],
      metrics: { admitted: { n: 100, unit: " of 100" }, over: 0, check: "local" },
      changes: ["+ Counter store", "~ One count for all workers", "~ 429 after 100"],
      events: [
        { type: "state", node: "lb", light: "on" },
        { type: "state", nodes: ["a", "b", "c"], light: "on", readout: "", tone: "", detail: "asks the store", with: true },
        { type: "state", node: "store", light: "on", readout: "0 of 100", with: true },
        // All three workers send their requests' INCR to the one store; Worker B's first one carries the label.
        {
          type: "stream", every: 200, routes: [
            { path: ["client", "lb", "a", "store"] },
            { path: ["client", "lb", "b", "store"] },
            { path: ["client", "lb", "c", "store"] },
            { path: ["store", "b"], kind: "response" },
          ],
        },
        { type: "packet", path: ["b", "store"], label: "INCR count", with: true },
        { type: "state", node: "store", light: "work", readout: "1 of 100", gap: 0 },
        { type: "state", node: "store", readout: "100 of 100", gap: 900 },
        // Over 100, every worker gets the same count back and refuses: the 429s run back to the API client.
        {
          type: "stream", every: 220, routes: [
            { path: ["client", "lb", "a", "store"] },
            { path: ["client", "lb", "c", "store"] },
            { path: ["a", "lb", "client"], kind: "quiet" },
            { path: ["b", "lb", "client"], kind: "quiet" },
            { path: ["c", "lb", "client"], kind: "quiet" },
          ],
        },
        // The count moves from the pill into the note, which would otherwise sit on the pill's corner on a wide screen.
        { type: "state", node: "store", readout: "", with: true },
        { type: "note", node: "store", text: "100 of 100 → 429", with: true },
      ],
    },
    {
      title: "A distant store slows every check",
      short: "Far store",
      text: "The workers now run in two regions. The API client and Worker A are in Frankfurt; the Virginia store, the one counter, is across the Atlantic. Each check, here the 43rd request of a new minute, pays a transatlantic round trip: tens of milliseconds.",
      focus: ["client", "a", "store"],
      frame: ["client", "a", "b", "store"],
      facts: [["API client, Worker A", "in Frankfurt"], ["Counter store", "in Virginia"], ["Each check", "tens of ms"]],
      metrics: { admitted: { n: 43, unit: " of 100" }, over: 0, check: "tens of ms" },
      changes: ["− Load balancer, Worker C", "~ Workers in two regions", "~ Store in Virginia", "+ Tens of ms per check"],
      events: [
        { type: "hide", nodes: ["lb", "c"] },
        { type: "state", node: "store", label: "Virginia store", detail: "in Virginia", light: "on", readout: "42 of 100", with: true },
        { type: "move", at: { a: [1, -0.8], b: [1, 0.8], store: [2, 0.8] } },
        { type: "state", nodes: ["client", "a"], detail: "in Frankfurt", light: "on", with: true },
        { type: "state", node: "b", detail: "in Virginia", light: "idle", with: true },
        // Every request waits on a check that crosses the Atlantic and back.
        {
          type: "stream", every: 520, routes: [
            { path: ["client", "a", "store"] },
            { path: ["store", "a"], kind: "response" },
          ],
        },
        { type: "packet", path: ["a", "store"], label: "INCR count", with: true },
        { type: "state", node: "store", readout: "43 of 100", gap: 0 },
        { type: "note", node: "a", text: "round trip: tens of ms", with: true },
      ],
    },
    {
      title: "Regional counters overshoot by 100",
      short: "Per region",
      text: "Each region now counts locally: Worker A asks the Frankfurt store, Worker B the Virginia store. They last synced when 100 requests of quota remained. As the caller alternates, each believes it can spend all 100, so together they admit 200: an overshoot of 100.",
      facts: [["Last sync", "100 left"], ["Each region spends", "100"], ["Overshoot", "100"]],
      metrics: { admitted: { n: 200, unit: " of 100", tone: "hot" }, over: { n: 100, tone: "hot" }, check: "local" },
      changes: ["+ Frankfurt store", "~ Each region checks locally", "~ 200 admitted"],
      events: [
        { type: "show", nodes: ["fra"] },
        { type: "state", node: "client", detail: "alternates regions", with: true },
        { type: "state", nodes: ["fra", "store"], light: "on", readout: "0 of 100", with: true },
        { type: "state", nodes: ["a", "b"], light: "on", with: true },
        { type: "note", node: "fra", text: "last sync: 100 left" },
        {
          type: "stream", every: 220, with: true, routes: [
            { path: ["client", "a", "fra"], w: 2 },
            { path: ["client", "b", "store"], w: 2 },
            { path: ["fra", "a"], kind: "response" },
            { path: ["store", "b"], kind: "response" },
          ],
        },
        { type: "state", nodes: ["fra", "store"], light: "work", readout: "50 of 100", gap: 1100 },
        // 50 + 50: the quota is spent, but each store still sees 50 left.
        {
          type: "stream", every: 220, routes: [
            { path: ["client", "a", "fra"], w: 2, kind: "hot" },
            { path: ["client", "b", "store"], w: 2, kind: "hot" },
            { path: ["fra", "a"], kind: "response" },
            { path: ["store", "b"], kind: "response" },
          ],
        },
        { type: "state", nodes: ["fra", "store"], readout: "100 of 100", gap: 1100 },
        { type: "note", node: "client", text: "200 admitted: 100 over", tone: "hot", with: true },
      ],
    },
    {
      title: "A failover can forget recent counts",
      short: "Replica failover",
      text: "Back to one shared store, at 100 of 100. Redis replicates asynchronously, so the Virginia replica last heard a count of 70. When the Virginia store fails, the replica takes over at 70 and hands the caller 30 more: 130 admitted in the minute.",
      facts: [["Virginia store", "100 counted"], ["Its replica", "had 70"], ["After failover", "30 more pass"]],
      metrics: { admitted: { n: 130, unit: " of 100", tone: "hot" }, over: { n: 30, tone: "hot" }, check: "tens of ms" },
      changes: ["− Frankfurt store: one shared count", "+ Virginia replica at 70", "− Virginia store fails, last 30 lost", "+ 30 more admitted"],
      events: [
        // The replica stands at [3, 0.8] the whole step (no move), so the camera frames it from the start.
        { type: "hide", nodes: ["fra"] },
        { type: "show", nodes: ["replica"], with: true },
        { type: "state", node: "client", detail: "100 per minute", with: true },
        { type: "state", node: "store", light: "work", readout: "100 of 100", with: true },
        { type: "state", node: "replica", light: "on", readout: "70 of 100", with: true },
        // No copy message: once the store is hidden its trail would hang from an empty spot, and its pill would rest on
        // the replica's. The two pills, 100 and 70, and the note say the replica is behind.
        { type: "note", node: "replica", text: "async: 30 behind" },
        { type: "state", node: "store", down: true, light: "hot", tone: "hot", readout: "", gap: 600 },
        { type: "hide", nodes: ["store"], gap: 300 },
        { type: "state", node: "replica", light: "work", readout: "70, was 100", tone: "hot" },
        {
          type: "stream", every: 240, with: true, routes: [
            { path: ["client", "a", "replica"], w: 2, kind: "hot" },
            { path: ["client", "b", "replica"], w: 2, kind: "hot" },
            { path: ["replica", "a"], kind: "response" },
            { path: ["replica", "b"], kind: "response" },
          ],
        },
        { type: "note", node: "client", text: "30 more admitted", tone: "hot", with: true },
      ],
    },
    {
      title: "Pick exact or fast, on purpose",
      short: "Exact or fast",
      text: "Estimate requests per second, state size and acceptable overshoot before choosing. One shared store counts exactly, 100 admitted, but checks from Frankfurt take tens of milliseconds. Per region answers locally and overshoots by 100, which may be accurate enough when most callers use one region.",
      facts: [["Store can’t keep up", "partition by a stable key"], ["Redis Cluster", "hash slots"], ["Strict global cap", "a coordinated path"]],
      changes: ["− Virginia replica", "~ Choose: exact or fast", "~ Overshoot decided up front"],
      events: [
        { type: "hide", nodes: ["replica"] },
        { type: "show", nodes: ["store"], with: true },
        { type: "state", node: "store", down: false, light: "on", tone: "", readout: "", with: true },
        { type: "state", nodes: ["a", "b"], light: "on", with: true },
      ],
      control: {
        label: "Counters",
        options: [
          {
            label: "One shared store",
            metrics: { admitted: { n: 100, unit: " of 100" }, over: 0, check: "tens of ms" },
            events: [
              { type: "state", node: "store", light: "work", readout: "100 of 100" },
              {
                type: "stream", every: 240, with: true, routes: [
                  { path: ["client", "a", "store"], w: 2 },
                  { path: ["client", "b", "store"], w: 2 },
                  { path: ["store", "a"], kind: "response" },
                  { path: ["store", "b"], kind: "response" },
                ],
              },
              { type: "note", node: "a", text: "tens of ms per check", with: true },
            ],
          },
          {
            label: "Per region",
            metrics: { admitted: { n: 200, unit: " of 100", tone: "hot" }, over: { n: 100, tone: "hot" }, check: "local" },
            events: [
              { type: "show", nodes: ["fra"] },
              { type: "state", node: "client", detail: "alternates regions", with: true },
              { type: "state", nodes: ["fra", "store"], light: "work", readout: "100 of 100", with: true },
              // Of the 200 admitted, half are over the quota.
              {
                type: "stream", every: 220, with: true, routes: [
                  { path: ["client", "a", "fra"] },
                  { path: ["client", "a", "fra"], kind: "hot" },
                  { path: ["client", "b", "store"] },
                  { path: ["client", "b", "store"], kind: "hot" },
                  { path: ["fra", "a"], kind: "response" },
                  { path: ["store", "b"], kind: "response" },
                ],
              },
              { type: "note", node: "a", text: "local check", with: true },
              { type: "note", node: "client", text: "overshoot 100", tone: "hot", with: true },
            ],
          },
        ],
      },
    },
  ],
};
