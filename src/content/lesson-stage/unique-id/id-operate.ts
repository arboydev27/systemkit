import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Prove the service remains unique": a staging rig where workers pour IDs into an ID table with a unique index.
// A clean run of millions of IDs rejects none and proves little. Then the four faults, two at a time: Worker A’s clock
// steps back 5 s (it stops, Monitoring raises a rollback alert), Worker B is killed mid-millisecond and restarts under
// the same ID (it waits past its last millisecond), Worker C is blocked from the registry until its lease expires (it
// stops), Worker D is pushed past 4,096 IDs in one millisecond (the 4,097th waits); 4 of 4 faults, still 0 rejected.
// Then a new epoch (start of 2024 → start of 2025): millisecond 1,000 with the same worker (dc 3 · machine 7) and
// sequence 5 encodes 4,194,725,893 again, and the unique index rejects it (1 rejected row). Then the path end to end:
// a JSON number makes the Browser show 419430400000421900, a JSON string keeps 419430400000421893 (the big ID stays a
// string here: a number literal would itself lose the digits). Last, Worker A is down: the App server asks it for an
// ID, gets none, and answers 503 rather than reuse one. One chain left to right: workers (A | B, then C | D in the same
// slots) → ID table → Monitoring, which gives its slot to the App server, with the Browser beyond. Worker A comes back
// alone at [0, 0] for the epoch; step 5 leaves it out, so a phone frames three rows, and step 6 stands it in the ID
// table’s slot, cabled to the App server, so the call to a dead generator is drawn.
// The ID table stands at tier 1.3 so the notes over the lower workers clear its tag on a wide screen; worker notes
// stay under 19 characters so a phone row of two keeps its names large. The browser notes start with words: a note’s
// width is estimated per character, and one that is mostly digits overflows its pill. The Browser stands at 3.6 so
// the resting 18-digit message clears the App server on a wide screen under reduced motion (further out, phone notes
// drop under 10 px). Step 5 frames its own three parts, and no framed part carries a pill at either end of it: a phone
// spaces its rows for pills held at a step's start as well as its end, so a pill left on the ID table by step 4 would
// play step 5 zoomed out and re-fit when it settles. So step 4 puts “epoch 2025” on Worker A as a readout (Worker A
// leaves in step 5, out of its frame) and says “rejected” in the ID table’s note, not in a readout. Step 4 sets no
// frame: a phone frames its focus, Worker A over the ID table, at full size, and the wide screen still shows Monitoring.
// Step 5 lists two changes, not three: the control already says “JSON number or string”, and the shorter panel shows
// its buttons whole on a wide screen.
export const idOperateStage: StageScene = {
  id: "id-operate",
  intro: "Watch a staging run break four workers on purpose while a unique index hunts for repeats, then follow one ID to a browser.",
  metrics: [
    { id: "faults", label: "Faults hit" },
    { id: "rejected", label: "Rejected rows" },
  ],
  nodes: [
    { id: "a", role: "idgen", label: "Worker A", detail: "issues IDs", at: [0, -1] },
    { id: "b", role: "idgen", label: "Worker B", detail: "issues IDs", at: [0, 1] },
    { id: "c", role: "idgen", label: "Worker C", detail: "registry blocked", at: [0, -1], appear: 2 },
    { id: "d", role: "idgen", label: "Worker D", detail: "4,097 in 1 ms", at: [0, 1], appear: 2 },
    { id: "table", role: "database", label: "ID table", detail: "unique index on ID", at: [1.3, 0] },
    { id: "mon", role: "monitor", label: "Monitoring", detail: "clocks, leases, load", at: [2.4, 0] },
    { id: "app", role: "web", label: "App server", detail: "JSON API", at: [2.4, 0], appear: 4 },
    { id: "browser", role: "client", label: "Browser", detail: "JavaScript client", at: [3.6, 0], appear: 4 },
  ],
  links: [
    { from: "a", to: "table" },
    { from: "b", to: "table" },
    { from: "c", to: "table" },
    { from: "d", to: "table" },
    { from: "table", to: "mon" },
    { from: "table", to: "app" },
    { from: "app", to: "browser" },
    { from: "a", to: "app", unless: "table" },
  ],
  steps: [
    {
      title: "A clean load test proves little",
      short: "Clean run",
      text: "Worker A and Worker B load millions of IDs into the ID table; its unique index rejects none. Monitoring tracks IDs per second, exhaustion, clock rollback, skew, lease failures, latency and allocation failures. A finite clean run is no proof: it never triggers a fault.",
      facts: [["Rejected rows", "0, but no proof"], ["Uniqueness rests on", "unique live worker IDs"], ["And on", "time · sequence never repeating"]],
      metrics: { faults: { n: 0, unit: " of 4" }, rejected: 0 },
      changes: ["+ Millions of IDs loaded", "+ Unique index checks repeats", "~ 0 rows rejected"],
      events: [
        { type: "state", nodes: ["a", "b"], light: "work" },
        { type: "state", node: "table", light: "work", readout: "0 rejected", with: true },
        { type: "state", node: "mon", light: "on", readout: "no alerts", with: true },
        { type: "stream", every: 220, routes: [{ path: ["a", "table"], kind: "work" }, { path: ["b", "table"], kind: "work" }] },
      ],
    },
    {
      title: "Step a clock back, kill a worker",
      short: "Clock, restart",
      text: "In staging, inject the faults on purpose. Worker A’s clock steps back 5 seconds: it stops issuing, and Monitoring raises a rollback alert. Worker B is killed mid-millisecond and restarts under the same ID: it waits past its last millisecond. Still 0 rows rejected.",
      facts: [["Clock back 5 s", "stop and alert"], ["Restart, same ID", "wait past last ms"], ["Rejected rows", "0"]],
      metrics: { faults: { n: 2, unit: " of 4" } },
      changes: ["+ Worker A’s clock back 5 s", "+ Worker B killed, restarted", "+ Rollback alert", "~ Still 0 rejected"],
      events: [
        { type: "state", node: "a", light: "hot", detail: "clock back 5 s" },
        { type: "note", node: "a", text: "clock back: stops", tone: "hot", with: true },
        { type: "state", node: "mon", light: "hot", readout: "rollback alert", tone: "hot", with: true },
        { type: "state", node: "b", down: true, detail: "killed, restarted" },
        { type: "pause", ms: 600 },
        { type: "state", node: "b", down: false, light: "work" },
        { type: "note", node: "b", text: "waits past last ms", with: true },
        { type: "stream", every: 300, routes: [{ path: ["b", "table"], kind: "work" }] },
      ],
    },
    {
      title: "Block a lease, overflow a millisecond",
      short: "Lease, overflow",
      text: "Worker C is blocked from the registry until its lease expires: it stops issuing. Worker D is pushed past 4,096 IDs in one millisecond: the 4,097th waits for the next. All four faults hit and 0 rows are rejected: now the clean result means something.",
      facts: [["Faults hit", "4 of 4"], ["Rejected rows", "0"], ["Skip the faults", "a billion IDs prove nothing"]],
      metrics: { faults: { n: 4, unit: " of 4" } },
      changes: ["− Worker A and Worker B", "+ Worker C’s lease expires", "+ Worker D past 4,096 in 1 ms", "~ 4 of 4 faults, 0 rejected"],
      events: [
        { type: "hide", nodes: ["a", "b"] },
        { type: "show", nodes: ["c", "d"], with: true },
        { type: "state", node: "c", light: "hot" },
        { type: "note", node: "c", text: "lease out: stops", tone: "hot", with: true },
        { type: "state", node: "mon", readout: "lease alert", with: true },
        { type: "state", node: "d", light: "hot" },
        { type: "stream", every: 140, routes: [{ path: ["d", "table"], kind: "work" }], with: true },
        { type: "note", node: "d", text: "4,097th: next ms", with: true },
      ],
    },
    {
      title: "A new epoch repeats an old ID",
      short: "New epoch",
      text: "Worker A’s epoch moves from the start of 2024 to the start of 2025: new timestamps shrink, so new IDs sort below old ones. Millisecond 1,000, same worker and sequence, repeats 4,194,725,893; the unique index rejects it. Version the layout or use a new namespace.",
      focus: ["a", "table"],
      facts: [["2024 epoch, ms 1,000", "4,194,725,893"], ["2025 epoch, ms 1,000", "4,194,725,893"], ["Same fields", "dc 3 · machine 7 · seq 5"]],
      metrics: { rejected: { n: 1, tone: "hot" } },
      changes: ["− Worker C and Worker D", "~ Epoch 2024 → 2025", "+ 4,194,725,893 again", "+ 1 row rejected"],
      events: [
        { type: "hide", nodes: ["c", "d"] },
        { type: "show", nodes: ["a"], at: { a: [0, 0] }, with: true },
        { type: "state", node: "a", light: "on", detail: "dc 3 · machine 7", readout: "epoch 2025", with: true },
        { type: "state", node: "mon", light: "on", readout: "", tone: "", with: true },
        { type: "state", node: "table", light: "on", readout: "", tone: "", with: true },
        { type: "packet", path: ["a", "table"], label: "4,194,725,893" },
        { type: "state", node: "table", light: "hot" },
        { type: "note", node: "table", text: "duplicate key: rejected", tone: "hot", with: true },
      ],
    },
    {
      title: "Send IDs to browsers as strings",
      short: "As strings",
      text: "Check every hop end to end: the ID table’s signed 64-bit key, the App server’s JSON, the Browser’s JavaScript. Pick JSON number: the Browser shows 419430400000421900. Pick JSON string: it keeps 419430400000421893. Discord’s API returns its IDs as strings for this reason.",
      frame: ["table", "app", "browser"],
      facts: [["As a Number", "419430400000421900"], ["As a string", "419430400000421893"]],
      metrics: { rejected: 1 },
      changes: ["− Monitoring and Worker A", "+ App server and Browser"],
      events: [
        { type: "hide", nodes: ["mon", "a"] },
        { type: "show", nodes: ["app", "browser"], with: true },
        { type: "state", node: "a", readout: "", with: true },
        { type: "state", node: "table", light: "on", with: true },
        { type: "note", node: "table", text: "signed 64-bit: positive" },
        { type: "packet", path: ["table", "app"], label: "row", kind: "response", with: true },
        { type: "state", node: "app", light: "on" },
      ],
      control: {
        label: "Send the ID as",
        options: [
          {
            label: "JSON number",
            events: [
              // the note before its message: under reduced motion a resting message keeps clear of earlier notes only
              { type: "note", node: "browser", text: "as a Number: …421900", tone: "hot" },
              { type: "packet", path: ["app", "browser"], label: "419430400000421893", kind: "response", with: true },
              { type: "state", node: "browser", light: "hot", tone: "hot" },
            ],
          },
          {
            label: "JSON string",
            events: [
              { type: "note", node: "browser", text: "as a string: …421893", tone: "work" },
              { type: "packet", path: ["app", "browser"], label: "“419430400000421893”", kind: "response", with: true },
              { type: "state", node: "browser", light: "work", tone: "" },
            ],
          },
        ],
      },
    },
    {
      title: "Fail clearly; never reuse an ID",
      short: "Fail clearly",
      text: "The App server asks Worker A for a new order’s ID, but Worker A is down. The App server answers 503 rather than silently reuse an ID; an approved fallback namespace is the other choice. Document what public IDs reveal, and authorize separately.",
      facts: [["Generator down", "fail clearly, or fallback"], ["Never", "silently reuse an ID"], ["Public IDs", "not authorization"]],
      changes: ["− ID table", "+ Worker A down", "+ 503: no ID, none reused"],
      events: [
        { type: "hide", nodes: ["table"] },
        { type: "show", nodes: ["a"], at: { a: [1.3, 0] }, with: true },
        { type: "state", node: "a", light: "on", detail: "ID generator", with: true },
        { type: "state", node: "browser", light: "on", tone: "", with: true },
        { type: "state", node: "app", light: "on", with: true },
        { type: "state", node: "a", down: true, light: "hot" },
        { type: "note", node: "a", text: "down: no new IDs", tone: "hot", with: true },
        { type: "packet", path: ["app", "a"], label: "next ID", lost: true },
        { type: "note", node: "app", text: "no silent reuse" },
        { type: "note", node: "browser", text: "got 503: no ID", with: true },
        { type: "packet", path: ["app", "browser"], label: "503", kind: "quiet", with: true },
      ],
    },
  ],
};
