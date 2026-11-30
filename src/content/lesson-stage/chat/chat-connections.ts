import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Place and recover connections": Placement puts Ben's phone on Gateway 1 and his laptop on Gateway 2, the
// Route directory keeps a route per device, Gateway 1 fails, and the phone reconnects to Gateway 2 and catches up
// 42 and 43 after cursor 41; then 100,000 clients retrying at once against jitter over 60 s (about 1,700 auths/s) and
// a planned drain, and a plain load balancer for a few thousand users.
export const chatConnectionsStage: StageScene = {
  id: "chat-connections",
  intro: "Watch Ben’s phone and laptop land on different gateways, then see a crashed gateway’s clients reconnect and catch up.",
  metrics: [
    { id: "routes", label: "Live routes" },
    { id: "cursor", label: "Phone cursor" },
    { id: "auths", label: "Auths" },
  ],
  // Wide: Placement on the left (at tier −0.2, so its note keeps off the phone), Ben's devices, the two gateways, then
  // the Route directory and Message history (at tier 3.4, so a phone's cable from Gateway 2 to the directory runs as one
  // diagonal), each pair on lanes ±1 (±0.7 put a phone row's tags edge to edge). Phone rows: Placement | Ben's phone,
  // Ben's laptop | Gateway 1, Gateway 2 | Route directory, Message history. Placement stands before the devices rather
  // than between the gateways (the plan's [1, 0]): there, the phone's cable to Gateway 2 had to cross the laptop's
  // cable to Placement, and a phone row held three parts. The plan's step 4 (fail, then reconnect: five hops, about
  // 7 s) is split into "Gateway fails" and "Reconnect". In the last step the users take Placement's place and the Load
  // balancer stands where the devices stood. The phone rows span 3.6 tiers (whole tiers bent the phone's cables), so
  // a step that frames all four carries no note (a note adds room under every row): steps 3 and 5 put the route in the
  // directory's detail, which a wide tag shows, and step 4's phone camera leaves Placement's row out.
  nodes: [
    { id: "placement", role: "web", label: "Placement", detail: "picks a gateway", at: [-0.2, 0] },
    { id: "benPhone", role: "phone", label: "Ben’s phone", detail: "cursor 41", at: [1, -1] },
    { id: "benLaptop", role: "client", label: "Ben’s laptop", detail: "second device", at: [1, 1], appear: 2 },
    { id: "gw1", role: "socket", label: "Gateway 1", detail: "holds sockets", at: [2, -1], opts: { items: 0 } },
    { id: "gw2", role: "socket", label: "Gateway 2", detail: "holds sockets", at: [2, 1], opts: { items: 0 } },
    { id: "routes", role: "cache", label: "Route directory", detail: "device → gateway", at: [3.4, -1] },
    { id: "history", role: "database", label: "Message history", detail: "durable, by position", at: [3.4, 1], appear: 3 },
    { id: "lb", role: "balancer", label: "Load balancer", detail: "small scale", at: [1, 0], appear: 7 },
  ],
  links: [
    { from: "benPhone", to: "placement" },
    { from: "benLaptop", to: "placement" },
    { from: "benPhone", to: "gw1", unless: "lb" },
    { from: "benPhone", to: "gw2", unless: "lb" },
    { from: "benLaptop", to: "gw2" },
    { from: "gw1", to: "routes" },
    { from: "gw2", to: "routes" },
    { from: "gw2", to: "history" },
    { from: "benPhone", to: "lb" },
    { from: "lb", to: "gw1" },
    { from: "lb", to: "gw2" },
  ],
  steps: [
    {
      title: "Placement picks a healthy gateway",
      short: "Pick a gateway",
      text: "Ben’s phone signs in and asks where to connect. Placement picks a gateway that is healthy, near the device and under its limits for sockets, memory and outbound queues, and answers: use Gateway 1.",
      focus: ["placement", "benPhone", "gw1"],
      metrics: { routes: 0, cursor: 41, auths: 1 },
      facts: [["Picks", "healthy, has room, near"], ["Limits", "sockets, memory, queues"]],
      changes: ["+ Ben’s phone signs in", "+ Placement picks Gateway 1"],
      events: [
        { type: "state", node: "benPhone", light: "on" },
        { type: "packet", path: ["benPhone", "placement"], label: "auth: Ben, phone" },
        { type: "state", node: "placement", light: "on" },
        { type: "note", node: "placement", text: "healthy, has room, near", with: true },
        { type: "packet", path: ["placement", "benPhone"], label: "use Gateway 1", kind: "response", gap: 200 },
        { type: "note", node: "gw1", text: "picked for the phone", tone: "work" },
      ],
    },
    {
      title: "Gateway 1 owns the socket, records the route",
      short: "Register route",
      text: "Ben’s phone connects to Gateway 1 and registers its user and device. Gateway 1 owns the socket while it stays open, and records phone → Gateway 1 in the Route directory, an in-memory store such as Redis.",
      // Gateway 2 stays in focus, idle, so a phone's camera doesn't cut it at the edge (a frame would move a wide one)
      focus: ["benPhone", "gw1", "gw2", "routes"],
      metrics: { routes: 1 },
      facts: [["Registers", "user + device"], ["Route store", "in memory, e.g. Redis"]],
      changes: ["+ Socket on Gateway 1", "+ Route: phone → Gateway 1"],
      events: [
        { type: "packet", path: ["benPhone", "gw1"], label: "connect + register" },
        { type: "state", node: "gw1", light: "on", opts: { items: 1 } },
        { type: "packet", path: ["gw1", "routes"], label: "phone → Gateway 1", gap: 200 },
        // the route itself goes in the directory's detail (a wide tag shows it), so the note, unlike the message, adds
        // where it lives
        { type: "state", node: "routes", light: "on", detail: "phone → Gateway 1" },
        { type: "note", node: "routes", text: "in memory, like Redis", with: true },
      ],
    },
    {
      title: "One account can have two destinations",
      short: "Two devices",
      text: "Ben’s laptop signs in too, and Placement sends it to Gateway 2. One account now has two live destinations, phone → Gateway 1 and laptop → Gateway 2, so the Route directory keeps a route per device, not one per user.",
      focus: ["placement", "benPhone", "benLaptop", "gw1", "gw2", "routes"],
      // one part per phone row in the frame (it still spans both lanes and every row): framing both parts of a row
      // spreads a phone's lanes so wide that Gateway 2's cable to the Route directory can't run as one diagonal
      frame: ["placement", "benLaptop", "gw2", "routes"],
      metrics: { routes: 2, auths: 2 },
      facts: [["Phone", "Gateway 1"], ["Laptop", "Gateway 2"]],
      changes: ["+ Ben’s laptop", "+ Socket on Gateway 2", "+ Route: laptop → Gateway 2"],
      events: [
        { type: "state", node: "benLaptop", light: "on" },
        { type: "packet", path: ["benLaptop", "placement"], label: "auth: Ben, laptop" },
        { type: "packet", path: ["placement", "benLaptop"], label: "use Gateway 2", kind: "response", gap: 160 },
        { type: "packet", path: ["benLaptop", "gw2"], label: "connect + register", gap: 160 },
        { type: "state", node: "gw2", light: "on", opts: { items: 1 } },
        { type: "packet", path: ["gw2", "routes"], label: "laptop → Gateway 2", gap: 160 },
        // a detail rather than a note: this step frames all four phone rows, and a note anywhere adds room under every
        // row, which took a 375×667 phone's tags down to 7 px; the Live routes chip says 2 there
        { type: "state", node: "routes", detail: "a route per device" },
      ],
    },
    {
      title: "A failed gateway takes its sockets with it",
      short: "Gateway fails",
      text: "Gateway 1 fails, and every socket it held vanishes with it, the phone’s included. Messages 42 and 43 still land in Message history, but the phone can’t see them: its cursor stays at 41, the newest message it has safely applied.",
      // No frame, so a wide stage still shows every part and a phone's camera frames the focus: three rows, without
      // Placement's (framing it too took a 375×667 phone's tags to 7 px). The Route directory, still holding the stale
      // phone → Gateway 1, is in focus so a phone's lanes leave room between its tag and Message history's, and its
      // wide tag keeps the phone's note inside the stage.
      focus: ["benPhone", "gw1", "routes", "history"],
      metrics: { routes: 1 },
      facts: [["Lost", "Gateway 1’s sockets"], ["Kept", "messages 42, 43"]],
      changes: ["− Gateway 1 and its sockets", "+ 42, 43 stored", "~ Phone offline at cursor 41"],
      events: [
        { type: "state", node: "gw1", down: true, light: "hot", tone: "hot", opts: { items: 0 } },
        { type: "note", node: "gw1", text: "sockets gone", tone: "hot", with: true },
        { type: "state", node: "benPhone", light: "idle", with: true },
        { type: "pause", ms: 600 },
        { type: "note", node: "benPhone", text: "offline at cursor 41" },
        { type: "state", node: "history", light: "work" },
        { type: "note", node: "history", text: "42, 43 stored", tone: "work", with: true },
      ],
    },
    {
      title: "The phone reconnects to a healthy gateway",
      short: "Move to Gateway 2",
      text: "Ben’s phone reconnects: it authenticates again, Placement gives it a new gateway, Gateway 2, and the phone registers there. The Route directory now says phone → Gateway 2. The phone’s cursor is still 41.",
      focus: ["placement", "benPhone", "gw2", "routes"],
      metrics: { routes: 2, auths: 3 },
      facts: [["New gateway", "Gateway 2"], ["Cursor", "still 41"]],
      changes: ["+ Auth again", "+ Phone socket on Gateway 2", "~ Route: phone → Gateway 2"],
      events: [
        { type: "packet", path: ["benPhone", "placement"], label: "auth again" },
        { type: "packet", path: ["placement", "benPhone"], label: "use Gateway 2", kind: "response", gap: 160 },
        { type: "packet", path: ["benPhone", "gw2"], label: "connect + register", gap: 160 },
        { type: "state", node: "gw2", opts: { items: 2 } },
        { type: "state", node: "benPhone", light: "on", with: true },
        { type: "packet", path: ["gw2", "routes"], label: "phone → Gateway 2", gap: 160 },
        // the new route goes in the directory's detail, not a note: this step frames all four phone rows (see step 3)
        { type: "state", node: "routes", detail: "phone → Gateway 2" },
      ],
    },
    {
      title: "Catch up from the last acknowledged cursor",
      short: "Catch up",
      text: "Ben’s phone asks for everything after cursor 41, and Message history returns 42 and 43, so the cursor moves to 43. Stored history is the recovery source; the Route directory is only a hint for live delivery.",
      // no frame: with four rows and four notes a 375×667 phone's tags would drop under 8 px; Placement's dimmed tag
      // sits mostly behind the metric chips instead
      focus: ["benPhone", "gw2", "routes", "history"],
      metrics: { cursor: 43 },
      facts: [["Cursor", "41 → 43"], ["Discord", "resumes from last sequence"]],
      changes: ["+ Fetch after 41", "+ 42, 43 caught up", "~ Cursor 43"],
      events: [
        { type: "packet", path: ["benPhone", "gw2", "history"], label: "after 41" },
        { type: "packet", path: ["history", "gw2", "benPhone"], label: "42, 43", kind: "response", gap: 160 },
        { type: "state", node: "benPhone", light: "work", detail: "cursor 43" },
        { type: "note", node: "history", text: "recovery source", tone: "work", with: true },
        { type: "note", node: "routes", text: "only a hint", with: true },
      ],
    },
    {
      title: "Spread reconnects out to avoid a storm",
      short: "Reconnect storm",
      text: "Gateway 1 holds 100,000 sockets. Try each: if it dies and all retry at once, Gateway 2 faces 100,000 authentications; jitter, a random delay over 60 s, cuts that to about 1,700 a second; a planned drain stops new placements and moves clients in stages.",
      focus: ["benPhone", "gw1", "gw2"],
      // Ben's routes and cursor don't belong to the 100,000 clients or the few thousand users
      metrics: { routes: "—", cursor: "—" },
      facts: [["At once", "100,000 auths"], ["Jitter", "over 60 s"]],
      changes: ["− Ben’s laptop, Message history", "~ 100,000 clients on Gateway 1", "+ Retry at once, jittered or drained"],
      events: [
        // the crowd takes the middle lane, so its cables to both gateways run as plain diagonals on a phone; the
        // gateways close in a little, so the load pill over Gateway 2 keeps clear of a phone's right edge; and
        // Placement, out of focus, steps back, so a phone's camera doesn't cut its tag at the stage's top edge
        { type: "hide", nodes: ["benLaptop", "history"] },
        { type: "move", at: { placement: [-0.6, 0], benPhone: [1, 0], gw1: [2, -0.8], gw2: [2, 0.8] } },
        { type: "state", node: "benPhone", label: "100,000 clients", detail: "on Gateway 1", light: "on", opts: { many: true }, with: true },
        // a down part shows no load pill, so Gateway 1's count goes in its detail
        { type: "state", node: "gw1", detail: "100,000 sockets", with: true },
        // and the directory's detail goes back to its job, as Ben's route doesn't belong to this picture either
        { type: "state", node: "routes", detail: "device → gateway", with: true },
      ],
      control: {
        label: "Retries",
        options: [
          {
            label: "All at once",
            // a bare number: with " at once" the third chip runs past a 390 phone's edge ("100,000 at on"); Gateway
            // 2's pill and the hot tone say "at once"
            metrics: { auths: { n: 100000, tone: "hot" } },
            events: [
              { type: "state", node: "gw2", light: "hot", tone: "hot", readout: "100,000 at once", opts: { items: 8 } },
              { type: "stream", every: 120, routes: [{ path: ["benPhone", "gw2"], kind: "hot" }] },
            ],
          },
          {
            label: "Jitter over 60 s",
            metrics: { auths: { n: 1700, unit: "/s" } },
            events: [
              { type: "state", node: "gw2", light: "on", tone: "", readout: "about 1,700/s", opts: { items: 4 } },
              { type: "stream", every: 260, routes: [{ path: ["benPhone", "gw2"] }] },
            ],
          },
          {
            label: "Planned drain",
            metrics: { auths: "in stages" },
            events: [
              { type: "state", node: "gw1", down: false, light: "on", tone: "", readout: "draining", opts: { items: 4 } },
              { type: "state", node: "gw2", light: "on", tone: "", readout: "", opts: { items: 4 }, with: true },
              { type: "note", node: "gw1", text: "no new placements", with: true },
              { type: "stream", every: 700, routes: [{ path: ["benPhone", "gw2"] }] },
            ],
          },
        ],
      },
    },
    {
      title: "A small fleet needs only a load balancer",
      short: "Small scale",
      text: "This machinery earns its cost only at scale. A few thousand users can connect through a plain Load balancer that spreads their sockets over Gateway 1 and Gateway 2, with no Placement service picking each gateway.",
      focus: ["benPhone", "lb", "gw1", "gw2"],
      metrics: { auths: "small" },
      facts: [["Users", "a few thousand"], ["Instead of", "Placement"]],
      changes: ["− Placement", "+ Load balancer", "~ A few thousand users"],
      events: [
        { type: "hide", nodes: ["placement"] },
        { type: "state", node: "gw1", down: false, light: "on", tone: "", readout: "", detail: "holds sockets", opts: { items: 3 }, with: true },
        { type: "state", node: "gw2", light: "on", tone: "", readout: "", opts: { items: 3 }, with: true },
        { type: "state", node: "benPhone", label: "Users", detail: "a few thousand", light: "on", with: true },
        { type: "show", nodes: ["lb"], at: { benPhone: [0, 0] } },
        { type: "state", node: "lb", light: "on" },
        { type: "stream", every: 300, routes: [{ path: ["benPhone", "lb", "gw1"] }, { path: ["benPhone", "lb", "gw2"] }] },
      ],
    },
  ],
};
