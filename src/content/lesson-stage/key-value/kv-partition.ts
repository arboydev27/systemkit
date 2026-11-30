import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Partition the key space": six nodes holding 6 TB share a ring of 100 with two tokens each (A 3, 78 · B 11, 86 ·
// C 20, 95 · D 28, 53 · E 36, 61 · F 45, 70), so each owns 16 to 18%; order:42 hashes to 58 and meets E2 at 61; Node G
// joins at 43 and 93 and takes only 37–43 from F and 87–93 from C, 14% of the ring (about one seventh, roughly 860 GB),
// copied at 100 MB/s in about 2.4 hours before its tokens go live; a key at 66 takes a third of all writes on Node F;
// order:41, 42 and 43 hash to 12, 58 and 80, three nodes apart. While G joins, the drums of F, C and G fill to their
// share of the ring (18% → 11% and 0 → 14%), so the pills show the shares the text gives. order:42 leaves the
// ring while the hot key holds it (on a phone its dimmed "58" read as "66 58") and returns with its neighbours.
// Places: A stands out at [3, 1.3], C at [17, 1.3], F at [70, 1.3], B at [81, 1.4] and G at [95, 1.5] so their tags,
// pills and notes clear the A1, D1, A2, C2 and F2 flags, the 0 and 25 marks and each other on a wide screen (B’s
// "order:43" note stays clear of G’s tag); the arcs are labelled by donor ("F → G"), since a wider range label sat on
// Node A’s base on a phone. In step 4 the arcs leave before G’s tokens go live, so the two ranges sweep to G on a
// clean rim.
export const kvPartitionStage: StageScene = {
  id: "kv-partition",
  layout: "ring",
  intro: "Watch keys find their node on a ring of six, then see how little moves when a seventh joins.",
  ring: {
    size: 100,
    marks: [0, 25, 50, 75],
    tokens: [
      { id: "A1", node: "a", at: 3, label: "A1" }, { id: "A2", node: "a", at: 78, label: "A2" },
      { id: "B1", node: "b", at: 11, label: "B1" }, { id: "B2", node: "b", at: 86, label: "B2" },
      { id: "C1", node: "c", at: 20, label: "C1" }, { id: "C2", node: "c", at: 95, label: "C2" },
      { id: "D1", node: "d", at: 28, label: "D1" }, { id: "D2", node: "d", at: 53, label: "D2" },
      { id: "E1", node: "e", at: 36, label: "E1" }, { id: "E2", node: "e", at: 61, label: "E2" },
      { id: "F1", node: "f", at: 45, label: "F1" }, { id: "F2", node: "f", at: 70, label: "F2" },
    ],
  },
  metrics: [{ id: "key", label: "Key" }, { id: "owner", label: "Owner" }, { id: "moved", label: "Moved", derive: { moved: true } }],
  nodes: [
    { id: "a", role: "database", label: "Node A", detail: "tokens 3, 78", at: [3, 1.3] },
    { id: "c", role: "database", label: "Node C", detail: "tokens 20, 95", at: [17, 1.3] },
    { id: "e", role: "database", label: "Node E", detail: "tokens 36, 61", at: [36, 1] },
    { id: "d", role: "database", label: "Node D", detail: "tokens 28, 53", at: [53, 1] },
    { id: "f", role: "database", label: "Node F", detail: "tokens 45, 70", at: [70, 1.3] },
    { id: "b", role: "database", label: "Node B", detail: "tokens 11, 86", at: [81, 1.4] },
    { id: "g", role: "database", label: "Node G", detail: "tokens 43, 93", at: [95, 1.5], appear: 2 },
  ],
  links: [],
  steps: [
    {
      title: "Six nodes share the ring, two tokens each",
      short: "Six nodes",
      text: "Partitioning splits the key space so each node stores only part of the data. Six nodes hold 6 TB with two tokens each, virtual nodes that even out the shares. The dots are keys; each node owns 16 to 18%, about 1 TB.",
      facts: [["Nodes", "6 · 2 tokens each"], ["Data", "6 TB, about 1 TB each"], ["Each owns", "16–18% of the ring"]],
      changes: ["+ 12 tokens on 6 nodes", "+ Keys spread by hash"],
      events: [{ type: "scatter", count: 40, seed: 7 }],
    },
    {
      title: "A key walks clockwise to its owner",
      short: "order:42’s owner",
      text: "order:42 hashes to 58. Walking clockwise, the first token it meets is E2 at 61, so Node E owns the key, and every request for order:42 is routed there.",
      focus: ["e"],
      metrics: { key: "order:42", owner: "Node E" },
      facts: [["hash(order:42)", "58"], ["Next token", "E2 at 61 · Node E"]],
      changes: ["+ order:42 on Node E"],
      events: [
        { type: "key", id: "k42", at: 58, label: "58" },
        { type: "state", node: "e", light: "on", readout: "order:42" },
      ],
    },
    {
      title: "G joins: only two small ranges will move",
      short: "G joins",
      text: "Node G joins with tokens 43 and 93. It will take only 37 to 43 from F and 87 to 93 from C: 14% of the ring, about one seventh of the 6 TB, roughly 860 GB. Plain hash(key) mod N would reassign most keys.",
      focus: ["g", "f", "c"],
      facts: [["G takes", "14%, about one seventh"], ["Data to move", "about 860 GB of 6 TB"], ["hash(key) mod N", "most keys move"]],
      changes: ["+ Node G, tokens 43 and 93", "+ 37–43 from F, 87–93 from C"],
      events: [
        { type: "state", node: "e", light: "idle", readout: "" },
        { type: "state", nodes: ["c", "f"], meter: 0.18, with: true },
        { type: "state", node: "g", meter: 0, with: true },
        { type: "show", nodes: ["g"], with: true },
        { type: "arc", id: "f2g", from: 36, to: 43, label: "F → G", tone: "work" },
        { type: "arc", id: "c2g", from: 86, to: 93, label: "C → G", tone: "work", gap: 120 },
      ],
    },
    {
      title: "Copy 860 GB, then switch owners",
      short: "Copy, then switch",
      text: "G copies the ranges, 860 GB, from F and C at 100 MB/s: about 2.4 hours of network and disk they also need. Then its tokens go live, 14% of the ring changes owner, and coordinators route by the new membership map.",
      focus: ["g", "f", "c"],
      facts: [["Copy", "860 GB at 100 MB/s"], ["Takes", "about 2.4 hours"], ["After", "C 11 · F 11 · G 14%"]],
      changes: ["+ G owns 37–43 and 87–93", "~ C and F 18% → 11%"],
      events: [
        { type: "state", nodes: ["f", "c", "g"], light: "work" },
        { type: "note", node: "g", text: "860 GB in about 2.4 h", tone: "work", with: true },
        { type: "pause", ms: 700 },
        { type: "arc", id: "f2g", remove: true },
        { type: "arc", id: "c2g", remove: true, with: true },
        { type: "token", add: [{ id: "G1", node: "g", at: 43, label: "G1" }, { id: "G2", node: "g", at: 93, label: "G2" }] },
        { type: "state", nodes: ["c", "f"], meter: 0.11 },
        { type: "state", node: "g", meter: 0.14, with: true },
      ],
    },
    {
      title: "A hot key stays on one node",
      short: "Hot key",
      text: "Keys are spread evenly, yet one key at 66, on Node F, takes a third of all writes. More virtual nodes would only move it whole: it has one logical home. Caching and replication help reads; a write-hot key may need a different data model.",
      focus: ["f"],
      metrics: { key: "hot key", owner: "Node F" },
      facts: [["Keys", "11–16% a node"], ["Writes", "⅓ to one key on F"], ["More tokens", "move it whole"]],
      changes: ["+ Hot key at 66", "~ Node F takes ⅓ of writes"],
      events: [
        { type: "state", nodes: ["f", "c", "g"], light: "idle", meter: null },
        { type: "key", id: "k42", at: null, with: true },
        { type: "key", id: "hot", at: 66, label: "66" },
        { type: "state", node: "f", light: "hot", readout: "⅓ of writes", tone: "hot" },
      ],
    },
    {
      title: "Neighboring keys land far apart",
      short: "Range scans",
      text: "order:41, 42 and 43 hash to 12, 58 and 80, on Nodes C, E and B, so one scan asks three nodes. Range partitioning, as in Bigtable and HBase, keeps keys sorted for cheap scans, but sequential keys, such as timestamps, pile onto one node.",
      focus: ["c", "e", "b"],
      metrics: { key: "order:41–43", owner: "C · E · B" },
      facts: [["order:41 · 42 · 43", "12 · 58 · 80"], ["Scan 41–43", "asks 3 nodes"], ["Range partitioning", "cheap scans, hot tail"]],
      changes: ["− Hot key", "+ order:41 on C, order:43 on B"],
      events: [
        { type: "state", node: "f", light: "idle", readout: "", tone: "" },
        { type: "key", id: "hot", at: null, with: true },
        { type: "key", id: "k42", at: 58, label: "58" },
        { type: "key", id: "k41", at: 12, label: "12" },
        { type: "key", id: "k43", at: 80, label: "80" },
        { type: "state", node: "c", light: "on", readout: "order:41" },
        { type: "state", node: "e", light: "on", readout: "order:42", with: true },
        { type: "state", node: "b", light: "on", with: true },
        { type: "note", node: "b", text: "order:43", with: true },
      ],
    },
  ],
};
