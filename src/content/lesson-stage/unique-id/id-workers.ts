import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Give each live generator a unique identity": a timeline from 0 to 45 s with three lifelines, Worker A,
// Registry and Worker B, so every message goes between neighbours. Worker A holds worker ID 17 on a 30-second lease from
// the Registry (etcd or ZooKeeper) and renews it at t = 0; the network cuts it off, so its renewals at t = 10 and t = 20
// are lost (×). At t = 30 the Registry counts the lease expired and hands 17 to Worker B (arriving t = 35); A, unaware,
// keeps issuing past the end of its lease span at t = 30, and at t = 40 both flag "issues as 17": two live workers with
// one worker ID (A's lease span stops blue at 30, so the duplicate window isn't drawn as two healthy leases). Replayed
// with fencing: a fencing token doesn't fit (making an ID touches no server that could check one), so A checks its own
// lease timer and stops at t = 30. The Registry then waits a 10-second margin (t = 30 to 40, a dashed span) before
// granting 17 to Worker B at t = 40: the gap after A's stop is the margin. The same safe wait applies after a crash.
// Last, headroom on a cleared timeline: 1,200 pods in a rolling deploy can't fit in the 1,024 IDs of the 10-bit worker
// field (the Registry's key cabinet shown full). The replay's two lost renewals fly together, so step 4 stays near 6 s;
// "renew 17" is short so its pill stays between Worker A and the Registry on a phone. Messages take 5 s on the drawing, so a beat is 5 s and the 45-second run is 9 beats. The axis
// stops at 30: the time axis lies under Worker B's rail and labels don't avoid its tick numbers, so a 40 tick sat under
// B's flags; the margin span (30 to 40) carries t = 40. A `state` never runs `with` a mark, span or message (the engine
// would undo it once that item finished). The chips follow ID 17: who the Registry says holds it, how long A's lease has
// left, and how many live workers issue as 17.
export const idWorkersStage: StageScene = {
  id: "id-workers",
  layout: "timeline",
  timeline: { span: 45, ticks: [0, 10, 20, 30], unit: "s" },
  intro: "Watch Worker A lose touch with the Registry while its lease on worker ID 17 runs out, then replay it with A fencing itself and a 10-second margin.",
  metrics: [
    { id: "holder", label: "Holds ID 17" },
    { id: "lease", label: "A’s lease" },
    { id: "issuing", label: "Issuing as 17" },
  ],
  nodes: [
    { id: "a", role: "idgen", label: "Worker A", detail: "holds ID 17", at: [0, 0] },
    { id: "reg", role: "registry", label: "Registry", detail: "etcd or ZooKeeper", at: [1, 0], opts: { count: 3, items: 1 } },
    { id: "b", role: "idgen", label: "Worker B", detail: "wants a worker ID", at: [2, 0], appear: 2 },
  ],
  links: [],
  steps: [
    {
      title: "Lease ID 17 before issuing",
      short: "Lease first",
      text: "Two workers sharing a worker ID can make the same timestamp and sequence, so each live worker leases its own from the Registry, a strongly consistent store, before issuing. Worker A holds ID 17 on a 30-second lease, renewed at t = 0.",
      metrics: { holder: "Worker A", lease: { n: 30, unit: " s left" }, issuing: 1 },
      facts: [["Worker A", "ID 17"], ["Lease", "30 s, renewed at t = 0"]],
      changes: ["+ A renews ID 17", "+ Lease until t = 30"],
      events: [
        { type: "state", node: "reg", light: "on" },
        { type: "state", node: "a", light: "work" },
        { type: "packet", path: ["a", "reg"], label: "renew 17", t: 0, dur: 5 },
        { type: "span", id: "a-lease", node: "a", label: "lease ID 17", tone: "work", t: 0, with: true },
        { type: "mark", node: "reg", text: "17 → A until 30 s" },
      ],
    },
    {
      title: "A partition swallows the renewals",
      short: "Renewals lost",
      text: "Right after t = 0 the network cuts Worker A off. Its renewals at t = 10 and t = 20 never reach the Registry, and A keeps issuing IDs. At t = 20 its lease has 10 seconds left.",
      focus: ["a", "reg"],
      metrics: { lease: { n: 10, unit: " s left" } },
      facts: [["Renewals lost", "t = 10, t = 20"], ["Lease ends", "t = 30"]],
      changes: ["+ Network cuts A off", "− Renewals at t = 10 and 20"],
      events: [
        { type: "packet", path: ["a", "reg"], label: "renew", t: 10, dur: 5, lost: true },
        { type: "packet", path: ["a", "reg"], label: "renew", t: 20, dur: 5, lost: true },
        { type: "note", node: "a", text: "cut off" },
      ],
    },
    {
      title: "At t = 30 the Registry gives 17 to B",
      short: "17 reassigned",
      text: "At t = 30 the Registry considers A’s lease expired and hands ID 17 to Worker B. Cut off, A never hears and keeps issuing. From t = 35 two live workers issue as 17, so both can produce identical IDs.",
      metrics: { holder: "Worker B", lease: "expired", issuing: { n: 2, tone: "hot" } },
      facts: [["Registry", "17 → Worker B"], ["Issuing as 17", "A and B"]],
      changes: ["− A’s lease at t = 30", "+ Worker B gets 17", "+ Both issue as 17"],
      events: [
        { type: "state", node: "b", light: "on" },
        { type: "mark", node: "reg", text: "17 expired", t: 30 },
        { type: "span", id: "a-lease", end: true, t: 30, with: true },
        { type: "packet", path: ["reg", "b"], label: "ID 17 is yours", kind: "response", t: 30, dur: 5 },
        { type: "span", id: "b-lease", node: "b", label: "lease ID 17", tone: "work" },
        { type: "state", node: "b", light: "work" },
        { type: "state", node: "a", light: "hot" },
        { type: "mark", node: "a", text: "issues as 17", tone: "hot", t: 40 },
        { type: "mark", node: "b", text: "issues as 17", tone: "hot", with: true },
      ],
    },
    {
      title: "A fences itself at t = 30",
      short: "A fences itself",
      text: "Replay it with fencing. A fencing token can’t help here: making an ID touches no server that could check one. So Worker A checks its own lease timer before each ID, and at t = 30, with no renewal, it stops.",
      focus: ["a", "reg"],
      metrics: { holder: "nobody", issuing: 0 },
      facts: [["Fencing token", "no server to check it"], ["Worker A checks", "its lease timer"]],
      changes: ["~ Replay with fencing", "+ A checks its timer", "~ A stops at t = 30"],
      events: [
        { type: "rewind" },
        { type: "state", node: "b", light: "idle", gap: 0 },
        { type: "state", node: "a", light: "work", gap: 60 },
        { type: "packet", path: ["a", "reg"], label: "renew 17", t: 0, dur: 5, gap: 120 },
        { type: "span", id: "a-lease", node: "a", label: "lease ID 17", tone: "work", t: 0, with: true },
        { type: "mark", node: "reg", text: "17 → A until 30 s", gap: 160 },
        { type: "packet", path: ["a", "reg"], label: "renew", t: 10, dur: 5, lost: true, gap: 160 },
        { type: "packet", path: ["a", "reg"], label: "renew", t: 20, dur: 5, lost: true, with: true },
        { type: "span", id: "a-lease", end: true, t: 30 },
        { type: "mark", node: "a", text: "timer out: stops", t: 30 },
        { type: "state", node: "a", light: "on" },
      ],
    },
    {
      title: "The Registry waits a 10 s margin",
      short: "Safety margin",
      text: "The Registry counts A’s lease expired at t = 30 but waits a 10-second margin, for clock drift and process pauses, before granting 17 to Worker B at t = 40. A stopped at 30, so only one worker issues as 17.",
      metrics: { holder: "Worker B", issuing: 1 },
      facts: [["Margin", "t = 30 to 40"], ["Covers", "clock drift, pauses"], ["After a crash", "past its last ID, or wait"]],
      changes: ["+ 10 s margin", "+ Worker B gets 17 at t = 40", "~ One worker issues as 17"],
      events: [
        { type: "mark", node: "reg", text: "17 expired", t: 30 },
        { type: "span", id: "margin", node: "reg", label: "margin 10 s", tone: "quiet", t: 30 },
        { type: "span", id: "margin", end: true, t: 40 },
        { type: "packet", path: ["reg", "b"], label: "ID 17 is yours", kind: "response", t: 40, dur: 5 },
        { type: "state", node: "b", light: "work" },
      ],
    },
    {
      title: "Leave headroom in the 10 bits",
      short: "Leave headroom",
      text: "The 10-bit worker field holds 1,024 worker IDs. A rolling deploy that briefly runs 1,200 pods can’t give each live pod its own, so leave headroom. A small fixed fleet may manage with static configuration instead.",
      focus: ["reg"],
      facts: [["Worker IDs", "1,024 (10 bits)"], ["Rolling deploy", "1,200 pods"], ["Small fixed fleet", "static config"]],
      changes: ["+ Rolling deploy of 1,200 pods", "~ Only 1,024 worker IDs"],
      events: [
        { type: "rewind" },
        { type: "state", node: "reg", light: "hot", readout: "1,024 worker IDs", opts: { count: 6, items: 6 } },
        { type: "note", node: "reg", text: "1,200 pods > 1,024", tone: "hot" },
      ],
    },
  ],
};
