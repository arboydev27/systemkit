import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Reversible decisions and changing your mind": behind App server Database moves to a larger machine and a cache
// comes in, while Message broker stays a swap for later, all internal (0 of 3 hard to undo). Then the three that bind you:
// a customer ID added to every row (backfill every table, audit every query), webhook v1 as a promise to Customer system,
// and a CRM that also writes addresses (1 Main St against 9 Elm St) until App server is named the one owner. The jobs stay
// in a job table and the broker waits on a written trigger (job queries over 20% of database time, or jobs waiting over a
// minute for a week), and lead time: 2× headroom at 10% growth a month lasts about 7 months (1.1⁷ ≈ 1.95, the meter going
// from half full to 0.975), so a 4-month fix starts by month 3 (the meter at 1.1³ ÷ 2 ≈ 0.665) and is ready by month 7.
// App server stands in the middle lane so its cables fan out to the parts on either side: Customer system and CRM before
// it, Database and Message broker after it, Cache beside it. Cache sits just under App server's tag on a wide screen, so
// it is the part that never takes a note; Message broker's note (step 6) lands clear of every tag. On a phone that is
// three rows of two with App server in the middle. Pills only on Database (nothing right of it); "scaled up" is short
// enough to stay inside a phone's edge, where Database stands in the left column.
export const osReversibleStage: StageScene = {
  id: "os-reversible",
  intro: "Watch which changes to the B2B app stay cheap to undo, which three bind you, and when to start a fix.",
  metrics: [
    { id: "hard", label: "Hard to undo" },
    { id: "lasts", label: "Headroom" },
    { id: "start", label: "Start fix by" },
  ],
  nodes: [
    { id: "web", role: "web", label: "App server", detail: "the monolith", at: [1, 0] },
    { id: "db", role: "database", label: "Database", detail: "Postgres", at: [2, -1] },
    { id: "cache", role: "cache", label: "Cache", detail: "added later", at: [1, 1.1] },
    { id: "broker", role: "queue", label: "Message broker", detail: "swap later", at: [2, 1], opts: { items: 0 } },
    { id: "customer", role: "external", label: "Customer system", detail: "built on webhooks", at: [0, -1], appear: 2 },
    { id: "crm", role: "web", label: "CRM", detail: "also writes address", at: [0, 1], appear: 3 },
  ],
  links: [
    { from: "web", to: "db" },
    { from: "web", to: "cache" },
    { from: "web", to: "broker" },
    { from: "web", to: "customer" },
    { from: "web", to: "crm" },
  ],
  steps: [
    {
      title: "Internal swaps can be undone later",
      short: "Internal swaps",
      text: "Behind App server, Database moves to a larger machine and Cache comes in; Message broker could take the jobs later. App server answers as before. Each change is mostly internal, so it can usually happen later with little damage: decide these quickly.",
      metrics: { hard: { n: 0, unit: " of 3" } },
      facts: [["Larger machine", "move later"], ["Cache", "add later"], ["Job table → broker", "swap later"]],
      changes: ["~ Database on a larger machine", "+ Cache", "~ Broker left for later"],
      events: [
        { type: "state", node: "web", light: "on" },
        { type: "stream", every: 320, routes: [{ path: ["web", "db"] }], with: true },
        { type: "state", node: "db", light: "on", readout: "scaled up", opts: { big: true } },
        { type: "state", node: "cache", light: "work" },
        { type: "stream", every: 280, routes: [{ path: ["web", "db"], w: 2 }, { path: ["web", "cache"], w: 2, kind: "work" }], with: true },
        { type: "note", node: "web", text: "all internal" },
      ],
    },
    {
      title: "The data model reaches every table",
      short: "Data model",
      text: "App server adds a customer ID to every row of Database after the fact, so every table needs a backfill and every query an audit. History you never recorded can’t be recreated. The data model is the first thing hard to undo.",
      focus: ["web", "db"],
      metrics: { hard: { n: 1, unit: " of 3" } },
      facts: [["Added later", "customer ID, every row"], ["Costs", "backfill + audit"], ["Never recorded", "can’t be recreated"]],
      changes: ["+ Customer ID on every row", "~ Backfill every table", "~ Audit every query"],
      events: [
        { type: "packet", path: ["web", "db"], label: "add customer_id" },
        { type: "state", node: "db", light: "hot", tone: "hot", readout: "backfill every table" },
        { type: "note", node: "web", text: "audit every query", with: true },
        { type: "note", node: "db", text: "unrecorded history: lost", tone: "hot", with: true },
      ],
    },
    {
      title: "A public API becomes a promise",
      short: "Public API",
      text: "Customer system is built on webhook v1, which App server sends. Once customers integrate, any change needs versioning and a deprecation period, and even undocumented behavior gets depended on. A public API is the second thing hard to undo.",
      focus: ["web", "customer"],
      metrics: { hard: { n: 2, unit: " of 3" } },
      facts: [["Contract", "webhook v1"], ["A change needs", "versioning + deprecation"], ["Depended on", "undocumented behavior"]],
      changes: ["+ Customer system", "+ Webhook v1, a contract", "~ 2 of 3 hard to undo"],
      events: [
        { type: "state", node: "db", light: "on", tone: "", readout: "" },
        { type: "show", nodes: ["customer"] },
        { type: "packet", path: ["web", "customer"], label: "webhook v1" },
        { type: "state", node: "customer", light: "on" },
        { type: "note", node: "customer", text: "depends on v1, quirks too", with: true },
      ],
    },
    {
      title: "Two writers of one address disagree",
      short: "Two writers",
      text: "CRM arrives and also writes customer addresses. App server saves 1 Main St to Database while CRM records 9 Elm St, so the two systems disagree about one customer. Data ownership is the third thing hard to undo.",
      focus: ["crm", "web", "db"],
      frame: ["customer", "crm", "web", "broker", "cache", "db"],
      metrics: { hard: { n: 3, unit: " of 3" } },
      facts: [["Database", "1 Main St"], ["CRM", "9 Elm St"]],
      changes: ["+ CRM, a second writer", "~ 1 Main St against 9 Elm St", "~ 3 of 3 hard to undo"],
      events: [
        { type: "state", node: "customer", light: "idle" },
        { type: "show", nodes: ["crm"] },
        { type: "packet", path: ["web", "db"], label: "address = 1 Main St" },
        { type: "state", node: "db", light: "on", readout: "address: 1 Main St" },
        { type: "state", node: "crm", light: "hot", tone: "hot" },
        { type: "note", node: "crm", text: "has 9 Elm St", tone: "hot", with: true },
      ],
    },
    {
      title: "Name one owner for each kind of data",
      short: "One owner",
      text: "App server becomes the one source of truth for addresses. CRM stops writing its own and reads the address from App server instead, so both show 1 Main St and can’t drift apart again.",
      focus: ["crm", "web", "db"],
      frame: ["customer", "crm", "web", "broker", "cache", "db"],
      facts: [["Owner", "App server"], ["CRM", "reads, never writes"]],
      changes: ["~ App server owns addresses", "~ CRM reads, no longer writes", "~ Both show 1 Main St"],
      events: [
        { type: "state", node: "crm", light: "on", tone: "", detail: "reads from app" },
        { type: "packet", path: ["crm", "web", "db"], label: "read address" },
        { type: "packet", path: ["db", "web", "crm"], label: "1 Main St", kind: "response" },
        { type: "state", node: "crm", light: "work" },
        { type: "note", node: "crm", text: "reads 1 Main St", tone: "work", with: true },
        { type: "note", node: "web", text: "owns addresses", tone: "work", with: true },
      ],
    },
    {
      title: "Write down what would change your mind",
      short: "Revisit trigger",
      text: "Jobs stay in a job table in Database, and Message broker waits on written evidence: “Revisit if job queries exceed 20% of database time, or if jobs wait over a minute during normal use for a week.” The thresholds are yours to choose.",
      focus: ["web", "db", "broker"],
      frame: ["customer", "crm", "web", "broker", "cache", "db"],
      facts: [["Use", "a job table"], ["Revisit if", "job queries > 20% of DB time"], ["Or if", "jobs wait > 1 min for a week"]],
      changes: ["+ Job table in Database", "+ Written revisit trigger", "~ Broker waits for the trigger"],
      events: [
        { type: "state", node: "crm", light: "idle" },
        { type: "state", node: "db", light: "on", readout: "", detail: "invoices + jobs", with: true },
        { type: "state", node: "broker", detail: "if the trigger fires", with: true },
        { type: "stream", every: 300, routes: [{ path: ["web", "db"], kind: "work" }] },
        { type: "state", node: "db", readout: "job queries < 20%" },
        { type: "note", node: "broker", text: "revisit at 20%", with: true },
      ],
    },
    {
      title: "2× headroom lasts about 7 months",
      short: "Headroom lasts",
      text: "A load test shows Database handles 2 times today’s peak, so its meter starts half full. Load grows 10% a month, and since 1.1 to the 7th power is about 1.95, the meter nearly tops out: the headroom lasts about 7 months.",
      focus: ["web", "db"],
      metrics: { lasts: "≈ 7 months" },
      facts: [["Load test", "2× today’s peak"], ["Growth", "10% a month"], ["1.1⁷", "≈ 1.95"]],
      changes: ["~ Load 1× → 1.95× of today", "~ Headroom: about 7 months"],
      events: [
        { type: "state", node: "db", light: "on", readout: "month 0: 1× peak", meter: 0.5 },
        { type: "stream", every: 420, routes: [{ path: ["web", "db"] }], with: true },
        { type: "pause", ms: 900 },
        { type: "stream", every: 300, routes: [{ path: ["web", "db"] }] },
        { type: "state", node: "db", readout: "growing 10% a month", meter: 0.75, with: true },
        { type: "pause", ms: 600 },
        { type: "stream", every: 220, routes: [{ path: ["web", "db"] }] },
        { type: "state", node: "db", light: "hot", tone: "hot", readout: "month 7: 1.95×", meter: 0.975, with: true },
      ],
    },
    {
      title: "Start a 4-month fix by month 3",
      short: "Lead time",
      text: "Reversible doesn’t mean free: fixes have lead time. With about 7 months of headroom and a fix that takes 4, start by about month 3, where Database’s meter now stands. A signed contract requiring something is evidence too: build it now.",
      focus: ["web", "db"],
      metrics: { start: "month 3" },
      facts: [["Headroom lasts", "≈ 7 months"], ["Fix takes", "4 months"], ["Signed contract", "evidence: build now"]],
      changes: ["+ Fix starts by month 3", "~ Ready by month 7"],
      events: [
        { type: "state", node: "db", light: "work", tone: "", readout: "month 3: start fix", meter: 0.665 },
        { type: "note", node: "db", text: "fix ready by month 7", tone: "work", with: true },
      ],
    },
  ],
};
