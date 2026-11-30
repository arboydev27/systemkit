import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Replicate across failure domains": a ring of 100 where four machines hold two tokens each (A 63, 75 · B 88, 28
// · C 3, 38 · D 15, 48), with A and B in rack 1, C in rack 2 and D in rack 3. order:42 hashes to 58 and its owner is A1
// at 63; the next three tokens (A1, A2, B1) are only two machines; skipping repeats gives A, B and C, two of them in
// rack 1, so losing rack 1 leaves one copy and a put that needs two acks fails; skipping a used rack too gives A, C and
// D, so the same failure leaves two copies and the put succeeds; a quiet arc marks the skipped A2 and B1. Three copies
// turn 2 TB into 6 TB and each put into three writes. The Coordinator stands at the centre without links, as on every
// ring stage (a wire from the centre to Node D ran through the D1 flag): its readout and tally count the acks, and notes
// on the nodes show the acks and the writes. Node B stands at 85, a little off B1 at 88.
export const kvReplicationStage: StageScene = {
  id: "kv-replication",
  layout: "ring",
  intro: "Watch one key choose three copies by walking the ring, then lose a rack.",
  ring: {
    size: 100,
    marks: [0, 25, 50, 75],
    tokens: [
      { id: "A1", node: "a", at: 63, label: "A1" }, { id: "A2", node: "a", at: 75, label: "A2" },
      { id: "B1", node: "b", at: 88, label: "B1" }, { id: "B2", node: "b", at: 28, label: "B2" },
      { id: "C1", node: "c", at: 3, label: "C1" }, { id: "C2", node: "c", at: 38, label: "C2" },
      { id: "D1", node: "d", at: 15, label: "D1" }, { id: "D2", node: "d", at: 48, label: "D2" },
    ],
  },
  metrics: [{ id: "machines", label: "Machines" }, { id: "racks", label: "Racks" }, { id: "left", label: "Copies left" }],
  nodes: [
    { id: "coord", role: "coordinator", label: "Coordinator", at: [0, 0], opts: { count: 3 } },
    { id: "d", role: "database", label: "Node D · rack 3", detail: "tokens 15, 48", at: [15, 1] },
    { id: "c", role: "database", label: "Node C · rack 2", detail: "tokens 3, 38", at: [38, 1] },
    { id: "a", role: "database", label: "Node A · rack 1", detail: "tokens 63, 75", at: [63, 1] },
    { id: "b", role: "database", label: "Node B · rack 1", detail: "tokens 88, 28", at: [85, 1] },
  ],
  links: [],
  steps: [
    {
      title: "One owner is one point of failure",
      short: "One owner",
      text: "The Coordinator hashes order:42 to 58 and walks clockwise to A1 at 63, so Node A owns it. Partitioning gives the key one home and no spare: if Node A fails, order:42 is lost or unreachable.",
      focus: ["coord", "a"],
      metrics: { machines: 1, racks: 1 },
      facts: [["hash(order:42)", "58"], ["Owner", "A1 at 63 · Node A"]],
      changes: ["+ order:42 on Node A"],
      events: [
        { type: "key", id: "k42", at: 58, label: "58", from: "coord" },
        { type: "state", node: "a", light: "work" },
        { type: "note", node: "a", text: "only copy", with: true },
      ],
    },
    {
      title: "Next three tokens: only two machines",
      short: "Next three",
      text: "For three copies, take the next three tokens from 58: A1 at 63, A2 at 75 and B1 at 88. A1 and A2 are both Node A’s virtual nodes, so the three copies sit on two machines, and Node A failing takes two at once.",
      focus: ["coord", "a", "b"],
      metrics: { machines: { n: 2, unit: " of 3", tone: "hot" } },
      facts: [["Next 3 tokens", "A1, A2, B1"], ["Machines", "A, A, B"]],
      changes: ["+ Copies on A, A and B"],
      events: [
        { type: "state", node: "a", light: "idle" },
        { type: "walk", from: 58, count: 3 },
        { type: "state", node: "a", light: "hot", readout: "copies 1 and 2", tone: "hot" },
        { type: "state", node: "b", light: "work", readout: "copy 3", with: true },
      ],
    },
    {
      title: "Skip machines already chosen",
      short: "Skip repeats",
      text: "Skip any token whose machine already holds a copy: A1, skip A2, then B1 and C1 at 3. Nodes A, B and C are N = 3 distinct physical replicas; the Coordinator sends reads and writes to them. But A and B share rack 1.",
      focus: ["coord", "a", "b", "c"],
      metrics: { machines: { n: 3, unit: " of 3" }, racks: 2 },
      facts: [["Walk from 58", "A1, B1, C1 (skip A2)"], ["Racks", "1, 1 and 2"], ["When put() acks", "not set by placement"]],
      changes: ["~ Copies on A, B and C"],
      events: [
        { type: "state", nodes: ["a", "b"], light: "idle", readout: "", tone: "" },
        { type: "walk", from: 58, count: 3, distinct: true },
        { type: "state", node: "a", light: "work", readout: "copy 1" },
        { type: "state", node: "b", light: "work", readout: "copy 2", with: true },
        { type: "state", node: "c", light: "work", readout: "copy 3", with: true },
      ],
    },
    {
      title: "Rack 1 fails and takes two copies",
      short: "Rack 1 fails",
      text: "A failure domain is a set of machines that can fail together, such as a rack sharing a power feed and switch. Rack 1 fails, taking Nodes A and B. Only Node C’s copy remains, so a put needing two acknowledgments gets one and fails.",
      focus: ["coord", "a", "b", "c"],
      metrics: { left: { n: 1, unit: " of 3", tone: "hot" } },
      facts: [["Rack 1", "Node A and Node B"], ["Put needs", "2 acks · gets 1"]],
      changes: ["~ Rack 1 down: A and B", "− 2 of 3 copies"],
      events: [
        { type: "state", nodes: ["a", "b"], down: true },
        { type: "note", node: "c", text: "only copy left", tone: "hot" },
        { type: "state", node: "coord", light: "hot", readout: "1 ack", tone: "hot", opts: { count: 3, items: 1 } },
      ],
    },
    {
      title: "Spread the copies across racks",
      short: "Across racks",
      text: "Now the walk also skips a used rack: from 58 it takes A1 on rack 1, skips A2 and B1, then takes C1 on rack 2 and D1 on rack 3. Cassandra’s NetworkTopologyStrategy and Kafka’s rack-aware replica assignment exist to prevent copies sharing a rack.",
      metrics: { racks: 3, left: { n: 3, unit: " of 3" } },
      facts: [["Copies", "A1, C1, D1"], ["Racks", "1, 2 and 3"]],
      changes: ["~ Rack 1 back", "~ Copies on A, C and D"],
      events: [
        { type: "state", nodes: ["a", "b"], down: false, light: "idle", readout: "" },
        { type: "state", node: "c", light: "idle", readout: "", with: true },
        { type: "state", node: "coord", light: "idle", readout: "", tone: "", opts: { count: 3, items: 0 }, with: true },
        { type: "state", node: "a", light: "work", readout: "copy 1" },
        { type: "arc", id: "skip", from: 63, to: 88, label: "skip", tone: "quiet" },
        { type: "state", node: "c", light: "work", readout: "copy 2" },
        { type: "state", node: "d", light: "work", readout: "copy 3" },
      ],
    },
    {
      title: "Rack 1 fails again: two copies remain",
      short: "Fail again",
      text: "Rack 1 fails again and takes Node A with Node B. Node C on rack 2 and Node D on rack 3 still hold order:42, so two copies are left, and a put that needs two acknowledgments gets both and succeeds.",
      metrics: { left: { n: 2, unit: " of 3" } },
      facts: [["Rack 1", "Node A and Node B"], ["Put needs", "2 acks · gets 2"]],
      changes: ["~ Rack 1 down: A and B", "+ Put acked by C and D"],
      events: [
        { type: "state", nodes: ["a", "b"], down: true },
        { type: "note", node: "c", text: "ack", tone: "work" },
        { type: "note", node: "d", text: "ack", tone: "work", with: true },
        { type: "state", node: "coord", light: "work", readout: "2 acks", opts: { count: 3, items: 2 } },
      ],
    },
    {
      title: "Copies have a price",
      short: "The price",
      text: "Three copies triple the stored bytes: 2 TB of keys becomes 6 TB, and every put becomes three writes. A copy in another region adds bandwidth and, if the client waits, tens of milliseconds. For data you can regenerate, one copy may be right.",
      metrics: { left: { n: 3, unit: " of 3" } },
      facts: [["Stored", "2 TB × 3 = 6 TB"], ["Each put", "3 writes"], ["Another region", "+ tens of ms"]],
      changes: ["~ Rack 1 back", "+ 3 writes per put"],
      events: [
        { type: "state", nodes: ["a", "b"], down: false },
        { type: "state", node: "coord", light: "idle", readout: "", opts: { count: 3, items: 0 }, with: true },
        { type: "arc", id: "skip", remove: true, with: true },
        { type: "note", node: "a", text: "write" },
        { type: "note", node: "c", text: "write", with: true },
        { type: "note", node: "d", text: "write", with: true },
        { type: "state", node: "coord", readout: "2 → 6 TB" },
      ],
    },
  ],
};
