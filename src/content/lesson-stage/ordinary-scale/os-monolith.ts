import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Monolith or services": one request (POST /invoices/41/pay) crosses one deployable with function calls inside;
// split into four services at 99.9% each it needs all of them over 3 network calls, about 99.6% together (0.999⁴), and a
// timed-out charge leaves invoice 41 half done; a modular monolith keeps one deploy with module boundaries a build check
// guards; month-end PDFs crash it (failure isolation), a worker pool from the same codebase contains them (still 1
// deployable), and only then is the one PDF module extracted (deployables 1 → 2, 1 network call), checking the pressure fell.
// The services rise where the Monolith and Database stood, two to a row, so a phone keeps the depth of the first step.
export const osMonolithStage: StageScene = {
  id: "os-monolith",
  intro: "Watch one request cross one deployable, then four services, and see which pressure earns a split.",
  metrics: [{ id: "deploys", label: "Deployables" }, { id: "calls", label: "Network calls" }],
  nodes: [
    { id: "users", role: "crowd", label: "Users", detail: "use the B2B app", at: [0, 0] },
    { id: "mono", role: "web", label: "Monolith", detail: "one deployable", at: [1, 0], opts: { big: true } },
    { id: "db", role: "database", label: "Database", detail: "Postgres", at: [2, 0] },
    { id: "s1", role: "web", label: "Accounts service", detail: "own deploy", at: [1, -0.8], appear: 1 },
    { id: "s2", role: "web", label: "Invoices service", detail: "own deploy", at: [1, 0.8], appear: 1 },
    { id: "s3", role: "web", label: "Payments service", detail: "own deploy", at: [2.2, -0.8], appear: 1 },
    { id: "s4", role: "web", label: "PDF service", detail: "own deploy", at: [2.2, 0.8], appear: 1 },
    { id: "pdf", role: "worker", label: "PDF workers", detail: "same codebase", at: [1, 1.6], appear: 5 },
  ],
  links: [
    { from: "users", to: "mono" },
    { from: "mono", to: "db" },
    { from: "users", to: "s1" },
    { from: "s1", to: "s2" },
    { from: "s2", to: "s3" },
    { from: "s2", to: "s4" },
    { from: "mono", to: "pdf" },
    { from: "mono", to: "s4" },
  ],
  steps: [
    {
      title: "One deployable: modules call functions",
      short: "One deployable",
      text: "Users send POST /invoices/41/pay to the Monolith. Inside it, the Accounts, Invoices, Payments and PDF modules call each other as functions, and one Database transaction saves the result. There is one deployable to ship.",
      metrics: { deploys: 1, calls: 0 },
      facts: [["Modules", "Accounts, Invoices, Payments, PDF"], ["Between them", "function calls"]],
      changes: ["+ POST /invoices/41/pay", "~ 4 modules, 1 deployable"],
      events: [
        { type: "packet", path: ["users", "mono"], label: "POST /invoices/41/pay" },
        { type: "state", node: "mono", light: "on" },
        { type: "note", node: "mono", text: "function calls inside", with: true },
        { type: "packet", path: ["mono", "db"], label: "one transaction" },
        { type: "state", node: "db", light: "on" },
        { type: "packet", path: ["db", "mono"], label: "committed", kind: "response" },
        { type: "state", node: "mono", light: "work" },
        { type: "state", node: "db", light: "idle", with: true },
        { type: "note", node: "db", text: "one transaction", tone: "work", with: true },
      ],
    },
    {
      title: "Split it, and every hop can fail",
      short: "Four services",
      text: "The Monolith becomes four services, each with its own deploys, dashboards and versioned contract. The request needs all four, over 3 network calls. Each is 99.9% available, so with independent failures it succeeds about 99.6% of the time (0.999 to the 4th power).",
      frame: ["users", "s1", "s2", "s3", "s4"],
      metrics: { deploys: 4, calls: 3 },
      facts: [["Each service", "99.9%"], ["All four", "≈ 99.6%"], ["Math", "0.999⁴"]],
      changes: ["− Monolith", "+ 4 services, each 99.9%", "+ 3 network calls"],
      events: [
        { type: "hide", nodes: ["mono", "db"] },
        { type: "show", nodes: ["s1", "s2", "s3", "s4"], with: true },
        { type: "state", nodes: ["s1", "s2", "s3", "s4"], readout: "99.9%", with: true },
        { type: "packet", path: ["users", "s1", "s2"], label: "pay 41" },
        { type: "packet", path: ["s2", "s3"], label: "charge 41" },
        { type: "packet", path: ["s2", "s4"], label: "receipt 41", with: true },
        { type: "state", nodes: ["s1", "s2", "s3", "s4"], light: "work" },
      ],
    },
    {
      title: "A timeout leaves work half done",
      short: "Half done",
      text: "Invoices service saves invoice 41, then its charge call to Payments service times out, and nobody knows whether the charge went through. One transaction has become steps that can half-finish.",
      focus: ["s2", "s3"],
      frame: ["users", "s1", "s2", "s3", "s4"],
      facts: [["Was", "one transaction"], ["Now", "steps that half-finish"]],
      changes: ["+ Charge call timeout", "~ Invoice 41 saved, charge unknown"],
      events: [
        { type: "state", nodes: ["s1", "s2", "s3", "s4"], light: "idle", readout: "" },
        { type: "state", node: "s2", light: "on", readout: "41 saved" },
        { type: "packet", path: ["s2", "s3"], label: "charge 41", kind: "hot", lost: true },
        { type: "state", node: "s2", light: "hot" },
        { type: "state", node: "s3", readout: "charge unknown", tone: "hot", with: true },
      ],
    },
    {
      title: "A modular monolith keeps one deploy",
      short: "Modular monolith",
      text: "The four services fold back into one Monolith, boundaries kept inside: each module has a small interface and owns its tables, and a check in the build stops other modules querying them. It keeps one deploy and can still use a database transaction.",
      // Framed from the start, so a wide camera closes in as the Monolith rises rather than after the build check.
      frame: ["users", "mono", "db"],
      metrics: { deploys: 1, calls: 0 },
      facts: [["Interface", "small"], ["Tables", "one owner each"], ["Enforced", "in the build"]],
      changes: ["− 4 services", "+ Module boundaries", "+ Build check"],
      events: [
        { type: "hide", nodes: ["s1", "s2", "s3", "s4"] },
        { type: "show", nodes: ["mono", "db"], with: true },
        { type: "state", node: "mono", light: "on", detail: "modules own tables", with: true },
        { type: "state", node: "db", detail: "tables per module", with: true },
        // One message on the cable: an allowed query resting there under reduced motion would cover this one's ×.
        { type: "packet", path: ["mono", "db"], label: "Payments → invoices", kind: "quiet", lost: true },
        { type: "note", node: "mono", text: "build check blocks it", tone: "work" },
        { type: "state", node: "mono", light: "work" },
      ],
    },
    {
      title: "Name the pressure: PDFs crash it",
      short: "Named pressure",
      text: "At month end, PDF generation uses so much memory that the Monolith goes down and takes every feature with it. That is a named pressure, failure isolation; the other three are team coordination, deploy conflicts and independent scaling.",
      facts: [["Pressure", "failure isolation"], ["The others", "coordination, deploys, scaling"]],
      changes: ["+ Month-end PDFs", "− Monolith out of memory", "~ Every feature down"],
      events: [
        { type: "state", node: "mono", light: "on", readout: "month-end PDFs", meter: 0.5 },
        { type: "pause", ms: 400 },
        { type: "state", node: "mono", light: "hot", tone: "hot", readout: "memory full", meter: 1 },
        { type: "pause", ms: 500 },
        { type: "state", node: "mono", down: true },
        { type: "note", node: "mono", text: "PDFs: out of memory", tone: "hot", with: true },
        { type: "note", node: "users", text: "every feature down", tone: "hot", with: true },
      ],
    },
    {
      title: "Try a worker pool from the same code",
      short: "Worker pool",
      text: "PDF generation moves to PDF workers, a separate pool of processes built from the same codebase. Their memory use can’t kill the Monolith, which serves pages again. It is still one deployable, with no new network contract or database.",
      metrics: { deploys: 1, calls: 0 },
      facts: [["Code", "same codebase"], ["New contract", "none"]],
      changes: ["+ PDF workers", "~ Monolith back up"],
      events: [
        { type: "state", node: "mono", down: false, light: "work", tone: "", readout: "", meter: null },
        { type: "show", nodes: ["pdf"] },
        { type: "state", node: "pdf", light: "work", readout: "PDF jobs" },
        // With PDF workers beside it, a phone stands the Monolith left of centre: its notes stay short to clear the edge.
        { type: "note", node: "mono", text: "serving pages", tone: "work", with: true },
        {
          type: "stream", every: 260, routes: [
            { path: ["users", "mono"], w: 2 },
            { path: ["mono", "pdf"], w: 1, kind: "work" },
          ],
        },
      ],
    },
    {
      title: "Extract one module, then check",
      short: "Extract one",
      text: "If PDFs still need their own runtime, or a team comes to own them, extract that one module: PDF workers become a PDF service. It adds a network call, retries, versioning and a second deploy, so check that the pressure actually fell.",
      metrics: { deploys: 2, calls: 1 },
      facts: [["Extract", "one module at a time"], ["Start with", "clearest owner, fewest shared tables"], ["Head count", "settles nothing"]],
      changes: ["− PDF workers", "+ PDF service, own deploy", "+ 1 network call"],
      events: [
        { type: "hide", nodes: ["pdf"] },
        { type: "show", nodes: ["s4"], at: { s4: [1, 1.6] }, with: true },
        // No reply: on a phone the two stand side by side and a resting reply would sit on the request.
        { type: "packet", path: ["mono", "s4"], label: "PDF jobs" },
        { type: "state", node: "s4", light: "work" },
        { type: "note", node: "mono", text: "pressure fell?", with: true },
      ],
    },
  ],
};
