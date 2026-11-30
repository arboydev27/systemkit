import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Compare the simplest generators first": an App server that needs 500 IDs/s calls one Ticket server per ID
// (Flickr ran two, odd and even), then leases a block of 10,000 (10,001–20,000), so it calls once every 20 s, not 500
// times a second, and rides out a Ticket server outage (next ID 15,001 ten seconds in). A crash with 15,001 next
// discards 15,001–20,000, a gap of 5,000; the restart leases 20,001–30,000. Then 128-bit UUIDs with no call: UUIDv4's
// three inserts land in scattered drawers of the Orders index (drawers 2, 9, 5), UUIDv7's at the end (drawer 11).
// The close picks by contract: roughly time-ordered 64-bit integers need a Snowflake-style Worker; if 128 bits fit,
// UUIDv7 is often easiest; at 500 IDs/s on one database the Ticket server (one call per ID) may be enough.
// The Ticket server and then the Orders index share the slot at [1.2, 0.75], so the App–Ticket cable leaves
// down-right and resting “lease a block” messages lie clear of the App server’s pill, while the UUID inserts keep
// the long down-right cable they stack along. The Worker arrives at [1.2, −0.75]. Tier 1.2, a little past 1, lets
// the App server’s pill clear the Ticket server’s tag; lanes ±0.75 keep a phone row of two at full size and the
// Worker’s note on stage. “500/s, one DB” hides the index and brings the Ticket server back: step 1’s picture again.
// The close reads one way: ink for a cost (“needs worker IDs”), blue for a fit (UUIDv7, the Ticket server). Under
// “64-bit, ordered” the App server's detail reads “on many machines”, the contract's reason for a Worker; the other two
// options set it back to “needs 500 IDs/s” (details show only on a wide screen).
export const idOptionsStage: StageScene = {
  id: "id-options",
  intro: "Watch one App server get its IDs from a ticket server, then in leased blocks, then as UUIDs with no call at all.",
  metrics: [
    { id: "calls", label: "Allocator calls" },
    { id: "size", label: "ID size" },
    { id: "gap", label: "Gap" },
  ],
  nodes: [
    { id: "app", role: "web", label: "App server", detail: "needs 500 IDs/s", at: [0, 0] },
    { id: "tickets", role: "database", label: "Ticket server", detail: "next number", at: [1.2, 0.75] },
    { id: "index", role: "index", label: "Orders index", detail: "B-tree on the ID", at: [1.2, 0.75], appear: 4 },
    { id: "worker", role: "idgen", label: "Worker", detail: "Snowflake-style", at: [1.2, -0.75], appear: 6 },
  ],
  links: [
    { from: "app", to: "tickets" },
    { from: "app", to: "index" },
    { from: "app", to: "worker" },
  ],
  steps: [
    {
      title: "Every ID is a call to one ticket server",
      short: "Ticket server",
      text: "The App server needs 500 IDs a second and asks the Ticket server for each. A ticket server is a small database that hands out the next number; Flickr ran two, one odd and one even. Simple, but every caller depends on it.",
      facts: [["Each ID", "one call"], ["Flickr", "2 servers: odd, even"]],
      metrics: { calls: { n: 500, unit: "/s" }, size: "64 bits", gap: 0 },
      changes: ["+ Ticket server, next number", "+ 500 calls/s"],
      events: [
        { type: "state", node: "tickets", light: "on" },
        { type: "stream", every: 220, routes: [{ path: ["app", "tickets"] }, { path: ["tickets", "app"], kind: "response" }] },
        { type: "note", node: "tickets", text: "every caller depends on it", gap: 900 },
      ],
    },
    {
      title: "Lease a block of 10,000 numbers",
      short: "Lease a block",
      text: "With a lease, the App server takes a block of 10,000 numbers, 10,001–20,000, and spends it locally. At 500 IDs a second the block lasts 20 seconds, so it calls the Ticket server every 20 seconds rather than 500 times a second.",
      facts: [["Block", "10,001–20,000"], ["Lasts", "20 s at 500/s"]],
      metrics: { calls: "1 per 20 s" },
      changes: ["+ Block 10,001–20,000", "~ 1 call per 20 s, not 500/s"],
      events: [
        { type: "state", node: "tickets", light: "idle" },
        { type: "packet", path: ["app", "tickets"], label: "lease a block" },
        { type: "state", node: "tickets", light: "on" },
        { type: "packet", path: ["tickets", "app"], label: "10,001–20,000", kind: "response" },
        { type: "state", node: "tickets", light: "idle" },
        { type: "state", node: "app", light: "work", readout: "next 10,001", with: true },
      ],
    },
    {
      title: "The block rides out an allocator outage",
      short: "Allocator down",
      text: "The Ticket server goes down, and the App server keeps issuing from its block. Ten seconds in it has spent 5,000 numbers, and the next is 15,001. A block of 10,000 rides out an outage of up to 20 seconds.",
      facts: [["Spent", "10,001–15,000"], ["Covers", "up to 20 s"]],
      changes: ["+ Ticket server down", "~ Next ID 15,001"],
      events: [
        { type: "state", node: "tickets", light: "hot", tone: "hot", down: true },
        { type: "note", node: "tickets", text: "down", tone: "hot", with: true },
        { type: "pause", ms: 700 },
        { type: "state", node: "app", light: "work", readout: "next 15,001" },
        { type: "note", node: "app", text: "issuing from its block", tone: "work", with: true },
      ],
    },
    {
      title: "A crash leaves a gap of 5,000",
      short: "Crash, gap",
      text: "The Ticket server is back. The App server crashes with 15,001 next, restarts and leases a fresh block, 20,001–30,000. The unused 15,001–20,000 are discarded, a gap of 5,000 numbers. Fixed offsets like odd and even also get awkward as machines join or leave.",
      facts: [["Gap", "15,001–20,000"], ["New block", "20,001–30,000"]],
      metrics: { gap: 5000 },
      changes: ["~ Ticket server back", "+ App server crash, restart", "+ Gap of 5,000 numbers"],
      events: [
        { type: "state", node: "tickets", light: "idle", tone: "", down: false },
        { type: "state", node: "app", light: "hot", tone: "hot", down: true, readout: "" },
        { type: "pause", ms: 700 },
        { type: "state", node: "app", light: "on", tone: "", down: false },
        { type: "packet", path: ["app", "tickets"], label: "lease a block" },
        { type: "state", node: "tickets", light: "on" },
        { type: "packet", path: ["tickets", "app"], label: "20,001–30,000", kind: "response" },
        { type: "state", node: "tickets", light: "idle" },
        { type: "state", node: "app", light: "work", readout: "next 20,001", with: true },
        { type: "note", node: "app", text: "15,001–20,000 never used", with: true },
      ],
    },
    {
      title: "UUIDv4 needs no call but scatters inserts",
      short: "UUIDv4 scatters",
      text: "Now the App server makes 128-bit UUIDs itself, with no allocator call. UUIDv4 is random apart from 6 fixed bits, so collisions are negligible, but three inserts land on scattered pages of the Orders index. Random keys slow inserts into a large B-tree.",
      facts: [["Size", "128 bits"], ["Random", "all but 6 bits"], ["Inserts", "scattered pages"]],
      metrics: { calls: 0, size: "128 bits", gap: "—" },
      changes: ["− Ticket server", "+ Orders index, a B-tree", "+ UUIDv4, no call"],
      events: [
        { type: "hide", nodes: ["tickets"] },
        { type: "show", nodes: ["index"], with: true },
        { type: "state", node: "app", light: "idle", readout: "", with: true },
        { type: "packet", path: ["app", "index"], label: "insert UUIDv4" },
        { type: "state", node: "index", light: "on", opts: { mark: 2 } },
        { type: "packet", path: ["app", "index"], label: "insert UUIDv4", gap: 200 },
        { type: "state", node: "index", opts: { mark: 9 } },
        { type: "packet", path: ["app", "index"], label: "insert UUIDv4", gap: 200 },
        { type: "state", node: "index", opts: { mark: 5 } },
        { type: "note", node: "index", text: "scattered pages", with: true },
      ],
    },
    {
      title: "UUIDv7 inserts land at the end",
      short: "UUIDv7 lands last",
      text: "UUIDv7, standardized in RFC 9562, starts with a 48-bit Unix millisecond timestamp, then mostly random bits. It sorts roughly by creation time with no worker coordination, so all three inserts land on the Orders index’s last page. Postgres 18 can generate it natively.",
      facts: [["First 48 bits", "Unix ms timestamp"], ["Then", "mostly random"], ["Inserts", "the last page"]],
      changes: ["~ UUIDv4 → UUIDv7", "+ Inserts at the end"],
      events: [
        { type: "state", node: "index", light: "idle", opts: { mark: undefined } },
        { type: "packet", path: ["app", "index"], label: "insert UUIDv7" },
        { type: "state", node: "index", light: "work", opts: { mark: 11 } },
        { type: "packet", path: ["app", "index"], label: "insert UUIDv7", gap: 200 },
        { type: "packet", path: ["app", "index"], label: "insert UUIDv7", gap: 200 },
        { type: "note", node: "index", text: "lands at the end", tone: "work" },
      ],
    },
    {
      title: "Pick the simplest design that fits",
      short: "Pick one",
      text: "64-bit, ordered: no UUID gives roughly time-ordered 64-bit integers; a Snowflake-style Worker does, at the cost of worker IDs and watching clocks. 128 bits fit: UUIDv7 is often easiest. 500/s, one DB: the Ticket server may be enough. Decentralization is not a virtue by itself.",
      facts: [["64-bit, ordered", "Snowflake-style"], ["128 bits fit", "UUIDv7"], ["500/s, one DB", "Ticket server"]],
      changes: ["~ The contract picks the generator"],
      events: [{ type: "state", node: "index", light: "idle" }],
      control: {
        label: "The contract",
        options: [
          {
            label: "64-bit, ordered",
            metrics: { calls: 0, size: "64 bits" },
            events: [
              { type: "state", node: "app", detail: "on many machines" },
              { type: "packet", path: ["worker", "app"], label: "64-bit ID", kind: "response" },
              { type: "state", node: "worker", light: "work" },
              { type: "note", node: "worker", text: "needs worker IDs", with: true },
            ],
          },
          {
            label: "128 bits fit",
            metrics: { calls: 0, size: "128 bits" },
            events: [
              { type: "hide", nodes: ["worker"] },
              { type: "state", node: "app", detail: "needs 500 IDs/s", with: true },
              { type: "packet", path: ["app", "index"], label: "insert UUIDv7" },
              { type: "state", node: "index", light: "work" },
              { type: "note", node: "index", text: "UUIDv7: often easiest", tone: "work", with: true },
            ],
          },
          {
            label: "500/s, one DB",
            metrics: { calls: { n: 500, unit: "/s" }, size: "64 bits" },
            events: [
              { type: "hide", nodes: ["worker", "index"] },
              { type: "show", nodes: ["tickets"], with: true },
              { type: "state", node: "app", detail: "needs 500 IDs/s", with: true },
              { type: "state", node: "tickets", light: "work" },
              { type: "stream", every: 220, routes: [{ path: ["app", "tickets"] }, { path: ["tickets", "app"], kind: "response" }] },
              { type: "note", node: "tickets", text: "enough at 500 IDs/s", tone: "work", gap: 900 },
            ],
          },
        ],
      },
    },
  ],
};
