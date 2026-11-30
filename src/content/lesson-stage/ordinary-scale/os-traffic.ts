import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "How big is your system, really?": the example B2B app's 20,000 MAU become 6,000 people on a workday, 240,000
// requests a day, about 8.3 a second over 28,800 working seconds and 25 at an assumed ×3 peak, 2.5 of them writes; then
// concurrency as rate × duration (50 ms → about 1.25 in progress, 2 s → 50); then 1,000 sensors reporting once a second,
// 1,000 writes a second, 400 times the users' 2.5.
export const osTrafficStage: StageScene = {
  id: "os-traffic",
  intro: "Watch 20,000 monthly users become requests per second, then see load that no user count shows.",
  metrics: [{ id: "requests", label: "Requests" }, { id: "writes", label: "Writes" }, { id: "inflight", label: "In progress" }],
  nodes: [
    { id: "users", role: "crowd", label: "Users", detail: "20,000 MAU", at: [0, 0] },
    { id: "web", role: "web", label: "App server", detail: "the monolith", at: [1, 0] },
    { id: "db", role: "database", label: "Database", detail: "Postgres", at: [2, 0] },
    { id: "sensors", role: "sensor", label: "Sensors", detail: "1,000, once a second", at: [0, 1.4], appear: 5, opts: { many: true } },
  ],
  links: [{ from: "users", to: "web" }, { from: "sensors", to: "web" }, { from: "web", to: "db" }],
  steps: [
    {
      title: "Monthly users are not a server’s load",
      short: "Monthly users",
      text: "Users are the app’s 20,000 monthly active users (MAU): people who use it at least once a month. The number sounds large, but the App server never sees a month. It sees requests such as GET /invoices, counted per second.",
      facts: [["Monthly active users", "20,000"], ["Server sees", "requests a second"]],
      changes: ["+ 20,000 MAU", "+ GET /invoices"],
      events: [
        { type: "note", node: "users", text: "20,000 people a month" },
        { type: "packet", path: ["users", "web"], label: "GET /invoices" },
        { type: "state", node: "web", light: "on" },
        { type: "note", node: "web", text: "counts requests per second", with: true },
      ],
    },
    {
      title: "6,000 people show up on a workday",
      short: "Workday users",
      text: "Assume 30% of the 20,000 use the app on a given workday: 6,000 people. Assume each causes 40 requests, counting page loads and API calls. Users now send 240,000 requests a day.",
      metrics: { requests: "240,000/day" },
      facts: [["Show up (assumed)", "30% · 6,000"], ["Requests each (assumed)", "40"]],
      changes: ["~ 6,000 on a workday", "+ 240,000 requests a day"],
      events: [
        { type: "state", node: "users", detail: "6,000 on a workday" },
        { type: "note", node: "users", text: "6,000 × 40 = 240,000/day", with: true },
        // one short message: a longer label has no clear place to rest between the two tags in the 1440 still
        { type: "packet", path: ["users", "web"], label: "page load" },
      ],
    },
    {
      title: "Divide by working hours, not the day",
      short: "Per second",
      text: "Business traffic bunches into working hours, so divide the 240,000 by 8 hours, 28,800 seconds, not by the full day’s 86,400. Requests flow at about 8.3 a second through the App server to the Database.",
      metrics: { requests: "8.3/s" },
      facts: [["Working hours", "8 h = 28,800 s"], ["Not the full day", "86,400 s"]],
      changes: ["~ 240,000 a day → about 8.3 a second", "+ Requests reach the Database"],
      events: [
        { type: "state", node: "web", light: "on", readout: "8.3 req/s" },
        { type: "state", node: "db", light: "on", with: true },
        { type: "stream", every: 420, routes: [{ path: ["users", "web", "db"] }] },
      ],
    },
    {
      title: "Busiest minutes: 25 requests a second",
      short: "Peak rate",
      text: "Multiply by an assumed 3 for the busiest minutes: the App server peaks at 25 requests a second. If 10% are writes, the Database takes 2.5 writes a second. Replace each assumption with numbers from your logs.",
      metrics: { requests: { n: 25, unit: "/s" }, writes: "2.5/s" },
      facts: [["Peak factor (assumed)", "×3"], ["Writes (assumed)", "10%"]],
      changes: ["~ ×3 at peak: 25 a second", "+ 2.5 writes a second"],
      events: [
        // traffic thickens first; the readouts wait for the camera to finish making room for the new pill
        { type: "stream", every: 200, routes: [{ path: ["users", "web", "db"] }] },
        { type: "state", node: "web", readout: "25 req/s", gap: 700 },
        { type: "state", node: "db", readout: "2.5 writes/s", with: true },
      ],
    },
    {
      title: "Slow requests pile up at low rates",
      short: "In progress",
      text: "Concurrency, the number of requests in progress at once, is roughly rate times duration. At 25 requests a second, 50 ms requests leave about 1.25 in progress at the App server; 2-second requests leave 50. Try both request times.",
      facts: [["Concurrency", "rate × duration"], ["Rate", "25 a second"]],
      changes: ["+ In progress: rate × duration", "~ 1.25 or 50 at once"],
      events: [],
      control: {
        label: "Request time",
        options: [
          {
            label: "50 ms",
            metrics: { inflight: "1.25" },
            events: [
              { type: "state", node: "web", light: "on", tone: "", readout: "1.25 in progress" },
              { type: "note", node: "web", text: "25/s × 0.05 s ≈ 1.25", with: true },
              { type: "stream", every: 200, routes: [{ path: ["users", "web", "db"] }] },
            ],
          },
          {
            label: "2 s",
            metrics: { inflight: { n: 50, tone: "hot" } },
            events: [
              { type: "state", node: "web", light: "hot", tone: "hot", readout: "50 in progress" },
              { type: "note", node: "web", text: "25/s × 2 s ≈ 50", tone: "hot", with: true },
              { type: "stream", every: 200, routes: [{ path: ["users", "web", "db"] }] },
            ],
          },
        ],
      },
    },
    {
      title: "Machines send load that users don’t",
      short: "Machine load",
      text: "A user count misses machines: in another example, 1,000 Sensors each report once a second, sending 1,000 writes a second, 400 times the users’ 2.5. Polling partners, bulk imports and midnight jobs do the same. Count the sources of load, not the customers.",
      focus: ["sensors", "web", "db"],
      frame: ["users", "sensors", "web", "db"],
      metrics: { requests: "—", writes: { n: 1000, unit: "/s" }, inflight: "—" },
      facts: [["Sensor writes", "1,000 a second"], ["Users’ writes", "2.5 a second"], ["Ratio", "400×"]],
      changes: ["+ 1,000 sensors", "~ 1,000 writes a second", "~ 400× the users’ writes"],
      events: [
        // Sensors arrive at the step's start (appear: 5) in a place that never changes: re-laying tier 0 mid-step
        // leaves a phone's end-of-step camera framing a layout the parts aren't in.
        { type: "state", node: "web", light: "on", tone: "", readout: "" },
        { type: "state", node: "users", detail: "2.5 writes a second", with: true },
        // the sensors' traffic first, then the count it makes, as in step 4
        { type: "stream", every: 130, routes: [{ path: ["sensors", "web", "db"] }] },
        { type: "state", node: "db", light: "on", readout: "1,000 writes/s", gap: 700 },
        { type: "note", node: "db", text: "400× the users’ writes", with: true },
      ],
    },
  ],
};
