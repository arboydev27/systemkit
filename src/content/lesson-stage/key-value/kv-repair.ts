import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Repair replica drift": Replicas A and B hold the same range of 1 million keys. B missed v2 of order:42 when
// its hint expired, and the key is rarely read, so nothing fixes it. For anti-entropy, a background process, each
// replica hashes its range into a Merkle tree of 1,024 leaves, about 1,000 keys a leaf. The roots differ; of the two
// children the left matches, which skips half the range (500,000 keys) after 3 comparisons; following the right branch
// down 10 levels takes about 20 comparisons and ends at one leaf, so about 1,000 keys are examined instead of 1
// million. Inside that leaf versions decide: v2 beats v1, and A copies order:42 v2 to B. Then deletes: order:17 was
// deleted on A while B was away, so A keeps a tombstone (version v2) and repair sends it, and B drops its v1. Replayed
// with B down 14 days (the lesson's question) against Cassandra's default ten-day retention, A has purged the
// tombstone, B's v1 looks like data A lacks, and repair copies it back: such a node should be rebuilt, not rejoin.
// Last, the price: longer retention costs disk and slows reads (B's tank rises), and repair runs rate-limited.
// Pills carry what each replica holds of the key in play. Placement: the replicas stand in front, A in tier 0 and B in
// tier 1.1, each with its Merkle tree behind it in lane 1.8, so the data link (A–B) and the hash link (tree A–tree B)
// run side by side without crossing. A phone shows A's pair over B's pair, replicas in the left column, which leaves
// a replica's notes and pills about 12 characters, and the A–B messages about 10, before they come within 8 px of the
// stage's edge (the 11-character version messages of steps 5 and 7 keep about 6 px).
export const kvRepairStage: StageScene = {
  id: "kv-repair",
  intro: "Watch two replicas find the one range that differs out of a million keys, then repair it safely.",
  metrics: [{ id: "cmp", label: "Hash comparisons" }, { id: "keys", label: "Keys to examine" }],
  nodes: [
    { id: "a", role: "database", label: "Replica A", detail: "1 million keys", at: [0, 0] },
    { id: "b", role: "database", label: "Replica B", detail: "same 1 million keys", at: [1.1, 0] },
    { id: "treeA", role: "tree", label: "Merkle tree A", detail: "1,024 leaves", at: [0, 1.8], appear: 1, opts: { count: 2 } },
    { id: "treeB", role: "tree", label: "Merkle tree B", detail: "1,024 leaves", at: [1.1, 1.8], appear: 1, opts: { count: 2 } },
  ],
  links: [
    { from: "a", to: "b" },
    { from: "a", to: "treeA" },
    { from: "b", to: "treeB" },
    { from: "treeA", to: "treeB" },
  ],
  steps: [
    {
      title: "Replicas drift where nothing looks",
      short: "Drift",
      text: "Replica A holds order:42 at v2, but Replica B still has v1: the hint meant for B expired. The key is rarely read, so no read-time fix reaches it either. Comparing the two replicas key by key would mean sending all 1 million keys.",
      frame: ["a", "b"],
      metrics: { cmp: 0, keys: 1000000 },
      facts: [["Each replica", "1 million keys"], ["Key by key", "send all 1 million"]],
      changes: ["~ B missed v2: hint expired", "~ No read touches order:42"],
      events: [
        { type: "state", node: "a", light: "work", readout: "order:42 v2" },
        { type: "state", node: "b", readout: "order:42 v1", with: true },
        { type: "note", node: "b", text: "hint expired" },
      ],
    },
    {
      title: "A Merkle tree summarizes the range",
      short: "Merkle trees",
      text: "Anti-entropy, a background process, has each replica hash its range into a Merkle tree of 1,024 leaves. A leaf hashes about 1,000 keys and their values, each parent hashes its two children, and the root summarizes all 1 million keys in one hash.",
      frame: ["a", "b", "treeA", "treeB"],
      facts: [["Leaves", "1,024"], ["Keys a leaf", "about 1,000"], ["Root", "all 1 million keys"]],
      changes: ["+ Merkle tree A", "+ Merkle tree B"],
      events: [
        { type: "packet", path: ["a", "treeA"], label: "hash range", kind: "work" },
        { type: "packet", path: ["b", "treeB"], label: "hash range", kind: "work", with: true },
        { type: "state", nodes: ["treeA", "treeB"], light: "on" },
        { type: "note", node: "treeA", text: "root: whole range", with: true },
      ],
    },
    {
      title: "Roots differ; the left halves match",
      short: "Compare roots",
      text: "Merkle tree A sends its root hash to Merkle tree B. The roots differ, so the replicas disagree somewhere. They compare the two children next: the left hashes match, which skips half the range, 500,000 keys, in one step.",
      focus: ["treeA", "treeB"],
      frame: ["a", "b", "treeA", "treeB"],
      metrics: { cmp: 3, keys: 500000 },
      facts: [["Compared", "root, then 2 children"], ["Skipped", "left half: 500,000 keys"]],
      changes: ["~ Roots differ", "~ Left half skipped"],
      events: [
        { type: "packet", path: ["treeA", "treeB"], label: "root hash" },
        { type: "state", nodes: ["treeA", "treeB"], light: "hot" },
        { type: "note", node: "treeB", text: "roots differ", tone: "hot", with: true },
        { type: "note", node: "treeA", text: "left half matches" },
      ],
    },
    {
      title: "Ten levels down, one leaf differs",
      short: "Narrow down",
      text: "They follow only the differing right branch, comparing two child hashes at each of 10 levels: about 20 comparisons. The walk ends at one leaf, so about 1,000 keys are examined instead of 1 million. Were differences scattered across most leaves, the narrowing would fade.",
      focus: ["treeA", "treeB"],
      frame: ["a", "b", "treeA", "treeB"],
      metrics: { cmp: "≈ 20", keys: "≈ 1,000" },
      facts: [["Levels", "10, two hashes each"], ["Examined", "about 1,000 keys"]],
      changes: ["~ One leaf of 1,024 differs", "~ About 1,000 keys to examine"],
      events: [
        { type: "packet", path: ["treeA", "treeB"], label: "hashes, 10 levels" },
        { type: "state", nodes: ["treeA", "treeB"], opts: { count: 2, mark: 1 } },
        { type: "note", node: "treeB", text: "1 leaf differs", tone: "hot", with: true },
      ],
    },
    {
      title: "Versions decide what to copy",
      short: "Versions win",
      text: "Inside that leaf the replicas compare the keys’ versions and find order:42: Replica A holds v2, Replica B v1. The tree only found the difference; versions decide which value wins. Version v2 is newer, so A copies it to B, and the trees match again.",
      focus: ["a", "b"],
      frame: ["a", "b", "treeA", "treeB"],
      facts: [["Found by", "the Merkle trees"], ["Decided by", "versions: v2 is newer"]],
      changes: ["~ B holds order:42 v2", "~ Trees match again"],
      events: [
        { type: "note", node: "a", text: "v2 beats v1", tone: "work" },
        { type: "packet", path: ["a", "b"], label: "order:42 v2", kind: "work" },
        { type: "state", node: "b", light: "work", readout: "order:42 v2" },
        { type: "state", nodes: ["treeA", "treeB"], light: "on", opts: { count: 2 }, with: true },
      ],
    },
    {
      title: "A delete leaves a tombstone",
      short: "Tombstone",
      text: "While B was away, order:17 was deleted on A. Had A simply removed it, B’s v1 would look like new data, and repair would copy it back. So the delete writes a tombstone recording it and its version, v2. Repair sends it, and B drops v1.",
      focus: ["a", "b"],
      frame: ["a", "b", "treeA", "treeB"],
      facts: [["Tombstone", "order:17 deleted, v2"], ["Without one", "v1 is copied back"]],
      changes: ["+ Tombstone for order:17", "− order:17 v1 on B"],
      events: [
        { type: "state", node: "a", light: "work", readout: "tombstone v2" },
        { type: "state", node: "b", light: "idle", readout: "order:17 v1", with: true },
        { type: "note", node: "a", text: "key deleted", with: true },
        { type: "packet", path: ["a", "b"], label: "tombstone", kind: "work" },
        { type: "state", node: "b", light: "work", readout: "tombstone v2" },
        { type: "note", node: "b", text: "v1 dropped", tone: "work", with: true },
      ],
    },
    {
      title: "Down too long: rebuild, don’t rejoin",
      short: "Too long away",
      text: "Cassandra keeps tombstones ten days by default. This time B stays down 14 days: A purges the tombstone on day 10, so B’s returning v1 looks like data A lacks, and repair copies it back. A node down past retention should be rebuilt, not rejoin.",
      focus: ["a", "b"],
      frame: ["a", "b", "treeA", "treeB"],
      facts: [["Tombstones kept", "10 days (Cassandra)"], ["B was down", "14 days"], ["Instead", "rebuild B"]],
      changes: ["− Tombstone purged on day 10", "+ order:17 v1 back on A"],
      events: [
        { type: "state", node: "a", light: "work", readout: "tombstone v2" },
        { type: "state", node: "b", down: true, light: "hot", tone: "hot", readout: "order:17 v1", with: true },
        { type: "pause", ms: 500 },
        { type: "state", node: "a", light: "idle", readout: "purged day 10" },
        { type: "pause", ms: 300 },
        { type: "state", node: "b", down: false, light: "idle", tone: "" },
        { type: "note", node: "b", text: "away 14 days", with: true },
        { type: "packet", path: ["b", "a"], label: "order:17 v1", kind: "hot" },
        { type: "state", node: "a", light: "hot", tone: "hot", readout: "order:17 v1" },
        { type: "note", node: "a", text: "copied back", tone: "hot", with: true },
      ],
    },
    {
      title: "Retention and repair have a price",
      short: "The price",
      text: "Keeping tombstones longer covers longer outages, but costs disk and slows reads. Repair itself runs rate-limited, trickling along in the background, so foreground traffic stays healthy.",
      frame: ["a", "b", "treeA", "treeB"],
      facts: [["Longer retention", "more disk, slower reads"], ["Repair", "rate-limited"]],
      changes: ["~ Longer retention: more disk", "~ Repair rate-limited"],
      events: [
        { type: "state", node: "a", light: "work", tone: "", readout: "rate-limited" },
        { type: "state", node: "b", light: "work", readout: "kept longer", meter: 0.8, with: true },
        { type: "stream", every: 900, routes: [{ path: ["a", "b"], kind: "quiet" }, { path: ["treeA", "treeB"], kind: "quiet" }] },
      ],
    },
  ],
};
