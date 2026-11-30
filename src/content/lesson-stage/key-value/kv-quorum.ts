import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Choose read and write acknowledgments": a Coordinator keeps order:42 on three replicas, N = 3, W = R = 2.
// The Client puts v2: A and B ack and the Client is told ok, while C's copy is delayed (it falls short) and C still
// holds v1. A read asks B and C, gets v2 and v1, and returns v2 because it is newer; W + R = 4 > 3, so the two sets
// share a replica (B). Then the limit: an unfinished put of v3 reaches only A (1 of 2 acks), a read through A and B
// returns v3, and a later read through B and C returns v2, older than what was already read: overlap without
// linearizability. Last, a control plays the settings of QuorumLab below the stage, whose Replicas 1, 2 and 3 are A, B
// and C (its writes land on the lowest-numbered replicas first), each from just after v2 is acked: W = R = 2 (any two
// include A or B, stale 0%), W = R = 1 (only A holds v2, a read of C is stale, 2 in 3 reads, the lab's 67%), and W = 3
// with C down (the put needs 3 and only 2 are up, so it fails).
// The coordinator's tally window has a cell per replica (count 3) and fills with the acks or answers of the operation
// in view. Lights: a replica holding the latest acknowledged version is blue, a stale one grey, A ink while it holds
// the unacknowledged v3. Every step frames all five parts, so the view holds still on a phone.
// Placement: the replicas stand at the plan's lanes −1.5, 0 and 1.5, so a phone's row of three keeps its labels at the
// size of the merged three-shard scenes. They sit 1.4 tiers past the Coordinator, which on a wide screen keeps Replica
// A's two-line tag clear of the Coordinator's notes; a phone gains only a little height. A replica's note would land on
// its neighbour's tag, so what a replica says rides in its pill ("v2 · in both"). The metric labels are the lab's
// sliders shortened to fit three chips on a 375 phone; Client and Coordinator notes in one step stay short.
export const kvQuorumStage: StageScene = {
  id: "kv-quorum",
  intro: "Watch a write wait for two of three replicas and a read ask two, then try the lab’s settings.",
  metrics: [{ id: "n", label: "Replicas (N)" }, { id: "w", label: "Write (W)" }, { id: "r", label: "Read (R)" }],
  nodes: [
    { id: "client", role: "client", label: "Client", detail: "put / get", at: [0, 0] },
    { id: "coord", role: "coordinator", label: "Coordinator", detail: "N = 3", at: [1, 0], opts: { count: 3, items: 0 } },
    { id: "a", role: "database", label: "Replica A", detail: "Lab’s Replica 1", at: [2.4, -1.5] },
    { id: "b", role: "database", label: "Replica B", detail: "Lab’s Replica 2", at: [2.4, 0] },
    { id: "c", role: "database", label: "Replica C", detail: "Lab’s Replica 3", at: [2.4, 1.5] },
  ],
  links: [
    { from: "client", to: "coord" },
    { from: "coord", to: "a" },
    { from: "coord", to: "b" },
    { from: "coord", to: "c" },
  ],
  steps: [
    {
      title: "The write waits for two acks",
      short: "Write to two",
      text: "The Client puts v2 of order:42. The Coordinator sends it to all three replicas (N\u00a0=\u00a03) and answers ok once two acknowledge (W\u00a0=\u00a02). A and B ack and hold v2; C’s copy is delayed, so C still holds v1.",
      frame: ["client", "coord", "a", "b", "c"],
      metrics: { n: 3, w: 2 },
      facts: [["N", "3 replicas: A, B, C"], ["W", "2 acks: A and B"]],
      changes: ["+ v2 on Replicas A and B", "~ Client told ok after 2 acks", "~ C’s copy delayed: still v1"],
      events: [
        { type: "state", nodes: ["a", "b", "c"], readout: "v1" },
        { type: "packet", path: ["client", "coord"], label: "put(order:42, v2)" },
        { type: "state", node: "coord", light: "on" },
        { type: "packet", path: ["coord", "a"], label: "v2" },
        { type: "packet", path: ["coord", "b"], label: "v2", with: true },
        { type: "packet", path: ["coord", "c"], label: "v2 (delayed)", kind: "quiet", lost: true, with: true },
        { type: "state", nodes: ["a", "b"], light: "work", readout: "v2" },
        { type: "packet", path: ["a", "coord"], label: "ack", kind: "response" },
        { type: "packet", path: ["b", "coord"], label: "ack", kind: "response", with: true },
        { type: "state", node: "coord", light: "work", opts: { count: 3, items: 2 } },
        { type: "note", node: "coord", text: "ok after 2 of 3 acks", tone: "work", with: true },
        { type: "packet", path: ["coord", "client"], label: "ok", kind: "response" },
      ],
    },
    {
      title: "A read asks two replicas",
      short: "Read two",
      text: "A moment later the Client reads order:42. The Coordinator waits for two answers (R\u00a0=\u00a02), and this time they come from B and C. B answers v2 and C answers v1, so the two disagree.",
      focus: ["client", "coord", "b", "c"],
      frame: ["client", "coord", "a", "b", "c"],
      metrics: { r: 2 },
      facts: [["R", "2 answers"], ["Asked", "B and C"]],
      changes: ["+ Read asks B and C", "~ Answers: v2 and v1"],
      events: [
        { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 } },
        { type: "packet", path: ["client", "coord"], label: "get(order:42)" },
        { type: "packet", path: ["coord", "b"], label: "get" },
        { type: "packet", path: ["coord", "c"], label: "get", with: true },
        { type: "packet", path: ["b", "coord"], label: "v2", kind: "response" },
        { type: "packet", path: ["c", "coord"], label: "v1", kind: "quiet", with: true },
        { type: "state", node: "coord", opts: { count: 3, items: 2 } },
        { type: "note", node: "coord", text: "2 answers: v2 and v1", with: true },
      ],
    },
    {
      title: "The newer version wins",
      short: "Newer wins",
      text: "The Coordinator returns v2 because its version is newer than v1. W\u00a0+\u00a0R\u00a0=\u00a04 is more than N\u00a0=\u00a03, so any two replicas that took a write share at least one with any two that answer a read. Here that replica is B.",
      frame: ["client", "coord", "a", "b", "c"],
      facts: [["W + R", "4 > 3: overlap"], ["Read got", "v2 (B) · v1 (C)"]],
      changes: ["~ Client gets v2", "~ B took the write and answered"],
      events: [
        { type: "state", node: "coord", light: "work" },
        { type: "note", node: "coord", text: "v2 is newer: return it", tone: "work", with: true },
        { type: "state", node: "b", readout: "v2 · in both" },
        { type: "packet", path: ["coord", "client"], label: "v2", kind: "response" },
      ],
    },
    {
      title: "An unfinished write reaches only A",
      short: "Unfinished write",
      text: "The Client puts v3, and so far it reaches only A. A acks, but that is one of the two acks W\u00a0=\u00a02 needs, so the put hasn’t finished and the Client has no answer yet. B still holds v2 and C v1.",
      focus: ["client", "coord", "a"],
      frame: ["client", "coord", "a", "b", "c"],
      facts: [["v3", "on A only, not acked"], ["Latest acked", "v2"]],
      changes: ["+ v3 on Replica A", "~ Put of v3 waits: 1 of 2 acks"],
      events: [
        { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 } },
        { type: "state", node: "b", readout: "v2", with: true },
        { type: "packet", path: ["client", "coord"], label: "put(order:42, v3)" },
        { type: "packet", path: ["coord", "a"], label: "v3" },
        { type: "state", node: "a", light: "on", readout: "v3" },
        { type: "packet", path: ["a", "coord"], label: "ack", kind: "response" },
        { type: "state", node: "coord", opts: { count: 3, items: 1 } },
        { type: "note", node: "coord", text: "1 of 2 acks", with: true },
        { type: "note", node: "client", text: "no answer yet", with: true },
      ],
    },
    {
      title: "A read through A and B sees v3",
      short: "Read sees v3",
      text: "Meanwhile a read asks A and B. A answers v3 and B answers v2, and the Coordinator returns v3, the newer version, even though the put of v3 hasn’t finished.",
      focus: ["client", "coord", "a", "b"],
      frame: ["client", "coord", "a", "b", "c"],
      facts: [["Read asks", "A and B"], ["Answers", "v3 (A) · v2 (B)"]],
      changes: ["~ Client reads v3"],
      events: [
        { type: "state", node: "coord", opts: { count: 3, items: 0 } },
        { type: "packet", path: ["client", "coord"], label: "get(order:42)" },
        { type: "packet", path: ["coord", "a"], label: "get" },
        { type: "packet", path: ["coord", "b"], label: "get", with: true },
        { type: "packet", path: ["a", "coord"], label: "v3", kind: "response" },
        { type: "packet", path: ["b", "coord"], label: "v2", kind: "quiet", with: true },
        { type: "state", node: "coord", light: "work", opts: { count: 3, items: 2 } },
        { type: "note", node: "coord", text: "v3 is newer: return it", tone: "work", with: true },
        { type: "packet", path: ["coord", "client"], label: "v3", kind: "response" },
        { type: "note", node: "client", text: "reads v3" },
      ],
    },
    {
      title: "A later read goes back in time",
      short: "Back in time",
      text: "A later read asks B and C, gets v2 and v1, and returns v2: older than the v3 already read. That isn’t linearizable: once a read returns a value, no later read may return an older one.",
      focus: ["client", "coord", "b", "c"],
      frame: ["client", "coord", "a", "b", "c"],
      facts: [["Read 1: A + B", "v3"], ["Read 2: B + C", "v2, older"], ["Closes it", "write-back reads, Raft"]],
      changes: ["~ Client reads v2 after v3"],
      events: [
        { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 } },
        { type: "packet", path: ["client", "coord"], label: "get(order:42)" },
        { type: "packet", path: ["coord", "b"], label: "get" },
        { type: "packet", path: ["coord", "c"], label: "get", with: true },
        { type: "packet", path: ["b", "coord"], label: "v2", kind: "response" },
        { type: "packet", path: ["c", "coord"], label: "v1", kind: "quiet", with: true },
        { type: "state", node: "coord", opts: { count: 3, items: 2 } },
        { type: "note", node: "coord", text: "v2 is newer", with: true },
        { type: "packet", path: ["coord", "client"], label: "v2", kind: "hot" },
        { type: "note", node: "client", text: "back to v2 after v3", tone: "hot" },
      ],
    },
    {
      title: "Try the lab’s settings",
      short: "Settings",
      text: "Waiting on more replicas costs latency and availability. The lab’s Replicas 1–3 are A–C. W\u00a0=\u00a0R\u00a0=\u00a02: any two include A or B. W\u00a0=\u00a0R\u00a0=\u00a01: only A holds v2, so 2 in 3 reads are stale. W\u00a0=\u00a03, C down: writes fail.",
      frame: ["client", "coord", "a", "b", "c"],
      facts: [["W = R = 2", "stale 0% · 1 down ok"], ["W = R = 1", "fastest · stale 67%"], ["W = 3", "fails with 1 down"]],
      changes: ["~ W and R set as in the lab", "~ Each starts just after v2 is acked"],
      events: [],
      control: {
        label: "Settings",
        options: [
          {
            label: "W = R = 2",
            metrics: { w: 2, r: 2 },
            events: [
              { type: "state", nodes: ["a", "b"], light: "work", readout: "v2" },
              { type: "state", node: "c", light: "idle", readout: "v1", with: true },
              { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 }, with: true },
              { type: "packet", path: ["client", "coord"], label: "get(order:42)" },
              { type: "packet", path: ["coord", "b"], label: "get" },
              { type: "packet", path: ["coord", "c"], label: "get", with: true },
              { type: "packet", path: ["b", "coord"], label: "v2", kind: "response" },
              { type: "packet", path: ["c", "coord"], label: "v1", kind: "quiet", with: true },
              { type: "state", node: "coord", light: "work", opts: { count: 3, items: 2 } },
              { type: "note", node: "coord", text: "any 2 include A or B", tone: "work", with: true },
              { type: "packet", path: ["coord", "client"], label: "v2", kind: "response" },
              { type: "note", node: "client", text: "reads v2 · stale 0%", tone: "work" },
            ],
          },
          {
            label: "W = R = 1",
            metrics: { w: 1, r: 1 },
            events: [
              { type: "state", node: "a", light: "work", readout: "v2" },
              { type: "state", nodes: ["b", "c"], light: "idle", readout: "v1", with: true },
              { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 }, with: true },
              { type: "packet", path: ["client", "coord"], label: "get(order:42)" },
              { type: "packet", path: ["coord", "c"], label: "get" },
              { type: "packet", path: ["c", "coord"], label: "v1", kind: "quiet" },
              { type: "state", node: "coord", opts: { count: 3, items: 1 } },
              { type: "packet", path: ["coord", "client"], label: "v1", kind: "hot" },
              { type: "note", node: "client", text: "reads v1 · stale 67%", tone: "hot" },
            ],
          },
          {
            label: "W = 3, C down",
            metrics: { w: 3, r: 2 },
            events: [
              { type: "state", nodes: ["a", "b"], light: "work", readout: "v2" },
              { type: "state", node: "c", down: true, light: "hot", tone: "hot", with: true },
              { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 }, with: true },
              { type: "packet", path: ["client", "coord"], label: "put(order:42, v3)" },
              { type: "state", node: "coord", light: "hot" },
              { type: "note", node: "coord", text: "needs 3, only 2 up", tone: "hot", with: true },
              { type: "packet", path: ["coord", "client"], label: "error: W = 3", kind: "hot" },
            ],
          },
        ],
      },
    },
  ],
};
