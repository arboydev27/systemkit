import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Define what an ID must guarantee": the contract (signed 64-bit, roughly time ordered, many machines, over
// 25,000 IDs/s), then an example shop at 12,000 orders/s prices each promise by what it adds to the path: rough order
// costs no call (each worker's own clock), strict order a round trip to one Sequencer (A gets N, B gets N + 1), and
// gap-free invoices a commit in the Orders DB that B waits on (41 for A, then 42 for B). Then one ID to a browser: it
// names an order and reveals time and machine, and 419430400000421893 parsed as a JavaScript Number prints
// 419430400000421900 (above 2^53 − 1). The big ID stays a string here: a number literal would itself lose the digits.
// A diamond on the floor: Shoppers, Worker A and B side by side, and the Sequencer then the Orders DB in one slot at
// [2.3, 0], a little past tier 2 so B's short cable leaves room for resting messages under reduced motion. Steps 5–6
// send the ID from Worker B: its cable runs down and away from the note over Shoppers, which a message from A covers.
export const idContractStage: StageScene = {
  id: "id-contract",
  intro: "Watch one shop’s order IDs priced promise by promise, then follow one ID into a browser.",
  metrics: [
    { id: "promise", label: "Promise" },
    { id: "calls", label: "Calls per ID" },
    { id: "orders", label: "Orders" },
  ],
  nodes: [
    { id: "shoppers", role: "client", label: "Shoppers", detail: "12,000 orders/s", at: [0, 0], opts: { many: true } },
    { id: "a", role: "idgen", label: "Worker A", detail: "own clock", at: [1, -1] },
    { id: "b", role: "idgen", label: "Worker B", detail: "own clock", at: [1, 1] },
    { id: "seq", role: "database", label: "Sequencer", detail: "one shared counter", at: [2.3, 0], appear: 2 },
    { id: "db", role: "database", label: "Orders DB", detail: "assigns invoice no.", at: [2.3, 0], appear: 3 },
  ],
  links: [
    { from: "shoppers", to: "a" },
    { from: "shoppers", to: "b" },
    { from: "a", to: "seq" },
    { from: "b", to: "seq" },
    { from: "a", to: "db" },
    { from: "b", to: "db" },
  ],
  steps: [
    {
      title: "Write the contract down first",
      short: "The contract",
      text: "An example shop peaks at 12,000 orders a second, and Worker A and Worker B make the IDs. The contract: signed 64-bit, roughly time ordered, many machines, over 25,000 a second. Then ask: strict order? Gaps allowed? Unique for how long? Seen by users?",
      facts: [["Size", "signed 64-bit"], ["Order", "roughly by time"], ["Rate", "25,000+ IDs/s"]],
      metrics: { promise: "rough order", orders: { n: 12000, unit: "/s" } },
      changes: ["+ Orders at 12,000/s", "+ The ID contract", "+ Four questions to ask"],
      events: [
        { type: "state", nodes: ["a", "b"], light: "on" },
        { type: "stream", every: 260, routes: [{ path: ["shoppers", "a"] }, { path: ["shoppers", "b"] }] },
      ],
    },
    {
      title: "Rough order needs no network call",
      short: "Rough order",
      text: "Say rough order is enough: two IDs made a few milliseconds apart may sort either way. Then Worker A and Worker B each build IDs from their own clock, with no network call, so an ID costs nothing beyond the worker itself.",
      facts: [["Network calls", "none"], ["IDs ms apart", "may sort either way"]],
      metrics: { promise: "rough order", calls: 0 },
      changes: ["+ IDs from each worker’s clock", "~ 0 calls per ID", "~ IDs ms apart may swap"],
      events: [
        { type: "state", nodes: ["a", "b"], light: "idle" },
        { type: "packet", path: ["shoppers", "a"], label: "order" },
        { type: "packet", path: ["shoppers", "b"], label: "order", with: true },
        { type: "state", nodes: ["a", "b"], light: "work" },
        // short notes: on a phone the workers stand near the stage's edges, and a wider note runs off it
        { type: "note", node: "a", text: "no call", tone: "work", with: true },
        { type: "note", node: "b", text: "no call", tone: "work", with: true },
        { type: "packet", path: ["a", "shoppers"], label: "ID", kind: "response" },
        { type: "packet", path: ["b", "shoppers"], label: "ID", kind: "response", with: true },
      ],
    },
    {
      title: "Strict order needs one shared sequencer",
      short: "Strict order",
      text: "If a later ID must always sort higher, the workers coordinate through one shared Sequencer. Worker A gets N and Worker B gets N + 1. Every ID now costs a round trip, and the Sequencer is one more part that can fail.",
      focus: ["a", "b", "seq"],
      frame: ["shoppers", "a", "b", "seq"],
      facts: [["Later ID", "always sorts higher"], ["Each ID costs", "a round trip"]],
      metrics: { promise: "strict order", calls: 1 },
      changes: ["+ Sequencer, one shared counter", "+ 1 round trip per ID", "+ A part that can fail"],
      events: [
        { type: "state", nodes: ["a", "b"], light: "idle" },
        { type: "packet", path: ["a", "seq"], label: "next number" },
        { type: "state", node: "seq", light: "on" },
        { type: "packet", path: ["seq", "a"], label: "N", kind: "response" },
        { type: "packet", path: ["b", "seq"], label: "next number", with: true },
        // notes, not pills: on a wide screen a pill on Worker B runs into the tag of whatever stands at [2, 0]
        { type: "state", node: "a", light: "work" },
        { type: "note", node: "a", text: "gets N", tone: "work", with: true },
        { type: "packet", path: ["seq", "b"], label: "N + 1", kind: "response" },
        { type: "state", node: "b", light: "work" },
        { type: "note", node: "b", text: "gets N + 1", tone: "work", with: true },
        { type: "note", node: "seq", text: "one part that can fail", with: true },
      ],
    },
    {
      title: "Gap-free numbers serialize the commits",
      short: "No gaps",
      text: "If finance wants invoice numbers with no gaps, the Orders DB assigns each one inside the committing transaction. Worker A’s commit takes 41; Worker B’s waits for it and takes 42, so those writes run one at a time. Drop any promise nobody needs.",
      focus: ["a", "b", "db"],
      frame: ["shoppers", "a", "b", "db"],
      facts: [["Invoices", "41 (A), then 42 (B)"], ["Writes", "one commit at a time"]],
      metrics: { promise: "no gaps", calls: "1, in the commit" },
      changes: ["− Sequencer", "+ Orders DB numbers invoices", "~ B’s commit waits for A’s"],
      events: [
        { type: "hide", nodes: ["seq"] },
        { type: "show", nodes: ["db"], with: true },
        { type: "state", nodes: ["a", "b"], light: "idle", with: true },
        // short labels: under reduced motion B's resting commit lies beside B's note. No pill on the Orders DB: on a
        // phone a pill row on top of the notes shrinks every name below 10 px at 375
        // A's commit first, B's while A's holds 41: on a wide screen B's cable is the shorter, so two commits sent
        // together would land B's first and then make it wait
        { type: "packet", path: ["a", "db"], label: "commit" },
        { type: "state", node: "db", light: "on" },
        { type: "state", node: "a", light: "work", with: true },
        { type: "note", node: "a", text: "takes 41", tone: "work", with: true },
        { type: "packet", path: ["b", "db"], label: "commit", with: true },
        { type: "state", node: "b", light: "on" },
        { type: "pause", ms: 700 },
        { type: "state", node: "b", light: "work" },
        { type: "note", node: "b", text: "takes 42 after 41", tone: "work", with: true },
      ],
    },
    {
      title: "An ID names a record; it permits nothing",
      short: "Identity only",
      text: "Back to rough-order IDs. Worker B returns an order ID that names one order. It is not a timestamp or a permission check, yet its bits can reveal when and on which machine it was made, so never treat it as a secret.",
      focus: ["shoppers", "b"],
      frame: ["shoppers", "a", "b"],
      facts: [["Is", "an identity"], ["Reveals", "creation time, machine"], ["Is not", "a secret or a permission"]],
      metrics: { promise: "rough order", calls: 0 },
      changes: ["− Orders DB", "~ Back to rough order", "+ The ID shows time and machine"],
      events: [
        { type: "hide", nodes: ["db"] },
        { type: "state", nodes: ["a", "b"], light: "idle", with: true },
        // B's note before its message, so a resting "order ID" keeps clear of it under reduced motion
        { type: "note", node: "b", text: "names one order" },
        { type: "packet", path: ["b", "shoppers"], label: "order ID", kind: "response", with: true },
        { type: "state", node: "shoppers", light: "on" },
        { type: "note", node: "shoppers", text: "shows time and machine", with: true },
      ],
    },
    {
      title: "Keep all 64 bits in JavaScript",
      short: "Exact digits",
      text: "Worker B sends order 419430400000421893. A Shopper’s browser parses it as a JavaScript Number and gets 419430400000421900: Number loses integer precision above 2^53 − 1, about 9 quadrillion. Databases, APIs and clients must keep the full integer: send it as a string or use BigInt.",
      focus: ["shoppers", "b"],
      frame: ["shoppers", "a", "b"],
      facts: [["As a Number", "419430400000421900"], ["As a string", "419430400000421893"], ["Exact up to", "2^53 − 1"]],
      changes: ["+ Order 419430400000421893", "~ As a Number: …421900", "+ Fix: a string or BigInt"],
      events: [
        { type: "state", node: "shoppers", light: "idle" },
        { type: "packet", path: ["b", "shoppers"], label: "419430400000421893", kind: "response" },
        { type: "state", node: "shoppers", light: "hot", tone: "hot" },
        { type: "note", node: "shoppers", text: "as a Number: …421900", tone: "hot", with: true },
      ],
    },
  ],
};
