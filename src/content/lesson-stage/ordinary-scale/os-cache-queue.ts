import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Do you need a cache or a queue?": the database stays at the centre while cheaper fixes come first. The invoice
// list scans a whole table (1.8 s) until an index on (customer_id, created_at) brings it to 40 ms; a cache with a 95% hit
// rate on a query worth 3% of database time saves under 3%, so it goes; invoice 41 is marked paid and its receipt-email job
// inserted in one commit; two workers claim jobs 41 and 42 with SKIP LOCKED (600 jobs/min = 10/s × 2 queries = 20
// queries/s); and a broker takes the jobs only on evidence, leaving 0 job queries on the database, so every job must be
// safe to retry. Worker 2 sits low ([3.2, 2.3]) so the Database→Worker 2 cable runs straight, well clear of Worker 1's tag,
// and a reduced-motion still keeps its four resting messages apart; the 20 and 0 job queries/s live in the metric only,
// since a Database readout lands on the Database→Worker 1 cable on a wide screen and costs the phone its 10 px labels.
// Cache at [2.06, −1.7]: on a wide screen its tag stays off Database and its cable plugs into its base, clear of the tag;
// on a 375 px phone its "95% hits" note sits clear of Database's "3% of DB time" pill and the cable runs straight to it.
// The page-time notes sit on App server, which on a phone floats them in the gap above it instead of adding a row.
// Numbers and units in step titles and text are joined by a no-break space ( ), so "1.8 s" never breaks across lines.
export const osCacheQueueStage: StageScene = {
  id: "os-cache-queue",
  intro: "Watch a slow invoice list get cheaper fixes before a cache, and slow work go into a job table before a broker.",
  metrics: [
    { id: "page", label: "Page time" },
    { id: "saves", label: "Cache saves" },
    { id: "jobq", label: "DB job queries" },
  ],
  nodes: [
    { id: "user", role: "client", label: "User", detail: "opens invoices", at: [0, 0] },
    { id: "web", role: "web", label: "App server", detail: "the monolith", at: [1, 0] },
    { id: "db", role: "database", label: "Database", detail: "Postgres", at: [2, 0] },
    { id: "cache", role: "cache", label: "Cache", detail: "add on evidence", at: [2.06, -1.7], appear: 2 },
    { id: "w1", role: "worker", label: "Worker 1", detail: "claims job rows", at: [3.2, 0.2], appear: 4 },
    { id: "w2", role: "worker", label: "Worker 2", detail: "claims job rows", at: [3.2, 2.3], appear: 4 },
    { id: "broker", role: "queue", label: "Message broker", detail: "RabbitMQ or Kafka", at: [2.1, 1.3], appear: 5, opts: { items: 2 } },
  ],
  links: [
    { from: "user", to: "web" },
    { from: "web", to: "db" },
    { from: "web", to: "cache" },
    { from: "db", to: "w1", unless: "broker" },
    { from: "db", to: "w2", unless: "broker" },
    { from: "web", to: "broker" },
    { from: "broker", to: "w1" },
    { from: "broker", to: "w2" },
  ],
  steps: [
    {
      title: "The invoice list takes 1.8 s",
      short: "Slow page",
      text: "In an illustrative case, User opens the invoice list and Database scans the whole table for one customer’s rows, so the page takes 1.8 s.",
      metrics: { page: "1.8 s" },
      facts: [["Query", "one customer’s invoices"], ["Plan", "whole-table scan"]],
      changes: ["+ GET /invoices", "~ Whole-table scan: 1.8 s"],
      events: [
        { type: "packet", path: ["user", "web"], label: "GET /invoices" },
        { type: "state", node: "web", light: "on" },
        { type: "packet", path: ["web", "db"], label: "SELECT …" },
        { type: "state", node: "db", light: "on", readout: "scans whole table" },
        { type: "pause", ms: 700 },
        { type: "packet", path: ["db", "web", "user"], label: "", kind: "response" },
        { type: "state", node: "web", light: "work" },
        { type: "note", node: "web", text: "page took 1.8 s", with: true },
      ],
    },
    {
      title: "Cheaper fixes first: 1.8 s to 40 ms",
      short: "Index first",
      text: "Cheaper fixes come first: fix the query (remove an N+1 pattern, say), add an index, then precompute heavy totals in a summary table. Database now reads by an index on (customer_id, created_at), so the page might take 40 ms, not 1.8 s.",
      metrics: { page: { n: 40, unit: " ms" } },
      facts: [["1. Fix the query", "no N+1"], ["2. Index", "(customer_id, created_at)"], ["3. Summary table", "precomputed totals"]],
      changes: ["+ Index on (customer_id, created_at)", "~ Page 1.8 s → 40 ms"],
      events: [
        { type: "state", node: "db", light: "idle", readout: "" },
        { type: "state", node: "web", light: "idle", with: true },
        { type: "packet", path: ["user", "web"], label: "GET /invoices" },
        { type: "state", node: "web", light: "on" },
        { type: "packet", path: ["web", "db"], label: "SELECT …" },
        { type: "state", node: "db", light: "work", readout: "reads by an index" },
        { type: "packet", path: ["db", "web", "user"], label: "", kind: "response" },
        { type: "state", node: "web", light: "work" },
        { type: "note", node: "web", text: "page took 40 ms", tone: "work", with: true },
      ],
    },
    {
      title: "A cache must matter to total load",
      short: "Cache math",
      text: "A cache brings stale data, invalidation and cold starts, and a key without the customer ID can leak data. Add one once measurements show reads that repeat, stay expensive after tuning, can be slightly old and matter to total database time. Cache’s 95% hits on 3% of database time save under 3%.",
      metrics: { saves: "under 3%" },
      facts: [["Hit rate", "95%"], ["Query’s share", "3% of DB time"], ["Saved", "under 3%"]],
      changes: ["+ Cache", "~ 95% hits on one query", "~ Database time: under 3% less"],
      events: [
        { type: "show", nodes: ["cache"] },
        { type: "state", node: "db", light: "idle", readout: "", with: true },
        { type: "state", node: "cache", light: "work" },
        { type: "state", node: "db", light: "on", readout: "3% of DB time", with: true },
        {
          type: "stream", every: 220, routes: [
            { path: ["user", "web", "cache"], w: 1, kind: "work" },
            { path: ["user", "web", "db"], w: 5 },
          ],
        },
        { type: "note", node: "cache", text: "95% hits", tone: "work" },
      ],
    },
    {
      title: "Slow work goes in a job table",
      short: "Job table",
      text: "Cache goes, since under 3% doesn’t earn its place. For slow work such as receipt emails, start with a job table in the same database. App server marks invoice 41 paid and inserts its email job in one transaction, so neither exists without the other.",
      metrics: { saves: "removed" },
      facts: [["Job", "receipt email, invoice 41"], ["One commit", "paid + job row"]],
      changes: ["− Cache (saved under 3%)", "+ Job table in Database", "+ Paid and job in one commit"],
      events: [
        { type: "hide", nodes: ["cache"] },
        { type: "state", node: "db", light: "idle", readout: "", with: true },
        { type: "state", node: "web", light: "idle", with: true },
        { type: "packet", path: ["user", "web"], label: "POST …/41/paid" },
        { type: "state", node: "web", light: "on" },
        { type: "packet", path: ["web", "db"], label: "paid + job 41" },
        { type: "state", node: "db", light: "work", detail: "invoices + job 41" },
        { type: "state", node: "web", light: "work", with: true },
        { type: "note", node: "db", text: "paid + job: one commit", tone: "work", with: true },
      ],
    },
    {
      title: "Workers claim rows with SKIP LOCKED",
      short: "Claim jobs",
      text: "Worker 1 and Worker 2 claim rows with FOR UPDATE SKIP LOCKED, so they take jobs 41 and 42 without blocking each other. At 600 jobs a minute, 10 a second, about 2 queries each (claim and finish) make 20 queries a second.",
      focus: ["db", "w1", "w2"],
      metrics: { jobq: { n: 20, unit: "/s" } },
      facts: [["Jobs", "600/min = 10/s"], ["Per job", "2 queries: claim, finish"], ["Job queries", "20/s"]],
      changes: ["+ Worker 1, Worker 2", "+ Claims with SKIP LOCKED", "~ 20 job queries a second"],
      events: [
        { type: "show", nodes: ["w1", "w2"] },
        { type: "state", node: "db", readout: "", detail: "invoices + jobs", with: true },
        { type: "packet", path: ["w1", "db"], label: "claim" },
        { type: "packet", path: ["w2", "db"], label: "claim", with: true },
        { type: "packet", path: ["db", "w1"], label: "job 41", kind: "work" },
        { type: "packet", path: ["db", "w2"], label: "job 42", kind: "work", with: true },
        { type: "state", nodes: ["w1", "w2"], light: "work" },
        { type: "note", node: "db", text: "no blocking", tone: "work", with: true },
        {
          type: "stream", every: 260, routes: [
            { path: ["w1", "db"], w: 1 },
            { path: ["w2", "db"], w: 1 },
            { path: ["db", "w1"], w: 1, kind: "work" },
            { path: ["db", "w2"], w: 1, kind: "work" },
          ],
        },
      ],
    },
    {
      title: "Move to a broker on evidence",
      short: "Message broker",
      text: "When job queries rank among your costliest, row churn keeps Postgres vacuum busy, or several consumers need the same events, Message broker takes the jobs and Database runs no job queries. Brokers don’t give exactly-once processing, so keep every job safe to retry.",
      focus: ["web", "db", "broker", "w1", "w2"],
      metrics: { jobq: { n: 0, unit: "/s" } },
      facts: [["Cost", "job queries rank high"], ["Churn", "vacuum kept busy"], ["Consumers", "several, same events"]],
      changes: ["+ Message broker", "− Job queries on Database", "~ Jobs must stay retry-safe"],
      events: [
        { type: "show", nodes: ["broker"] },
        { type: "state", node: "db", light: "on", readout: "", detail: "Postgres", with: true },
        { type: "state", nodes: ["w1", "w2"], detail: "takes broker jobs", with: true },
        { type: "state", node: "broker", light: "on" },
        {
          type: "stream", every: 240, routes: [
            { path: ["web", "broker"], w: 2 },
            { path: ["web", "db"], w: 1 },
            { path: ["broker", "w1"], w: 1, kind: "work" },
            { path: ["broker", "w2"], w: 1, kind: "work" },
          ],
        },
        { type: "note", node: "w1", text: "safe to run twice" },
      ],
    },
  ],
};
