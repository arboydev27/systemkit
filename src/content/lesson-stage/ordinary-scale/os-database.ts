import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "How far one database goes": the app's peak of 25 requests a second at 8 queries each puts 200 queries a second on
// one Postgres database; a load test on a production-sized copy holds its latency target to 4,000 queries a second, 20 times
// that peak, so throughput gives no case for a second database; an N+1 invoice list turns one request for 100 rows into 101
// queries; a control picks the specific limit that gives out first (missing index, connections, locks, memory); then slow
// reads after tuning argue for a read replica, and writes that still saturate a larger primary argue for splitting the data.
// Steps 6 and 7 (#step-6, #step-7) are later cases the lesson gives no numbers for, so every chip goes back to "—" there.
// The Read replica stands in the Database's own tier, so a phone draws it beside the Primary as step 2 draws the Test copy.
// On a wide screen it stands just up and left of the Primary, where a note over the larger Primary would cover its tag, so
// step 7 leaves the Primary its "writes saturate" pill and lets the title and facts say "split the data".
export const osDatabaseStage: StageScene = {
  id: "os-database",
  intro: "Watch one database meet your peak, benchmark a copy to find its limit, then see what gives out first and what earns a second database.",
  metrics: [{ id: "peak", label: "Peak queries" }, { id: "holds", label: "Holds to" }, { id: "headroom", label: "Headroom" }],
  nodes: [
    { id: "users", role: "crowd", label: "Users", detail: "25 req/s at peak", at: [0, 0] },
    { id: "web", role: "web", label: "App server", detail: "the monolith", at: [1, 0] },
    { id: "db", role: "database", label: "Database", detail: "Postgres", at: [2, 0] },
    { id: "load", role: "worker", label: "Load test", detail: "replays your mix", at: [1, 1.5], appear: 1 },
    { id: "copy", role: "database", label: "Test copy", detail: "production-sized", at: [2, 1.5], appear: 1 },
    { id: "replica", role: "database", label: "Read replica", detail: "lags the primary", at: [2, -1.4], appear: 5, opts: { replica: true } },
  ],
  links: [
    { from: "users", to: "web" },
    { from: "web", to: "db" },
    { from: "load", to: "copy" },
    { from: "web", to: "replica" },
    { from: "db", to: "replica" },
  ],
  steps: [
    {
      title: "Peak: 25 requests, 200 queries a second",
      short: "Your peak",
      text: "At its busiest the app takes 25 requests a second, each running 8 queries: 200 queries a second on the Database. How far one database goes depends on your schema, query mix, data size and hardware, so someone else’s figure tells you little.",
      metrics: { peak: { n: 200, unit: "/s" } },
      facts: [["Peak", "25 requests/s"], ["Each request", "8 queries"]],
      changes: ["+ 25 requests a second", "+ 200 queries a second"],
      events: [
        { type: "stream", every: 240, routes: [{ path: ["users", "web", "db"] }] },
        { type: "state", node: "web", light: "on", readout: "25 req/s" },
        { type: "state", node: "db", light: "on", readout: "200 queries/s" },
      ],
    },
    {
      title: "Benchmark a copy with your own mix",
      short: "Benchmark a copy",
      text: "Production-sized data goes into a Test copy, and the Load test replays your mix of reads and writes, raising the rate until p95 latency (the time 95% of requests finish within) climbs sharply. The Test copy holds its latency target to 4,000 queries a second.",
      focus: ["load", "copy"],
      frame: ["users", "web", "db", "load", "copy"],
      metrics: { holds: { n: 4000, unit: "/s" } },
      facts: [["Data", "production-sized"], ["Mix", "your reads and writes"], ["Stop when", "p95 climbs sharply"]],
      changes: ["+ Test copy", "+ Load test replays your mix", "+ Holds the target to 4,000/s"],
      events: [
        { type: "show", nodes: ["load", "copy"] },
        { type: "state", node: "load", light: "on" },
        { type: "stream", every: 220, routes: [{ path: ["load", "copy"] }] },
        { type: "state", node: "copy", light: "on", meter: 0.3, readout: "raising the rate" },
        { type: "pause", ms: 1100 },
        { type: "state", node: "copy", light: "work", meter: 1, readout: "holds to 4,000/s" },
      ],
    },
    {
      title: "20 times your peak: no second database",
      short: "20× headroom",
      text: "As an illustrative example, not a general claim: the peak of 200 queries a second is a twentieth of the 4,000 the benchmark held. With 20 times headroom, throughput gives no case for a second database yet.",
      metrics: { headroom: { n: 20, unit: "×" } },
      facts: [["4,000 ÷ 200", "20×"]],
      changes: ["− Load test and Test copy", "~ Database at 200 of 4,000/s", "~ No second database yet"],
      events: [
        { type: "hide", nodes: ["load", "copy"] },
        { type: "stream", every: 240, routes: [{ path: ["users", "web", "db"] }] },
        { type: "state", node: "db", light: "on", meter: 0.05, readout: "200 of 4,000 q/s" },
        { type: "note", node: "db", text: "no second database yet" },
      ],
    },
    {
      title: "One N+1 page can spend the margin",
      short: "N+1 page",
      text: "One bad pattern can spend that margin. The invoice list fetches 100 rows, then the App server runs one extra query per row, an N+1 pattern: a single request for 100 rows becomes 101 queries.",
      facts: [["Rows on the page", "100"], ["Queries", "1 + 100 = 101"]],
      changes: ["+ Invoice list of 100 rows", "~ 1 request → 101 queries"],
      events: [
        { type: "state", node: "db", readout: "", meter: null },
        { type: "state", node: "web", readout: "", with: true },
        { type: "packet", path: ["users", "web"], label: "GET /invoices" },
        { type: "packet", path: ["web", "db"], label: "SELECT invoices" },
        { type: "stream", every: 130, routes: [{ path: ["web", "db"], kind: "hot" }] },
        { type: "note", node: "db", text: "1 + 100 = 101 queries", tone: "hot" },
      ],
    },
    {
      title: "What gives out first is specific",
      short: "First limit",
      text: "Something specific often gives out before total capacity. Try each limit: a missing index forces a scan that slows as rows grow; idle connections fill Postgres’s limit, which a pooler eases; a long transaction or migration holds locks that make queries wait; data outgrows memory, pushing reads to disk.",
      facts: [["Postgres", "a process per connection"], ["Pooler", "PgBouncer, for example"]],
      changes: ["~ A specific limit gives out first", "~ Throughput still has headroom"],
      events: [
        { type: "state", node: "web", readout: "" },
        { type: "state", node: "db", light: "on", tone: "", with: true },
      ],
      control: {
        label: "Limit",
        options: [
          {
            label: "Missing index",
            events: [
              { type: "packet", path: ["web", "db"], label: "SELECT …" },
              { type: "state", node: "db", light: "hot", tone: "hot", readout: "full table scan" },
              { type: "note", node: "db", text: "slower as rows grow", tone: "hot", with: true },
            ],
          },
          {
            label: "Connections",
            events: [
              { type: "packet", path: ["web", "db"], label: "new connection", kind: "hot", lost: true },
              { type: "state", node: "db", light: "hot", tone: "hot", readout: "connections full" },
              { type: "note", node: "web", text: "idle app connections", tone: "hot", with: true },
            ],
          },
          {
            label: "Locks",
            events: [
              { type: "packet", path: ["web", "db"], label: "SELECT …", kind: "quiet" },
              { type: "state", node: "db", light: "hot", tone: "hot", readout: "queries wait" },
              { type: "note", node: "db", text: "migration holds locks", tone: "hot", with: true },
            ],
          },
          {
            label: "Memory",
            events: [
              { type: "packet", path: ["web", "db"], label: "SELECT …" },
              { type: "state", node: "db", light: "hot", tone: "hot", readout: "data > memory" },
              { type: "note", node: "db", text: "reads go to disk", tone: "hot", with: true },
            ],
          },
        ],
      },
    },
    {
      title: "Slow reads after tuning: a replica",
      short: "Read replica",
      text: "Later, if reads stay slow across many queries even after tuning, add a Read replica. The Database becomes the Primary and takes every write; the replica copies it and serves reads a little behind, so it fits only if you can accept replication lag.",
      metrics: { peak: "—", holds: "—", headroom: "—" },
      facts: [["When", "reads slow after tuning"], ["Cost", "replication lag"]],
      changes: ["+ Read replica", "~ Database → Primary", "~ Reads go to the replica"],
      events: [
        { type: "state", node: "db", label: "Primary", detail: "takes every write", light: "on", tone: "", readout: "", meter: null },
        { type: "state", node: "users", detail: "reads and writes", with: true },
        { type: "show", nodes: ["replica"] },
        {
          type: "stream", every: 220, routes: [
            { path: ["users", "web", "replica"], w: 3, kind: "work" },
            { path: ["users", "web", "db"], w: 1 },
            { path: ["db", "replica"], w: 1, kind: "quiet" },
          ],
        },
        { type: "state", node: "replica", light: "work", readout: "serves reads" },
        { type: "note", node: "replica", text: "accept replication lag", with: true },
      ],
    },
    {
      title: "Saturated writes argue for splitting data",
      short: "Split writes",
      text: "If writes still saturate the Primary after tuning and a larger machine, that is real evidence for splitting data across databases, such as sharding. The Read replica can’t help: it serves reads but takes no writes away from the primary.",
      facts: [["After", "tuning + larger machine"], ["Then", "split the data"]],
      changes: ["~ Primary on a larger machine", "~ Writes still saturate it", "+ Next: split the data"],
      events: [
        { type: "state", node: "db", detail: "larger machine", opts: { big: true } },
        {
          type: "stream", every: 200, routes: [
            { path: ["users", "web", "db"], w: 3, kind: "hot" },
            { path: ["users", "web", "replica"], w: 1, kind: "work" },
            { path: ["db", "replica"], w: 1, kind: "quiet" },
          ],
        },
        { type: "state", node: "db", light: "hot", tone: "hot", meter: 1, readout: "writes saturate" },
        { type: "note", node: "replica", text: "takes no writes away" },
      ],
    },
  ],
};
