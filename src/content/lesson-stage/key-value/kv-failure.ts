import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Serve through temporary failure": the lesson's own sequence with preferred replicas A and B (N = 2, W = 2)
// for order:42 and Substitute C beside them. Nodes gossip (Cassandra: every second, up to three peers), so A learns C
// is up through B; one lost heartbeat from B leaves A suspecting B, not declaring it dead. B goes down and the
// Coordinator writes v2 to A and to C, which keeps it as a hint for B: 2 of 2 acks, the Client sees ok (sloppy quorum).
// Ten minutes later B is back at v1 and a read with R = 1 reaches it and returns v1, though W + R = 3 > N = 2. C hands
// the write back (hinted handoff): B holds v2, Hints 0. Last, a control replays B's outage: with a sloppy quorum C
// fails before the handoff and the hint is lost (B returns at v1 and needs repair); with a strict quorum only A and B
// count, so the put fails up front while B is down (0 of 2 acks), as kv-quorum's W = 3 option does.
// Pills carry the version each replica holds of order:42 (C's "v2 for B" is the hint); notes stay on the Client, the
// Coordinator and Replica A, since on a wide screen a lower replica's note lands on the tag above it. The replica row
// stands at tier 2.4 like kv-quorum's, but at lanes −1.2, 0 and 1.2: "Substitute C" is a wider tag than "Replica C",
// and at ±1.5 the phone camera zooms past the label floor. A–B and B–C are the gossip links.
export const kvFailureStage: StageScene = {
  id: "kv-failure",
  intro: "Watch a replica go quiet, a substitute keep its writes, and the hint come home ten minutes later.",
  metrics: [{ id: "acks", label: "Write acks" }, { id: "hints", label: "Hints" }, { id: "b", label: "B holds" }],
  nodes: [
    { id: "client", role: "client", label: "Client", detail: "put / get", at: [0, 0] },
    { id: "coord", role: "coordinator", label: "Coordinator", detail: "N = 2 · W = 2", at: [1, 0], opts: { count: 2, items: 0 } },
    { id: "a", role: "database", label: "Replica A", at: [2.4, -1.2] },
    { id: "b", role: "database", label: "Replica B", at: [2.4, 0] },
    { id: "c", role: "database", label: "Substitute C", detail: "stands in for B", at: [2.4, 1.2] },
  ],
  links: [
    { from: "client", to: "coord" },
    { from: "coord", to: "a" },
    { from: "coord", to: "b" },
    { from: "coord", to: "c" },
    { from: "a", to: "b" },
    { from: "b", to: "c" },
  ],
  steps: [
    {
      title: "Nodes gossip what they know",
      short: "Gossip rounds",
      text: "Each node periodically swaps what it knows with a few random peers; Cassandra gossips every second with up to three. A and C don’t pick each other this round, yet A learns C is up through B. No central registry holds the list.",
      focus: ["a", "b", "c"],
      frame: ["client", "coord", "a", "b", "c"],
      metrics: { hints: 0, b: "v1" },
      facts: [["Gossip", "every second (Cassandra)"], ["Peers", "up to three a round"]],
      changes: ["+ Heartbeats A ↔ B ↔ C", "~ A knows C is up"],
      events: [
        { type: "state", nodes: ["a", "b"], readout: "v1" },
        { type: "packet", path: ["a", "b"], label: "A: up" },
        { type: "packet", path: ["c", "b"], label: "C: up", with: true },
        { type: "packet", path: ["b", "a"], label: "A, B, C: up", kind: "response" },
        { type: "packet", path: ["b", "c"], label: "A, B, C: up", kind: "response", with: true },
        { type: "note", node: "a", text: "knows C via B" },
      ],
    },
    {
      title: "A missed heartbeat is only suspicion",
      short: "Suspect, not dead",
      text: "B’s next heartbeat never reaches A, though C still hears it. One miss is suspicion, not proof: a long garbage-collection pause, a slow link or an overloaded machine looks the same. Nodes wait for several observations and a timeout before routing around B.",
      focus: ["a", "b", "c"],
      frame: ["client", "coord", "a", "b", "c"],
      facts: [["A saw", "1 missed heartbeat"], ["C saw", "B up"]],
      changes: ["~ A suspects B", "~ C still hears B"],
      events: [
        { type: "packet", path: ["b", "a"], label: "B: up", lost: true },
        { type: "packet", path: ["b", "c"], label: "B: up", with: true },
        { type: "note", node: "a", text: "suspects B" },
      ],
    },
    {
      title: "B is down: a substitute takes its write",
      short: "Sloppy quorum",
      text: "B goes down. With a sloppy quorum the Coordinator counts a healthy substitute: it writes v2 to A and to Substitute C, which tags its copy as a hint for B. A and C ack, W = 2 is met, and the Client sees ok.",
      frame: ["client", "coord", "a", "b", "c"],
      metrics: { acks: { n: 2, unit: " of 2" }, hints: 1, b: "v1" },
      facts: [["Preferred", "A and B (N = 2)"], ["Acked by", "A and C"]],
      changes: ["~ B down", "+ v2 on A", "+ Hint for B on C", "~ Client told ok"],
      events: [
        { type: "state", node: "b", down: true, light: "hot", tone: "hot" },
        { type: "packet", path: ["client", "coord"], label: "put(order:42, v2)" },
        { type: "state", node: "coord", light: "on" },
        { type: "packet", path: ["coord", "a"], label: "v2" },
        { type: "packet", path: ["coord", "c"], label: "v2 for B", with: true },
        { type: "state", node: "a", light: "work", readout: "v2" },
        { type: "state", node: "c", light: "work", readout: "v2 for B", with: true },
        { type: "packet", path: ["a", "coord"], label: "ack", kind: "response" },
        { type: "packet", path: ["c", "coord"], label: "ack", kind: "response", with: true },
        { type: "state", node: "coord", light: "work", opts: { count: 2, items: 2 } },
        { type: "note", node: "coord", text: "ok: A and C acked", tone: "work", with: true },
        { type: "packet", path: ["coord", "client"], label: "ok", kind: "response" },
      ],
    },
    {
      title: "B returns before the hint does",
      short: "Stale read",
      text: "Ten minutes later B is back up at v1. A read with R = 1 reaches B and returns v1: W + R = 3 is more than N = 2, yet the read misses the acknowledged v2, because C took it, not B.",
      focus: ["client", "coord", "b"],
      frame: ["client", "coord", "a", "b", "c"],
      facts: [["B back", "after 10 min, at v1"], ["W + R", "2 + 1 = 3 > N = 2"], ["Read got", "v1 from B"]],
      changes: ["~ B back up, still v1", "+ Read returns v1"],
      events: [
        { type: "state", node: "b", down: false, light: "idle", tone: "", readout: "v1" },
        { type: "state", node: "coord", light: "on", opts: { count: 2, items: 0 }, with: true },
        { type: "packet", path: ["client", "coord"], label: "get(order:42)" },
        { type: "packet", path: ["coord", "b"], label: "get" },
        { type: "packet", path: ["b", "coord"], label: "v1", kind: "quiet" },
        { type: "state", node: "coord", opts: { count: 2, items: 1 } },
        { type: "packet", path: ["coord", "client"], label: "v1", kind: "hot" },
        { type: "note", node: "client", text: "stale: v1", tone: "hot" },
      ],
    },
    {
      title: "C hands the write back to B",
      short: "Hinted handoff",
      text: "Gossip tells C that B is up again, so C hands over the write it kept for B: v2 of order:42. B now holds v2 like A, and C drops its copy. Hints falls to 0.",
      focus: ["a", "b", "c"],
      frame: ["client", "coord", "a", "b", "c"],
      metrics: { hints: 0, b: "v2" },
      facts: [["Handed off", "v2, C → B"], ["C keeps", "no copy"]],
      changes: ["~ B holds v2", "− C’s copy for B"],
      events: [
        { type: "state", node: "coord", light: "idle", opts: { count: 2, items: 0 } },
        { type: "packet", path: ["c", "b"], label: "v2 (hint)", kind: "work" },
        { type: "state", node: "b", light: "work", readout: "v2 · from C" },
        { type: "state", node: "c", light: "idle", readout: "", with: true },
      ],
    },
    {
      title: "Hints are not repair",
      short: "Sloppy or strict",
      text: "Replay B’s outage. Sloppy quorum: A and C ack v2, then C fails and the hint is lost, so B returns at v1 and needs anti-entropy repair. Strict quorum: only A and B count, so the put fails and no read misses an acknowledged write.",
      frame: ["client", "coord", "a", "b", "c"],
      facts: [["Sloppy quorum", "ok; hint lost or expired"], ["Strict quorum", "put fails while B is down"], ["Cassandra", "hints don’t count to W"]],
      changes: ["~ B’s outage replayed from v1", "~ Quorum: sloppy or strict"],
      events: [],
      control: {
        label: "During B’s outage",
        options: [
          {
            label: "Sloppy quorum",
            metrics: { acks: { n: 2, unit: " of 2" }, hints: { n: 1, unit: " lost", tone: "hot" }, b: "v1" },
            events: [
              { type: "state", nodes: ["a", "b"], light: "idle", readout: "v1", down: false, tone: "" },
              { type: "state", node: "c", light: "idle", readout: "", down: false, tone: "", with: true },
              { type: "state", node: "coord", light: "idle", opts: { count: 2, items: 0 }, with: true },
              { type: "state", node: "b", down: true, light: "hot", tone: "hot", with: true },
              { type: "packet", path: ["client", "coord"], label: "put(order:42, v2)" },
              { type: "packet", path: ["coord", "a"], label: "v2" },
              { type: "packet", path: ["coord", "c"], label: "v2 for B", with: true },
              { type: "state", node: "a", light: "work", readout: "v2" },
              { type: "state", node: "c", light: "work", readout: "v2 for B", with: true },
              { type: "state", node: "coord", light: "work", opts: { count: 2, items: 2 }, with: true },
              { type: "packet", path: ["coord", "client"], label: "ok", kind: "response" },
              { type: "state", node: "c", down: true, light: "hot", tone: "hot" },
              { type: "state", node: "b", down: false, light: "idle", tone: "", readout: "v1 · repair" },
            ],
          },
          {
            label: "Strict quorum",
            metrics: { acks: { n: 0, unit: " of 2", tone: "hot" }, hints: 0, b: "v1" },
            events: [
              { type: "state", nodes: ["a", "b"], light: "idle", readout: "v1", down: false, tone: "" },
              { type: "state", node: "c", light: "idle", readout: "", down: false, tone: "", with: true },
              { type: "state", node: "coord", light: "idle", opts: { count: 2, items: 0 }, with: true },
              { type: "state", node: "b", down: true, light: "hot", tone: "hot", with: true },
              { type: "packet", path: ["client", "coord"], label: "put(order:42, v2)" },
              { type: "state", node: "coord", light: "hot" },
              { type: "note", node: "coord", text: "needs A and B: B down", tone: "hot", with: true },
              { type: "packet", path: ["coord", "client"], label: "error: B down", kind: "hot" },
            ],
          },
        ],
      },
    },
  ],
};
