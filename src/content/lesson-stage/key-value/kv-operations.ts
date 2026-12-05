import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Test the promises under failure": the lesson's example drill on N = 3, W = R = 2 with one replica in each of
// three racks, at peak traffic of 60% of each rack's capacity (the plan's chosen load). Monitoring writes a canary
// each second and reads it back from every rack (1 s old on all three), since a green latency chart can hide a rack
// that hasn't converged. Stopping Rack 1 leaves 2 of 3 acks, so reads and writes keep succeeding while p99 may rise and
// the Coordinator's hints for Rack 1 grow; the survivors carry 1.5 times their load, 60% → 90% (a rack above about 66%
// would overload). Restoring Rack 1 drains the hints and repair catches up until its canary is 1 s old again.
// Stopping two racks leaves one ack where W = 2 needs two, so the put fails with a clear error. Last, a put whose
// reply times out is retried with the same request ID and isn't applied twice; the policy follows the workload.
// The Coordinator's tally window counts the acks of the operation in view. Rack pills carry what Monitoring reads from
// each rack (canary age "1 s old", then load), kept short so the outer racks' pills stay inside a phone's edges; the
// tanks fill with load. The rack row stands at tier 2.4, lanes −1.5, 0 and 1.5, as kv-quorum's replica row does.
// Monitoring stands beside the Coordinator ([1, 1.5]), so its cable runs straight on a wide screen and a phone's top
// row holds the Clients alone, centred, where their notes have room. The Coordinator says things in notes, not a pill:
// a pill over it on a phone pushes the rows apart and zooms the whole stage out.
export const kvOperationsStage: StageScene = {
  id: "kv-operations",
  intro: "Watch a fault drill on three racks show what keeps working, what slows down and what fails loudly.",
  metrics: [{ id: "ops", label: "Quorum ops" }, { id: "hints", label: "Hint backlog" }, { id: "load", label: "Rack load" }],
  nodes: [
    { id: "clients", role: "client", label: "Clients", detail: "peak traffic", at: [0, 0], opts: { many: true } },
    { id: "mon", role: "monitor", label: "Monitoring", detail: "canary each second", at: [1, 1.5] },
    { id: "coord", role: "coordinator", label: "Coordinator", detail: "N = 3 · W = R = 2", at: [1, 0], opts: { count: 3, items: 0 } },
    { id: "r1", role: "database", label: "Rack 1", detail: "one replica", at: [2.4, -1.5] },
    { id: "r2", role: "database", label: "Rack 2", detail: "one replica", at: [2.4, 0] },
    { id: "r3", role: "database", label: "Rack 3", detail: "one replica", at: [2.4, 1.5] },
  ],
  links: [
    { from: "clients", to: "coord" },
    { from: "mon", to: "coord" },
    { from: "coord", to: "r1" },
    { from: "coord", to: "r2" },
    { from: "coord", to: "r3" },
  ],
  steps: [
    {
      title: "Measure freshness, not just latency",
      short: "Canary reads",
      text: "Clients send peak traffic, 60% of each rack’s capacity. Each second Monitoring writes a canary key through the Coordinator and reads it back from every rack: all three return it 1 s old. A green get() latency chart could hide a rack that hasn’t converged.",
      frame: ["clients", "mon", "coord", "r1", "r2", "r3"],
      metrics: { ops: "ok", hints: 0, load: { n: 60, unit: "%" } },
      facts: [["Canary", "written each second"], ["Read back", "from all 3 racks"], ["Also watch", "p99, hints, repair age"]],
      changes: ["+ Canary key each second", "+ Canary age per rack: 1 s"],
      events: [
        { type: "state", nodes: ["r1", "r2", "r3"], light: "work", meter: 0.6 },
        { type: "stream", every: 260, routes: [{ path: ["clients", "coord", "r1"] }, { path: ["clients", "coord", "r2"] }, { path: ["clients", "coord", "r3"] }] },
        { type: "packet", path: ["mon", "coord"], label: "write canary" },
        { type: "packet", path: ["coord", "r1"], label: "canary" },
        { type: "packet", path: ["coord", "r2"], label: "canary", with: true },
        { type: "packet", path: ["coord", "r3"], label: "canary", with: true },
        { type: "state", nodes: ["r1", "r2", "r3"], readout: "1 s old" },
        { type: "packet", path: ["r1", "coord"], label: "1 s old", kind: "response" },
        { type: "packet", path: ["r2", "coord"], label: "1 s old", kind: "response", with: true },
        { type: "packet", path: ["r3", "coord"], label: "1 s old", kind: "response", with: true },
        { type: "state", node: "coord", opts: { count: 3, items: 3 } },
        { type: "state", node: "mon", light: "work", readout: "3 of 3 fresh", with: true },
      ],
    },
    {
      title: "Stop one rack at peak",
      short: "One rack down",
      text: "The drill stops Rack 1 at peak. With N = 3 and W = R = 2, Racks 2 and 3 still answer every read and write, though tail latency (p99) may rise. The Coordinator keeps hints for Rack 1, so the hint backlog grows.",
      frame: ["clients", "mon", "coord", "r1", "r2", "r3"],
      metrics: { hints: "growing", load: "—" },
      facts: [["Acks", "2 of 3: W = 2 met"], ["Expect", "ok · slower p99 · hints"], ["Also drill", "partitions, membership, DC loss"]],
      changes: ["~ Rack 1 stopped", "+ Hints for Rack 1", "~ Quorum ops still ok"],
      events: [
        { type: "state", node: "r1", down: true, light: "hot", tone: "hot", readout: "stopped" },
        { type: "state", node: "mon", readout: "2 of 3 fresh", with: true },
        { type: "stream", every: 240, routes: [{ path: ["clients", "coord", "r2"] }, { path: ["clients", "coord", "r3"] }] },
        { type: "state", node: "coord", light: "on", opts: { count: 3, items: 2 } },
        { type: "note", node: "coord", text: "keeps hints for Rack 1", with: true },
        { type: "note", node: "clients", text: "p99 may rise", with: true },
      ],
    },
    {
      title: "Survivors carry 1.5 times the traffic",
      short: "Survivors at 90%",
      text: "While Rack 1 is stopped, its share of the traffic moves to Racks 2 and 3, so each carries 1.5 times its load: 60% becomes 90%. That holds. A rack running above about 66% would pass 100% during the drill and overload.",
      frame: ["clients", "mon", "coord", "r1", "r2", "r3"],
      metrics: { load: { n: 90, unit: "%" } },
      facts: [["Before", "60% a rack"], ["After", "60% × 1.5 = 90%"], ["Overloads above", "about 66%"]],
      changes: ["~ Racks 2 and 3: 60% → 90%"],
      events: [
        { type: "stream", every: 170, routes: [{ path: ["clients", "coord", "r2"] }, { path: ["clients", "coord", "r3"] }] },
        { type: "state", nodes: ["r2", "r3"], meter: 0.9, readout: "90% load" },
      ],
    },
    {
      title: "Restore: hints drain, repair catches up",
      short: "Rack 1 restored",
      text: "Rack 1 returns behind the others. The Coordinator replays the hints it kept and repair catches up on anything they missed, until Rack 1’s canary is 1 s old again. The hint backlog drains to 0 and load falls back to 60% a rack.",
      frame: ["clients", "mon", "coord", "r1", "r2", "r3"],
      metrics: { hints: 0, load: { n: 60, unit: "%" } },
      facts: [["Hint backlog", "drains to 0"], ["Rack 1 canary", "1 s old again"]],
      changes: ["~ Rack 1 back", "− Hints for Rack 1", "~ Load back to 60%"],
      events: [
        { type: "state", node: "r1", down: false, light: "idle", tone: "", readout: "behind" },
        { type: "state", node: "mon", readout: "2 of 3 fresh", with: true },
        { type: "stream", every: 260, routes: [{ path: ["clients", "coord", "r1"] }, { path: ["clients", "coord", "r2"] }, { path: ["clients", "coord", "r3"] }] },
        { type: "packet", path: ["coord", "r1"], label: "hints for Rack 1", kind: "work" },
        { type: "state", node: "r1", readout: "repairing" },
        { type: "state", node: "coord", light: "work", opts: { count: 3, items: 0 }, with: true },
        { type: "pause", ms: 500 },
        { type: "state", nodes: ["r1", "r2", "r3"], light: "work", meter: 0.6, readout: "1 s old" },
        { type: "state", node: "mon", readout: "3 of 3 fresh", with: true },
        { type: "note", node: "coord", text: "hints replayed: 0 left", tone: "work", with: true },
      ],
    },
    {
      title: "Stop two racks: fail with clear errors",
      short: "Two racks down",
      text: "Now the drill stops Racks 1 and 2. A write reaches only Rack 3, one ack where W = 2 needs two, so the Coordinator returns a clear error. It must not quietly accept fewer acks and tell the Clients ok.",
      frame: ["clients", "mon", "coord", "r1", "r2", "r3"],
      metrics: { ops: "failing", load: "—" },
      facts: [["Acks", "1 of 3: W = 2 not met"], ["Expect", "clear errors, not W = 1"]],
      changes: ["~ Racks 1 and 2 stopped", "~ Quorum ops fail", "+ Clear error to Clients"],
      events: [
        { type: "state", nodes: ["r1", "r2"], down: true, light: "hot", tone: "hot", readout: "stopped" },
        { type: "state", node: "mon", readout: "1 of 3 fresh", with: true },
        { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 }, with: true },
        { type: "packet", path: ["clients", "coord"], label: "put(order:42, …)" },
        { type: "packet", path: ["coord", "r1"], label: "write", lost: true },
        { type: "packet", path: ["coord", "r2"], label: "write", lost: true, with: true },
        { type: "packet", path: ["coord", "r3"], label: "write", with: true },
        { type: "packet", path: ["r3", "coord"], label: "ack", kind: "response" },
        { type: "state", node: "coord", light: "hot", opts: { count: 3, items: 1 } },
        { type: "packet", path: ["coord", "clients"], label: "error: no quorum", kind: "hot" },
        { type: "note", node: "clients", text: "error: 1 ack, needs 2", tone: "hot" },
      ],
    },
    {
      title: "A retry carries its request ID",
      short: "Safe retry",
      text: "Racks 1 and 2 are back. A put applies but its reply times out, so the Clients retry with the same request ID, and the Coordinator doesn’t apply it twice. A cache-like value can accept eventual convergence; money and inventory need stronger coordination.",
      frame: ["clients", "mon", "coord", "r1", "r2", "r3"],
      metrics: { ops: "ok", load: { n: 60, unit: "%" } },
      facts: [["Retry", "same request ID"], ["Cache-like value", "eventual is fine"], ["Money, inventory", "stronger coordination"]],
      changes: ["~ Racks 1 and 2 back", "+ Retry with request ID 7", "~ Put applied once"],
      events: [
        { type: "state", nodes: ["r1", "r2"], down: false, tone: "", light: "work", readout: "1 s old" },
        { type: "state", node: "mon", readout: "3 of 3 fresh", with: true },
        { type: "state", node: "coord", light: "on", opts: { count: 3, items: 0 }, with: true },
        { type: "packet", path: ["clients", "coord"], label: "put · ID 7" },
        { type: "packet", path: ["coord", "r1"], label: "write" },
        { type: "packet", path: ["coord", "r2"], label: "write", with: true },
        { type: "packet", path: ["coord", "r3"], label: "write", with: true },
        { type: "state", node: "coord", light: "work", opts: { count: 3, items: 3 } },
        // A reply lost to a timeout is trouble, orange as pt-idempotency’s lost 200 OK and os-monolith’s timed-out charge.
        { type: "packet", path: ["coord", "clients"], label: "ok", kind: "hot", lost: true },
        { type: "note", node: "clients", text: "timed out", tone: "hot" },
        { type: "packet", path: ["clients", "coord"], label: "retry · ID 7" },
        { type: "note", node: "coord", text: "ID 7: applied once", tone: "work" },
      ],
    },
  ],
};
