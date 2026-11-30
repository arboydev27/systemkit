import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Trace a local read and write": inside one replica of an LSM store. Its Commit log holds 17 = v1, 88 = v4 and
// 42 = v1 at offsets 1–3, fsynced. put(order:42, v2) is appended at offset 4, past the fsynced line (page cache only),
// and the Memtable takes it; the replica fsyncs, the line moves past 4, and only then acks, so the Coordinator counts a
// durable write toward W. put(order:17, v2) lands at offset 5 and is acked before any fsync: 2 acked, 1 durable. A
// power cut takes the unsynced tail, 17 = v2, though the Coordinator counted it (a process crash would have spared the
// page cache). The full Memtable flushes as file 10 of the Sorted files (9 before). A Bloom filter per file lets
// get(order:55), in no file, open none of the 10: about 0.1 files on average at 1% false positives, for about 10 bits
// a key, 1.25 GB a billion keys. Last, compaction merges files at a disk I/O cost; behind, reads touch more files.
// Placement: the Coordinator writes up the diagonal to the Commit log, whose strip lies to its right, and across to the
// Memtable. The log stands at lane −1.3 so a reply resting on the Coordinator–Memtable cable (reduced motion) clears
// its tag. The Sorted files arrive at [3, 1.5] in step 5 and the Bloom filters at [2, 1.5] in step 6, on the cable
// between them, so no part moves. Lane 1.5 puts that column past the Memtable's tag and the strip's end on a
// phone: the flush and the read leave the Memtable from behind and run down it, clear of the Commit log's records
// (at lane 1.3 the column sat under the Memtable's tag and the cable dropped through the strip; with the files on
// tier 2 in step 5, the filters joining them there widened the phone's columns while step 6 played and did the same;
// standing from the start at [3, 1.5], they fell off a wide screen's right edge in steps 1–4, trailing their cable).
// On a phone the Commit log and the Memtable share the row under the Coordinator, the strip beneath them. The last
// step has focus but no frame: a wide screen frames every part and a phone frames the files alone. Appends follow a
// plain packet rather than riding one (`from`), since a riding message rests on the short Coordinator–Commit log cable
// over the Coordinator's notes.
export const kvPathsStage: StageScene = {
  id: "kv-paths",
  intro: "Watch one write reach a replica’s log and memtable, see where it becomes durable, then follow a read.",
  metrics: [
    { id: "acked", label: "Acked writes" },
    { id: "durable", label: "Durable writes" },
    { id: "opened", label: "Files opened" },
  ],
  nodes: [
    { id: "coord", role: "coordinator", label: "Coordinator", detail: "counts acks", at: [0, 0], opts: { count: 3, items: 0 } },
    { id: "log", role: "disk", label: "Commit log", detail: "fsync = durable", at: [1, -1.3] },
    { id: "mem", role: "memtable", label: "Memtable", detail: "in memory, sorted", at: [1, 1], opts: { level: 0.5 } },
    { id: "bloom", role: "bloom", label: "Bloom filters", detail: "1% false positives", at: [2, 1.5], appear: 5 },
    { id: "files", role: "sstable", label: "Sorted files", detail: "SSTables · 9 files", at: [3, 1.5], appear: 4, opts: { count: 4 } },
  ],
  links: [
    { from: "coord", to: "log" },
    { from: "coord", to: "mem" },
    { from: "mem", to: "files", unless: "bloom" },
    { from: "mem", to: "bloom" },
    { from: "bloom", to: "files" },
  ],
  logs: [
    {
      id: "wal",
      node: "log",
      start: 1,
      records: [{ text: "17 = v1", key: "17" }, { text: "88 = v4", key: "88" }, { text: "42 = v1", key: "42" }],
    },
  ],
  steps: [
    {
      title: "Log first, then the memtable",
      short: "Log, then memory",
      text: "The Coordinator sends put(order:42, v2) to this replica. It appends 42 = v2 to the Commit log at offset 4, past the fsynced line, so it sits only in the page cache. The Memtable, sorted in memory, takes it too.",
      focus: ["coord", "log", "mem"],
      frame: ["coord", "log", "mem"],
      metrics: { acked: 0, durable: 0 },
      facts: [["Offset", "4"], ["fsynced", "offsets 1–3"]],
      changes: ["+ 42 = v2 at offset 4", "+ 42 = v2 in the Memtable", "~ Past the fsynced line"],
      events: [
        { type: "cursor", log: "wal", id: "fsync", at: "end", label: "fsynced", line: true },
        { type: "packet", path: ["coord", "log"], label: "put(order:42, v2)" },
        { type: "append", log: "wal", records: [{ text: "42 = v2", key: "42" }], gap: 0 },
        { type: "note", node: "log", text: "page cache only" },
        { type: "packet", path: ["coord", "mem"], label: "42 = v2" },
        { type: "state", node: "mem", light: "on", opts: { level: 0.6 } },
      ],
    },
    {
      title: "Ack only past the fsync line",
      short: "Fsync, then ack",
      text: "The replica calls fsync: the fsynced line moves past offset 4, and 42 = v2 is durable. Only then does it ack, and the Coordinator counts the ack toward W. A power cut can no longer lose this write.",
      focus: ["coord", "log"],
      frame: ["coord", "log", "mem"],
      metrics: { acked: 1, durable: 1 },
      facts: [["fsynced", "offsets 1–4"], ["Ack", "after fsync"]],
      changes: ["~ fsynced line past offset 4", "+ Ack counted toward W"],
      events: [
        { type: "cursor", log: "wal", id: "fsync", at: "end" },
        { type: "state", node: "log", light: "work" },
        { type: "note", node: "log", text: "durable", tone: "work", with: true },
        { type: "packet", path: ["log", "coord"], label: "ack", kind: "response" },
        { type: "state", node: "coord", light: "work", opts: { count: 3, items: 1 } },
        { type: "note", node: "coord", text: "counts toward W", tone: "work", with: true },
      ],
    },
    {
      title: "An early ack outruns the fsync",
      short: "Early ack",
      text: "Next, put(order:17, v2) lands at offset 5 and in the Memtable, but this replica acks before any fsync. Engines often fsync in batches to save time, so the boundary is a setting to check. The Coordinator counts the ack anyway: 2 writes acked, 1 durable.",
      focus: ["coord", "log", "mem"],
      frame: ["coord", "log", "mem"],
      metrics: { acked: 2, durable: { n: 1, unit: " of 2" } },
      facts: [["Offset", "5, past the line"], ["Acked", "before fsync"]],
      changes: ["+ 17 = v2 at offset 5", "+ 17 = v2 in the Memtable", "~ Acked before fsync"],
      events: [
        { type: "state", node: "log", light: "idle" },
        { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 }, with: true },
        { type: "packet", path: ["coord", "log"], label: "put(order:17, v2)" },
        { type: "append", log: "wal", records: [{ text: "17 = v2", key: "17" }], gap: 0 },
        { type: "packet", path: ["coord", "mem"], label: "17 = v2" },
        { type: "state", node: "mem", opts: { level: 0.7 } },
        { type: "note", node: "log", text: "not fsynced", with: true },
        { type: "packet", path: ["log", "coord"], label: "ack", kind: "response" },
        { type: "state", node: "coord", light: "work", opts: { count: 3, items: 1 } },
        { type: "note", node: "coord", text: "counted toward W", with: true },
      ],
    },
    {
      title: "A power cut takes the unsynced tail",
      short: "Power cut",
      text: "The power fails and takes the page cache: 17 = v2, past the fsynced line, is lost though the Coordinator counted its ack. On restart the Memtable is rebuilt from the log. A process crash spares the page cache; a power cut does not.",
      focus: ["coord", "log", "mem"],
      frame: ["coord", "log", "mem"],
      metrics: { durable: { n: 1, unit: " of 2", tone: "hot" } },
      facts: [["Survives", "offsets 1–4"], ["Lost", "17 = v2, acked"]],
      changes: ["− 17 = v2 at offset 5", "~ Memtable rebuilt from the log", "~ 1 acked write lost"],
      events: [
        { type: "state", node: "log", light: "hot", tone: "hot" },
        { type: "note", node: "log", text: "power cut", tone: "hot", with: true },
        { type: "state", node: "mem", light: "idle", opts: { level: 0 }, with: true },
        { type: "record", log: "wal", at: 5, tone: "hot" },
        { type: "truncate", log: "wal", after: 4 },
        { type: "state", node: "coord", light: "hot", tone: "hot" },
        { type: "note", node: "coord", text: "acked write lost", tone: "hot", with: true },
        { type: "state", node: "mem", light: "on", opts: { level: 0.6 } },
        { type: "note", node: "mem", text: "log replayed", with: true },
      ],
    },
    {
      title: "Flush to an immutable sorted file",
      short: "Flush file 10",
      text: "When the Memtable fills, the replica writes it out as file 10, an immutable sorted file called an SSTable, and starts an empty Memtable. Random writes become sequential ones: a log append, then one sorted file. Cassandra, RocksDB and HBase work this way.",
      focus: ["mem", "files"],
      frame: ["coord", "log", "mem", "files"],
      metrics: { durable: { n: 1, unit: " of 2" } },
      facts: [["Sorted files", "9 → 10"], ["Design", "LSM tree"]],
      changes: ["+ File 10, sorted and immutable", "~ Memtable empty"],
      events: [
        { type: "state", node: "log", light: "idle", tone: "" },
        { type: "state", node: "coord", light: "idle", tone: "", opts: { count: 3, items: 0 }, with: true },
        { type: "state", node: "mem", light: "on", opts: { level: 1 }, with: true },
        { type: "packet", path: ["mem", "files"], label: "flush: file 10", kind: "work" },
        { type: "state", node: "mem", light: "idle", opts: { level: 0 } },
        { type: "state", node: "files", light: "work", detail: "SSTables · 10 files", opts: { count: 5 }, with: true },
        { type: "note", node: "files", text: "file 10", tone: "work", with: true },
      ],
    },
    {
      title: "A Bloom filter rules files out",
      short: "Bloom filters",
      text: "A get(order:55) misses the Memtable, then the 10 files, newest first. Each file’s Bloom filter never wrongly says absent; a maybe needs a real lookup. All 10 say absent, so no file opens; at 1% false positives, such lookups open about 0.1 files on average.",
      focus: ["coord", "mem", "bloom", "files"],
      frame: ["coord", "log", "mem", "bloom", "files"],
      metrics: { opened: { n: 0, unit: " of 10" } },
      facts: [["On average", "about 0.1 files, not 10"], ["Cost", "about 10 bits a key"], ["Per billion keys", "1.25 GB"]],
      changes: ["+ A Bloom filter per file", "~ order:55 ruled out", "~ No file opened"],
      events: [
        { type: "state", node: "files", light: "idle" },
        { type: "show", nodes: ["bloom"], with: true },
        // one message through the Memtable to the filters, so a still rests one pill per cable
        { type: "packet", path: ["coord", "mem", "bloom"], label: "get(order:55)" },
        { type: "note", node: "mem", text: "not in memory", with: true },
        { type: "state", node: "bloom", light: "work" },
        { type: "note", node: "bloom", text: "absent in all 10", tone: "work", with: true },
        { type: "packet", path: ["bloom", "mem", "coord"], label: "not found", kind: "response" },
      ],
    },
    {
      title: "Compaction keeps reads short",
      short: "Compaction runs",
      text: "Compaction merges the Sorted files in the background and clears versions that newer ones replaced, at a cost in disk I/O. If it falls behind, reads touch more files. A read-heavy workload with few updates may do better on a B-tree engine such as InnoDB.",
      focus: ["files"],
      metrics: { opened: "—" },
      facts: [["Costs", "disk I/O"], ["Watch", "compaction, disk headroom"], ["Few updates", "a B-tree, such as InnoDB"]],
      changes: ["~ Files merged", "− Replaced versions"],
      events: [
        { type: "state", node: "bloom", light: "idle" },
        { type: "state", node: "files", light: "work", readout: "compacting", detail: "SSTables · merging", with: true },
        { type: "pause", ms: 500 },
        { type: "state", node: "files", opts: { count: 2 } },
      ],
    },
  ],
};
