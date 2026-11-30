import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Treat presence as a hint": Ben's phone and laptop renew 75 s leases with a heartbeat every 30 s; a lost beat
// leaves 15 s to spare, and a dead phone counts as online for up to 75 s while the laptop's lease keeps Ben online; then
// 4.5 million devices make about 150,000 renewals a second (in memory), Ana gets Ben's status only while she views him,
// a 100,000-member channel fetches a snapshot, and a live dot against "active today".
export const chatPresenceStage: StageScene = {
  id: "chat-presence",
  intro: "Watch Ben’s phone and laptop keep short leases alive, then see who should hear when his status changes.",
  metrics: [
    { id: "status", label: "Ben shows" },
    { id: "leases", label: "Ben’s leases" },
    { id: "renewals", label: "All renewals" },
  ],
  // Tiers: Ben's devices, the Presence service, the leases, and whoever is looking (Ana, then the channel). Phone rows:
  // Ben's phone, Ben's laptop | Presence service | Laptop lease, Phone lease | Ana's phone or Channel members. Lanes ±1
  // (the plan's ±1.2 and a lease tier at 2.4 took a phone's tags to 9 px). On a wide screen a hop up the floor (to lane
  // −1 of the next tier) is short and ends beside the part's tag, so a message resting there under reduced motion covers
  // the tag; a hop down it is long. So each device's lease sits across from it: the phone's beats run down both hops, its
  // lost beat's × rests mid-cable and the next beat rests clear of the Phone lease. Step 1's beats are a slow stream
  // (dots, nothing to rest on a short hop). Ana and the channel sit at lane 0.6 and steps 5 and 6 focus the leases too
  // (Ben's status comes from them), so a phone keeps both leases in view, with reduced motion as well (at lane 1.2 a
  // phone's camera on Presence and Ana cut the Laptop lease at 390 px; a `frame` would also zoom the wide camera past
  // Ben's devices). They get only the reply: a request resting by the Presence service would sit on the Laptop lease's
  // tag on a wide screen, and the step text says who asked. The Presence service carries notes only, never a load pill:
  // the renewals chip carries 150,000/s, and the chips say whose number each is (Ben's two leases, all 4.5 million
  // devices' renewals). The leases show time left as a pill (`opts.level` moves the dial; no `meter`, so no second bar).
  // The last step drops the channel: its control is about Ben's devices. Heartbeats are requests, so they stay ink in
  // every step, the load streams too; the leases' and the service's lights show the renewal work.
  nodes: [
    { id: "benPhone", role: "phone", label: "Ben’s phone", detail: "beats every 30 s", at: [0, -1] },
    { id: "benLaptop", role: "client", label: "Ben’s laptop", detail: "beats every 30 s", at: [0, 1] },
    { id: "presence", role: "web", label: "Presence service", detail: "any lease = online", at: [1.1, 0] },
    { id: "phoneLease", role: "lease", label: "Phone lease", detail: "75 s, in memory", at: [2, 1], opts: { level: 0.6 } },
    { id: "laptopLease", role: "lease", label: "Laptop lease", detail: "75 s, in memory", at: [2, -1], opts: { level: 0.6 } },
    { id: "ana", role: "phone", label: "Ana’s phone", detail: "viewing Ben", at: [3.3, 0.6], appear: 4 },
    { id: "members", role: "crowd", label: "Channel members", detail: "100,000", at: [3.3, 0.6], appear: 5 },
  ],
  links: [
    { from: "benPhone", to: "presence" },
    { from: "benLaptop", to: "presence" },
    { from: "presence", to: "phoneLease" },
    { from: "presence", to: "laptopLease" },
    { from: "presence", to: "ana" },
    { from: "presence", to: "members" },
  ],
  steps: [
    {
      title: "Heartbeats keep each device’s lease alive",
      short: "Lease heartbeats",
      text: "Ben’s phone and laptop each send the Presence service a heartbeat, which renews that device’s lease for 75 s: a record that expires unless refreshed. Ben shows online while at least one of his leases is current.",
      metrics: { status: "online", leases: 2 },
      facts: [["Lease", "expires unless renewed"], ["Online if", "any lease is current"]],
      changes: ["+ Heartbeats from each device", "+ Both leases renewed", "~ Ben shows online"],
      events: [
        { type: "state", nodes: ["benPhone", "benLaptop"], light: "on" },
        {
          type: "stream",
          every: 600,
          routes: [{ path: ["benPhone", "presence", "phoneLease"] }, { path: ["benLaptop", "presence", "laptopLease"] }],
        },
        { type: "pause", ms: 700 },
        { type: "state", nodes: ["phoneLease", "laptopLease"], light: "work", readout: "75 s left", opts: { level: 1 } },
        { type: "state", node: "presence", light: "on", with: true },
        { type: "note", node: "presence", text: "Ben: online", tone: "work", with: true },
      ],
    },
    {
      title: "A missed beat doesn’t flip the dot",
      short: "Missed beat",
      text: "Beats go every 30 s and a lease lasts 75 s. A beat from Ben’s phone is lost with 45 s left on its lease; the next arrives with 15 s to spare and renews it to 75 s, so Ben’s dot never flickers.",
      focus: ["benPhone", "presence", "phoneLease"],
      facts: [["Heartbeat", "every 30 s"], ["Lease", "75 s"]],
      changes: ["+ One beat lost", "~ Renewed with 15 s left", "~ No flicker"],
      events: [
        { type: "state", node: "phoneLease", readout: "45 s left", opts: { level: 0.6 } },
        { type: "packet", path: ["benPhone", "presence"], label: "heartbeat", lost: true },
        { type: "state", node: "phoneLease", readout: "15 s left", opts: { level: 0.2 }, gap: 500 },
        { type: "packet", path: ["benPhone", "presence", "phoneLease"], label: "heartbeat" },
        { type: "state", node: "phoneLease", readout: "75 s left", opts: { level: 1 } },
        { type: "note", node: "presence", text: "no flicker", tone: "work", with: true },
      ],
    },
    {
      title: "A dead phone shows online for up to 75 s",
      short: "Power loss",
      text: "Ben’s phone loses power right after a beat. No logout clears its lease, so the phone counts as online until the lease expires, up to 75 s later. Ben still shows online: his laptop’s lease is current.",
      metrics: { leases: 1 },
      facts: [["Logout", "cleared at once"], ["Power loss", "online up to 75 s"]],
      changes: ["− Ben’s phone: power lost", "− Phone lease expired", "~ Online by the laptop"],
      events: [
        { type: "state", node: "benPhone", down: true, light: "hot" },
        { type: "note", node: "benPhone", text: "power lost", tone: "hot", with: true },
        { type: "pause", ms: 900 },
        { type: "state", node: "phoneLease", light: "idle", readout: "expired at 75 s", opts: { level: 0 } },
        { type: "note", node: "benLaptop", text: "still online", tone: "work", with: true },
      ],
    },
    {
      title: "Leases live in memory, not the message store",
      short: "Lease load",
      text: "With Ben’s phone back on, 4.5 million connected devices beating every 30 s make about 150,000 renewals a second. So leases usually live in an in-memory store such as Redis, not the message database. A restart costs little: the next beats rebuild them.",
      metrics: { leases: 2, renewals: { n: 150000, unit: "/s" } },
      facts: [["Connected", "4.5M devices"], ["Store", "in memory, e.g. Redis"]],
      changes: ["~ Ben’s phone back on", "+ 150,000 renewals/s", "~ Leases kept in memory"],
      events: [
        { type: "state", node: "benPhone", down: false, light: "on" },
        { type: "state", nodes: ["phoneLease", "laptopLease"], light: "work", readout: "", opts: { level: 1 }, with: true },
        { type: "state", node: "presence", light: "work", with: true },
        {
          type: "stream",
          every: 200,
          routes: [
            { path: ["benPhone", "presence", "phoneLease"] },
            { path: ["benLaptop", "presence", "laptopLease"] },
          ],
        },
        { type: "note", node: "phoneLease", text: "memory, like Redis", with: true },
        { type: "note", node: "laptopLease", text: "restart: rebuilt", with: true },
      ],
    },
    {
      title: "Tell only the people who are looking",
      short: "Viewers only",
      text: "Ana opens her chat with Ben. The Presence service answers with his status, then sends her meaningful changes only while the chat stays open. Small conversations and contact lists get presence this way.",
      focus: ["presence", "laptopLease", "phoneLease", "ana"],
      changes: ["+ Ana views Ben", "+ Subscribed while open"],
      events: [
        { type: "state", nodes: ["presence", "ana"], light: "on" },
        { type: "packet", path: ["presence", "ana"], label: "Ben: online", kind: "response" },
        { type: "state", node: "ana", light: "work", detail: "sees Ben online" },
        { type: "note", node: "ana", text: "subscribed while open", with: true },
      ],
    },
    {
      title: "Big groups fetch a snapshot on open",
      short: "Big groups",
      text: "Sending every status flip to all 100,000 members of a channel can cost more than its messages. Instead, a member who opens the list fetches a snapshot and subscribes only while looking. Past its large_threshold, Discord leaves offline members out of the first list.",
      focus: ["presence", "laptopLease", "phoneLease", "members"],
      facts: [["Channel", "100,000 members"], ["Discord", "offline left out"]],
      changes: ["− Ana", "+ 100,000-member channel", "+ Snapshot on open"],
      events: [
        { type: "hide", nodes: ["ana"] },
        { type: "show", nodes: ["members"], with: true },
        { type: "packet", path: ["presence", "members"], label: "snapshot", kind: "response" },
        { type: "state", node: "members", light: "work" },
        { type: "note", node: "members", text: "snapshot on open", tone: "work", with: true },
      ],
    },
    {
      title: "Treat the dot as a hint, and keep it cheap",
      short: "Just a hint",
      text: "Presence never decides whether a message is stored: Ben can vanish between a status check and a send, so persist first, try live, catch up from storage. If nobody acts on the dot, “active today” removes much of the live dot’s load: try both.",
      changes: ["− Channel members", "~ Presence: a hint, never a gate", "~ Live dot or active today"],
      events: [
        { type: "hide", nodes: ["members"] },
        { type: "note", node: "presence", text: "a hint, never a gate" },
      ],
      control: {
        label: "Status shown",
        options: [
          {
            label: "Live dot",
            metrics: { status: "online", renewals: { n: 150000, unit: "/s" } },
            events: [
              { type: "state", node: "presence", light: "work" },
              {
                type: "stream",
                every: 200,
                routes: [
                  { path: ["benPhone", "presence", "phoneLease"] },
                  { path: ["benLaptop", "presence", "laptopLease"] },
                ],
              },
            ],
          },
          {
            label: "Active today",
            metrics: { status: "active today", renewals: "much lower" },
            events: [
              { type: "state", node: "presence", light: "on" },
              { type: "state", nodes: ["phoneLease", "laptopLease"], detail: "coarse, daily", with: true },
              {
                type: "stream",
                every: 900,
                routes: [
                  { path: ["benPhone", "presence", "phoneLease"], kind: "quiet" },
                  { path: ["benLaptop", "presence", "laptopLease"], kind: "quiet" },
                ],
              },
            ],
          },
        ],
      },
    },
  ],
};
