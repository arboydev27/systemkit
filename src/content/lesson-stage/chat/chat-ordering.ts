import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Order and sync the history": Ben's laptop stamps "1pm?" 12:00:05 and Ana's phone, 3 s slow, stamps her
// "yes" 12:00:03 one second later, so a log sorted by client time puts the answer first. A Sequencer then gives the
// conversation positions 42 and 43 (after 40 "hi" and 41 "hey"; next 44). Ben's phone holds 40, 41 and 43, so its
// cursor is 41; it fetches after 41, gets 42 and 43, drops the repeat 43 and moves to 43. Last, the dense counter's
// cost on a hot chat, and Snowflake IDs, which drop the counter but leave gaps.
// Floor plan: the two senders in tier 0, the Sequencer in tier 1, Message history in tier 2 at lane 0.8 with its two
// strips lying below it, and Ben's phone up the diagonal from it at lane -0.8, clear of the strips. On a phone that is
// three rows (two, one, two parts) with both strips under the last. Records are the bare words and the strip names
// short, so a strip shows all four records on a wide screen and three (41 to 43, where the cursor is) on a phone.
// Nothing shows a load pill: on a wide screen Ben's phone's tag stands where the Sequencer's pill would go.
export const chatOrderingStage: StageScene = {
  id: "chat-ordering",
  intro: "Watch two clocks put an answer before its question, then let one position per conversation fix the order and set each device’s cursor.",
  metrics: [
    { id: "order", label: "Order by" },
    { id: "next", label: "Next position" },
    { id: "cursor", label: "Phone cursor" },
  ],
  nodes: [
    { id: "benLaptop", role: "client", label: "Ben’s laptop", detail: "clock correct", at: [0, -0.9] },
    { id: "ana", role: "phone", label: "Ana’s phone", detail: "clock 3 s slow", at: [0, 0.9] },
    { id: "seq", role: "idgen", label: "Sequencer", detail: "next position", at: [1, 0], appear: 1 },
    { id: "history", role: "database", label: "Message history", detail: "conversation + seq", at: [2, 0.8] },
    { id: "benPhone", role: "phone", label: "Ben’s phone", detail: "has 40, 41", at: [2, -0.8], appear: 2 },
  ],
  links: [
    { from: "benLaptop", to: "history", unless: "seq" },
    { from: "ana", to: "history", unless: "seq" },
    { from: "benLaptop", to: "seq" },
    { from: "ana", to: "seq" },
    { from: "seq", to: "history" },
    { from: "history", to: "benPhone" },
  ],
  logs: [
    {
      id: "byTime",
      node: "history",
      label: "By clock",
      sorted: true,
      side: "below",
      records: [{ text: "hi", key: "11:59:40" }, { text: "hey", key: "11:59:52" }],
    },
    { id: "byPos", node: "history", label: "By position", side: "below", start: 40, appear: 1, records: [{ text: "hi" }, { text: "hey" }] },
  ],
  steps: [
    {
      title: "Client clocks put the answer first",
      short: "Clock skew",
      text: "Ben’s laptop stamps “1pm?” 12:00:05. Ana answers one second later, but her phone’s clock runs 3 s slow, so her “yes” is stamped 12:00:03. Sorted by client time, Message history puts her answer before his question.",
      facts: [["Ana’s clock", "3 s slow"], ["Her answer", "1 s later"]],
      metrics: { order: "client clock" },
      changes: ["+ “Ben: 1pm?” stamped 12:00:05", "+ “Ana: yes” stamped 12:00:03", "~ Answer sorted before question"],
      events: [
        // plain messages, then the records: an append's carrier would rest on the cable in the step's still
        { type: "note", node: "benLaptop", text: "stamped 12:00:05" },
        { type: "packet", path: ["benLaptop", "history"], label: "1pm?", with: true },
        { type: "append", log: "byTime", records: [{ text: "1pm?", key: "12:00:05" }], gap: 0 },
        { type: "note", node: "ana", text: "stamped 12:00:03", with: true },
        { type: "packet", path: ["ana", "history"], label: "yes", with: true },
        { type: "append", log: "byTime", records: [{ text: "yes", key: "12:00:03" }], gap: 0 },
        // a sorted log numbers by arrival: "yes" arrived fourth, so it is offset 3
        { type: "record", log: "byTime", at: 3, tone: "hot" },
        { type: "note", node: "history", text: "answer before question", tone: "hot", with: true },
      ],
    },
    {
      title: "The server numbers each conversation",
      short: "Server positions",
      text: "Now both sends pass a Sequencer, which gives each the conversation’s next position in arrival order: 42 for Ben’s question, 43 for Ana’s answer. Positions only go up; a global message ID gives identity. Kafka likewise orders within a partition, not across a topic.",
      facts: [["Position", "per conversation"], ["Identity", "global message ID"]],
      metrics: { order: "position", next: 44 },
      changes: ["+ Sequencer", "+ 42: “Ben: 1pm?”", "+ 43: “Ana: yes”"],
      events: [
        // the sends go unlabelled: the records they become name them, and under reduced motion a resting "yes" would
        // meet the Sequencer's tag
        { type: "packet", path: ["benLaptop", "seq"], label: "" },
        { type: "append", log: "byPos", from: "seq", records: [{ text: "1pm?" }] },
        // Ana's answer reaches the Sequencer while Ben's question is being stored
        { type: "packet", path: ["ana", "seq"], label: "", with: true },
        { type: "append", log: "byPos", from: "seq", records: [{ text: "yes" }] },
        { type: "state", node: "seq", light: "work" },
        { type: "note", node: "seq", text: "42, then 43", tone: "work", with: true },
      ],
    },
    {
      title: "A cursor stops below the first gap",
      short: "Device cursor",
      text: "Messages are stored by conversation and position, and read in pages from a cursor. Ben’s phone holds 40 and 41, then gets 43 by live delivery, but 42 is missing. Its cursor, the highest position with no gap below, stays at 41.",
      focus: ["history", "benPhone"],
      facts: [["Phone holds", "40, 41, 43"], ["Cursor", "41"]],
      metrics: { cursor: 41 },
      changes: ["+ Ben’s phone", "+ 43 by live delivery", "~ Cursor 41: 42 missing"],
      events: [
        { type: "state", node: "seq", light: "idle" },
        { type: "record", log: "byTime", at: 3, tone: "" },
        { type: "read", log: "byPos", at: 43, to: "benPhone", label: "live: 43" },
        { type: "state", node: "benPhone", light: "on", detail: "has 40, 41, 43" },
        { type: "cursor", log: "byPos", id: "benPhone", at: 41, label: "Ben’s phone" },
        { type: "note", node: "benPhone", text: "42 missing", with: true },
      ],
    },
    {
      title: "Fetch after the cursor, drop the repeat",
      short: "Catch up",
      text: "On reconnect, Ben’s phone asks for positions after 41 and receives 42 and 43. It already has 43 from live delivery, so it matches the ID and drops the repeat. Its cursor moves to 43, with no gap below.",
      focus: ["history", "benPhone"],
      facts: [["Fetch", "after 41"], ["Receives", "42 and 43"]],
      metrics: { cursor: 43 },
      changes: ["+ 42 and 43 fetched", "~ Repeat of 43 dropped", "~ Cursor 41 → 43"],
      events: [
        // the request goes unlabelled (the fact names it): under reduced motion on a wide screen a resting "after 41"
        // meets "43 again" at the bend of this short cable
        { type: "packet", path: ["benPhone", "history"], label: "" },
        { type: "read", log: "byPos", at: 42, to: "benPhone", label: "42" },
        { type: "read", log: "byPos", at: 43, to: "benPhone", label: "43 again", gap: 120 },
        { type: "state", node: "benPhone", light: "work", detail: "has 40 to 43" },
        { type: "note", node: "benPhone", text: "repeat dropped", with: true },
        { type: "cursor", log: "byPos", id: "benPhone", at: 43 },
      ],
    },
    {
      title: "A dense counter can choke a hot chat",
      short: "Hot sequencer",
      text: "A dense counter needs an atomic increment for every message. When one conversation gets exceptionally hot, every send takes its turn at the Sequencer, which can become the bottleneck. Adding shards doesn’t give strict order for free.",
      focus: ["benLaptop", "ana", "seq"],
      facts: [["Each message", "atomic +1"], ["More shards", "order not free"]],
      changes: ["~ One conversation gets hot", "~ Sequencer is the bottleneck"],
      events: [
        { type: "state", node: "benPhone", light: "idle" },
        { type: "state", node: "seq", light: "hot", tone: "hot", with: true },
        { type: "stream", every: 180, routes: [{ path: ["benLaptop", "seq"] }, { path: ["ana", "seq"] }] },
        { type: "note", node: "seq", text: "bottleneck: +1 per send", tone: "hot", with: true },
      ],
    },
    {
      title: "Snowflake IDs drop the counter, add gaps",
      short: "Snowflake IDs",
      text: "Discord gives messages time-sortable Snowflake IDs, so no per-channel counter is needed. The price is gaps: Ben’s phone can’t tell a skipped number from a missing message, so it fetches by range. Try Per-chat counter, where a gap means missing.",
      focus: ["seq", "history", "benPhone"],
      // on a phone, all five in view: the dimmed senders sit clear of the metric chips and the stage's top edge
      frame: ["benLaptop", "ana", "seq", "history", "benPhone"],
      facts: [["Snowflake", "no counter, gaps"], ["Also define", "joins, leaves, deletes"]],
      changes: ["~ Snowflake IDs replace the counter", "~ Ben’s phone fetches by range", "~ Per-chat counter: a gap means missing"],
      events: [],
      control: {
        label: "IDs from",
        options: [
          {
            // no dense position, so no position cursor: the strip stays as the counter's earlier history ("Snowflake",
            // not "Snowflake ID", so the third chip fits on a phone)
            label: "Snowflake IDs",
            metrics: { order: "Snowflake", next: "time-based", cursor: "by range" },
            events: [
              { type: "state", node: "seq", label: "Snowflake IDs", detail: "time-sortable", light: "work", tone: "" },
              { type: "state", node: "benPhone", detail: "fetches by range", with: true },
              { type: "state", node: "history", detail: "conversation + ID", with: true },
              { type: "cursor", log: "byPos", id: "benPhone", at: null, with: true },
              { type: "packet", path: ["benPhone", "history"], label: "fetch by range" },
              { type: "note", node: "benPhone", text: "gap: skipped or lost?", with: true },
            ],
          },
          {
            label: "Per-chat counter",
            metrics: { order: "position", next: 44, cursor: 43 },
            events: [
              { type: "state", node: "seq", label: "Sequencer", detail: "next position", light: "on", tone: "" },
              { type: "state", node: "benPhone", detail: "has 40 to 43", with: true },
              { type: "state", node: "history", detail: "conversation + seq", with: true },
              { type: "cursor", log: "byPos", id: "benPhone", at: 43, label: "Ben’s phone", with: true },
              { type: "note", node: "benPhone", text: "gap means missing" },
            ],
          },
        ],
      },
    },
  ],
};
