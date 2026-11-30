import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Resolve concurrent versions": a timeline with four lifelines, Alice, Replica X, Replica Y and Bob, the replicas
// in the middle so every message goes between neighbours. The clock runs on its own (no ticks): a beat is one message.
// A cart written through X carries the vector clock {X:1} on both replicas. Alice reads it through X and Bob through Y
// (the replies say {X:1}; marks for the starting cart hung over the replicas’ heads on a phone, so there are none);
// Alice adds a book through X, giving {X:2}, and Bob, at the same moment, adds a lamp through Y, giving {X:1, Y:1}. The
// replicas swap versions: X is ahead on Alice’s, Y on Bob’s, so neither includes the other and both keep the two as
// siblings (had Bob read {X:2}, his {X:2, Y:1} would replace it, a fact). Alice reads next, gets both carts, and writes
// the merge, book + lamp, through X as {X:3, Y:1}. That first telling runs 7.5 beats, short enough that a phone runs
// time down the screen with four columns; message labels stay short for the same reason. A rewind replays the two
// writes under last-write-wins with chosen timestamps, 12:00:01 for the book and 12:00:02 for the lamp (the lesson
// gives none): Alice is told ok, then Y’s lamp reaches X and its higher stamp replaces the book, 1 of 2 items kept. The
// chips track each writer’s clock (the vector clock, then the timestamp) and the items kept.
export const kvConflictsStage: StageScene = {
  id: "kv-conflicts",
  layout: "timeline",
  intro: "Watch two shoppers change one cart from the same version, then see the clocks catch the conflict.",
  metrics: [
    { id: "alice", label: "Alice’s clock" },
    { id: "bob", label: "Bob’s clock" },
    { id: "kept", label: "Items kept" },
  ],
  nodes: [
    { id: "alice", role: "client", label: "Alice", detail: "adds a book", at: [0, 0] },
    { id: "x", role: "database", label: "Replica X", detail: "counts writes as X", at: [1, 0] },
    { id: "y", role: "database", label: "Replica Y", detail: "counts writes as Y", at: [2, 0] },
    { id: "bob", role: "client", label: "Bob", detail: "adds a lamp", at: [3, 0] },
  ],
  links: [],
  steps: [
    {
      title: "Both read the cart at {X:1}",
      short: "Both read",
      text: "A cart was written through Replica X, so its vector clock is {X:1}: one counter per replica, counting the writes that replica coordinated. Alice reads the cart through X and Bob reads it through Y. Both get the same version, {X:1}.",
      metrics: { alice: "{X:1}", bob: "{X:1}" },
      facts: [["Vector clock", "one counter per replica"], ["Both read", "{X:1}"]],
      changes: ["+ Cart at {X:1} on X and Y", "+ Alice reads {X:1}", "+ Bob reads {X:1}"],
      events: [
        { type: "packet", path: ["x", "alice"], label: "{X:1}", kind: "response", t: 0 },
        { type: "packet", path: ["y", "bob"], label: "{X:1}", kind: "response", with: true },
      ],
    },
    {
      title: "Alice adds a book through X",
      short: "Alice writes",
      text: "Alice adds a book and writes the cart back through X, sending the {X:1} she read with it. X coordinates the write, so it adds one to its own counter: Alice’s version is {X:2}.",
      focus: ["alice", "x"],
      metrics: { alice: "{X:2}" },
      facts: [["Read", "{X:1}"], ["Wrote", "{X:2}"]],
      changes: ["+ Book added through X", "~ X’s counter 1 → 2"],
      events: [
        { type: "packet", path: ["alice", "x"], label: "+book on {X:1}", t: 1 },
        { type: "mark", node: "x", text: "{X:2} +book", tone: "work", t: 2 },
      ],
    },
    {
      title: "Bob adds a lamp through Y",
      short: "Bob writes",
      text: "At nearly the same moment, Bob adds a lamp to the {X:1} cart he read and writes it through Y. Y adds one to its own counter, so Bob’s version is {X:1, Y:1}. Neither replica has seen the other’s write.",
      focus: ["y", "bob"],
      metrics: { bob: "{X:1,Y:1}" },
      facts: [["Read", "{X:1}"], ["Wrote", "{X:1, Y:1}"]],
      changes: ["+ Lamp added through Y", "~ Y’s counter 0 → 1"],
      events: [
        { type: "packet", path: ["bob", "y"], label: "+lamp on {X:1}", t: 1 },
        { type: "mark", node: "y", text: "{X:1,Y:1} +lamp", tone: "work", t: 2 },
      ],
    },
    {
      title: "Neither clock includes the other",
      short: "Siblings",
      text: "X and Y swap versions and compare counter by counter: {X:2} is ahead on X, {X:1, Y:1} is ahead on Y. Neither includes the other, so they are concurrent siblings and both replicas keep both. Had Bob read {X:2} first, his write would be {X:2, Y:1} and replace it.",
      focus: ["x", "y"],
      metrics: { kept: { n: 2, unit: " of 2" } },
      facts: [["Ahead", "X on Alice’s · Y on Bob’s"], ["Had Bob read {X:2}", "{X:2, Y:1} replaces it"]],
      changes: ["+ X holds both versions", "+ Y holds both versions", "+ 2 siblings"],
      events: [
        { type: "packet", path: ["x", "y"], label: "{X:2}", t: 2.5 },
        { type: "packet", path: ["y", "x"], label: "{X:1,Y:1}", with: true },
        { type: "mark", node: "x", text: "2 siblings", tone: "hot" },
        { type: "mark", node: "y", text: "2 siblings", tone: "hot", with: true },
      ],
    },
    {
      title: "The next reader merges both carts",
      short: "Merge",
      text: "Alice reads next and receives both carts. She merges them into one with the book and the lamp and writes it back through X as {X:3, Y:1}, which includes both. Dynamo’s paper describes this cart merge, but a plain union can bring back an item someone removed.",
      focus: ["alice", "x"],
      metrics: { alice: "{X:3,Y:1}", kept: { n: 2, unit: " of 2" } },
      facts: [["Merged", "{X:3, Y:1}: book + lamp"], ["Costs", "metadata, tombstones, retries"]],
      changes: ["+ Alice gets both carts", "+ Merged cart at {X:3, Y:1}"],
      events: [
        { type: "packet", path: ["alice", "x"], label: "get cart" },
        { type: "packet", path: ["x", "alice"], label: "both carts", kind: "response" },
        { type: "packet", path: ["alice", "x"], label: "book + lamp" },
        { type: "mark", node: "x", text: "{X:3,Y:1} merged", tone: "work" },
      ],
    },
    {
      title: "Last-write-wins drops the book",
      short: "Last-write-wins",
      text: "Replay the two writes under last-write-wins, stamped 12:00:01 for the book and 12:00:02 for the lamp. X tells Alice ok, then Y’s lamp arrives and its higher stamp replaces the book. A vector clock detects the conflict; the business rule decides it.",
      metrics: { alice: "12:00:01", bob: "12:00:02", kept: { n: 1, unit: " of 2", tone: "hot" } },
      facts: [["Last-write-wins", "drops an accepted write"], ["Compare-and-set", "rejects the stale edit"], ["A cart, a balance", "need different policies"]],
      changes: ["~ Writes carry timestamps", "+ Alice told ok", "− Alice’s book"],
      events: [
        { type: "rewind" },
        { type: "packet", path: ["alice", "x"], label: "+book @ 12:00:01", t: 0 },
        { type: "packet", path: ["bob", "y"], label: "+lamp @ 12:00:02", with: true },
        { type: "packet", path: ["x", "alice"], label: "ok", kind: "response" },
        { type: "packet", path: ["y", "x"], label: "lamp @ 12:00:02", with: true },
        { type: "mark", node: "x", text: "book dropped", tone: "hot" },
      ],
    },
  ],
};
