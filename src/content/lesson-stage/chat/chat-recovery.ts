import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Design the failure path": message 1042 sits in a replicated log and its delivery job in a queue; the Delivery
// worker takes the job under a 30 s lease (SQS: visibility timeout), pushes to Ben's phone and dies before its ack; the
// lease runs out, Worker 2 pushes to the phone (repeat dropped by ID) and the laptop (first copy): 3 pushes, 2 of 2
// devices, 1 stored copy. Then a transactional outbox, and monitoring that watches delivery lag.
export const chatRecoveryStage: StageScene = {
  id: "chat-recovery",
  intro: "Watch a worker crash halfway through delivering message 1042, then see its job come back and finish without a duplicate.",
  metrics: [
    { id: "copies", label: "Stored copies" },
    { id: "pushes", label: "Pushes sent" },
    { id: "devices", label: "Devices have it" },
  ],
  // Tiers as an hourglass: the Job lease and Message history on the left, the Delivery queue in the middle, then
  // Worker 2 → Ben's laptop along lane −1 and the Delivery worker → Ben's phone along lane 1; Monitoring arrives last,
  // left of them all. Worker 2 stands above the first worker so its cable to Ben's phone runs down one diagonal (below,
  // it climbed back round the phone). In the plan's layout the queue and lease shared a tier, and their cable bent back
  // into Message history's tag. The queue at tier 1.3, history at lane 1.2 and the laptop at lane −1.2 leave room for
  // the lease's pill, history's notes and, under reduced motion, the resting job and pushes. Phone rows: Job lease,
  // Message history | Delivery queue | Worker 2, Delivery worker | Ben's laptop, Ben's phone (Monitoring a row above in
  // the last step). No step's focus spans all four rows, so a phone never shrinks the parts to fit them: the plan's
  // steps 2 and 4 are each split in two (the lease, then the push; the retry taken, then pushed and deduplicated). The
  // queue's tray empties while its job is leased and fills when the lease runs out; the lease shows its time left as a
  // pill (`opts.level` moves the dial; no `meter`, so the pill carries no second bar). Ben's phone keeps one card for
  // 1042 after both pushes: the repeat is dropped. No gateway is drawn (plan, deviation 2).
  nodes: [
    { id: "jobLease", role: "lease", label: "Job lease", detail: "30 s to ack", at: [-0.2, -1], appear: 1, opts: { level: 1 } },
    { id: "monitor", role: "monitor", label: "Monitoring", detail: "lag and reconnects", at: [-0.9, 0], appear: 7 },
    { id: "history", role: "database", label: "Message history", detail: "replicated log", at: [-0.2, 1.2] },
    { id: "jobs", role: "queue", label: "Delivery queue", detail: "retryable jobs", at: [1.3, 0], opts: { items: 0 } },
    { id: "worker2", role: "worker", label: "Worker 2", detail: "takes the retry", at: [2.4, -1], appear: 4 },
    { id: "worker", role: "worker", label: "Delivery worker", detail: "pushes to devices", at: [2.4, 1] },
    { id: "benLaptop", role: "client", label: "Ben’s laptop", detail: "online", at: [3.4, -1.2] },
    { id: "benPhone", role: "phone", label: "Ben’s phone", detail: "dedupes by ID", at: [3.4, 1], opts: { items: 0 } },
  ],
  links: [
    { from: "history", to: "jobs" },
    { from: "jobs", to: "jobLease" },
    { from: "worker", to: "jobs" },
    { from: "jobs", to: "worker2" },
    { from: "benPhone", to: "worker" },
    { from: "worker2", to: "benPhone" },
    { from: "worker2", to: "benLaptop" },
    { from: "jobs", to: "monitor" },
    { from: "history", to: "monitor" },
  ],
  steps: [
    {
      title: "Keep the message log apart from delivery",
      short: "Separate state",
      text: "Message history keeps message 1042 in a replicated log, the one copy that must survive. Delivery is separate, short-lived state: a retryable job for 1042 waits in the Delivery queue for any worker to take.",
      focus: ["history", "jobs", "worker"],
      facts: [["Log", "replicated, durable"], ["Job", "retryable"]],
      metrics: { copies: 1, pushes: 0, devices: { n: 0, unit: " of 2" } },
      changes: ["+ Message 1042 in the log", "+ Job for 1042 queued", "~ Log and jobs kept apart"],
      events: [
        { type: "state", node: "history", light: "work" },
        { type: "note", node: "history", text: "durable", tone: "work", with: true },
        { type: "packet", path: ["history", "jobs"], label: "job 1042" },
        { type: "state", node: "jobs", light: "on", opts: { items: 1 } },
        { type: "note", node: "jobs", text: "retryable job", with: true },
      ],
    },
    {
      title: "A worker leases the job for 30 s",
      short: "Lease the job",
      text: "The Delivery worker takes job 1042 under a 30 s lease, which Amazon SQS calls a visibility timeout. Until the worker acknowledges the job or the lease runs out, no other worker can see it.",
      focus: ["jobLease", "jobs", "worker"],
      facts: [["Lease", "30 s"], ["In SQS", "visibility timeout"]],
      changes: ["+ Job 1042 leased for 30 s", "~ Hidden from other workers"],
      events: [
        { type: "state", node: "history", light: "idle" },
        { type: "state", node: "jobs", opts: { items: 0 }, with: true },
        { type: "packet", path: ["jobs", "worker"], label: "job 1042" },
        { type: "state", node: "worker", light: "on" },
        { type: "state", node: "jobLease", light: "work", readout: "30 s left", opts: { level: 1 }, with: true },
        { type: "note", node: "jobs", text: "1042 hidden for 30 s", with: true },
      ],
    },
    {
      title: "The worker pushes to Ben’s phone",
      short: "Push to phone",
      text: "The Delivery worker pushes “lunch?” to Ben’s phone. The phone hasn’t seen message 1042, so it shows it and keeps its ID. Ben’s laptop has nothing yet, and the job is still unacknowledged, its lease running.",
      focus: ["worker", "benPhone", "benLaptop"],
      metrics: { pushes: 1, devices: { n: 1, unit: " of 2" } },
      changes: ["+ Push to Ben’s phone", "+ Phone shows 1042", "~ Laptop still waiting"],
      events: [
        { type: "packet", path: ["worker", "benPhone"], label: "lunch?", kind: "work" },
        { type: "state", node: "benPhone", light: "work", opts: { items: 1 } },
        { type: "note", node: "benPhone", text: "new ID: shown", tone: "work", with: true },
        { type: "state", node: "jobLease", readout: "20 s left", opts: { level: 0.67 }, with: true },
      ],
    },
    {
      title: "The worker dies before it acknowledges",
      short: "Worker crash",
      text: "The Delivery worker crashes before it reaches Ben’s laptop or acknowledges the job. Nothing is lost: 30 s after it took the job, the lease runs out and job 1042 is visible again. That is at-least-once: work may repeat, but isn’t dropped.",
      focus: ["jobLease", "jobs", "worker"],
      facts: [["Acknowledged", "no"], ["Delivery", "at least once"]],
      changes: ["− Delivery worker crashes", "~ Lease runs out at 30 s", "+ Job 1042 visible again"],
      events: [
        { type: "state", node: "worker", light: "hot", tone: "hot", down: true },
        { type: "note", node: "worker", text: "crashed: no ack", tone: "hot", with: true },
        { type: "pause", ms: 400 },
        { type: "state", node: "jobLease", readout: "10 s left", opts: { level: 0.33 } },
        { type: "state", node: "jobLease", light: "on", readout: "expired", opts: { level: 0 }, gap: 600 },
        { type: "state", node: "jobs", light: "on", opts: { items: 1 }, with: true },
        { type: "note", node: "jobs", text: "job 1042 visible again", with: true },
      ],
    },
    {
      title: "A second worker takes the job again",
      short: "Second worker",
      text: "Worker 2 takes job 1042 from the Delivery queue under a new 30 s lease. Worker 1 never acknowledged it, so the whole job runs again, including the push that Ben’s phone already got.",
      focus: ["jobLease", "jobs", "worker2"],
      changes: ["+ Worker 2", "+ Job 1042 leased again", "~ The whole job runs again"],
      events: [
        { type: "state", node: "worker", label: "Worker 1" },
        { type: "state", node: "jobs", opts: { items: 0 }, with: true },
        { type: "packet", path: ["jobs", "worker2"], label: "job 1042", gap: 200 },
        { type: "state", node: "worker2", light: "on" },
        { type: "state", node: "jobLease", light: "work", readout: "30 s left", opts: { level: 1 }, with: true },
        { type: "note", node: "worker2", text: "runs the whole job", with: true },
      ],
    },
    {
      title: "The phone drops the repeat by its ID",
      short: "Drop the repeat",
      text: "Worker 2 pushes “lunch?” to both devices. Ben’s phone already has message 1042, so it drops the repeat; his laptop gets its first copy. That makes the push idempotent: twice gives the same result as once. Worker 2 then acknowledges the job.",
      focus: ["jobs", "worker2", "benPhone", "benLaptop"],
      metrics: { pushes: 3, devices: { n: 2, unit: " of 2" } },
      changes: ["~ Phone drops the repeat", "+ Laptop: first copy", "~ Job 1042 acknowledged"],
      events: [
        { type: "packet", path: ["worker2", "benPhone"], label: "lunch?", kind: "work" },
        { type: "packet", path: ["worker2", "benLaptop"], label: "lunch?", kind: "work", with: true },
        { type: "note", node: "benPhone", text: "repeat dropped" },
        { type: "state", node: "benLaptop", light: "work", with: true },
        { type: "note", node: "benLaptop", text: "first copy", tone: "work", with: true },
        // the ack is a note and a readout, not a message: a resting message would crowd the notes under reduced motion
        { type: "state", node: "jobLease", light: "idle", readout: "acked", gap: 500 },
        { type: "state", node: "worker2", light: "work", with: true },
        { type: "note", node: "jobs", text: "1042 acked", with: true },
      ],
    },
    {
      title: "An outbox commits the job with the message",
      short: "Outbox commit",
      text: "Message history writes job 1042 in the same database transaction as the message, a pattern called a transactional outbox. Both commit or neither does, so a crash can never leave a stored message with no job for a worker to deliver.",
      focus: ["history", "jobs", "worker2"],
      facts: [["Pattern", "transactional outbox"], ["One commit", "message + job"]],
      changes: ["+ Outbox in Message history", "~ Message and job: one commit", "~ No message without a job"],
      events: [
        { type: "state", nodes: ["worker2", "benPhone", "benLaptop"], light: "idle" },
        { type: "state", node: "history", light: "work", detail: "message + outbox", with: true },
        { type: "note", node: "history", text: "1042 + job: 1 commit", tone: "work", with: true },
      ],
    },
    {
      title: "Watch delivery, not just sends",
      short: "Delivery lag",
      text: "Monitoring reads queue depth from the Delivery queue and write latency from Message history, but users feel end-to-end delivery lag, so it watches that too, with reconnects and failed pushes. Size by connections and fanout; rate limits and backpressure protect gateways.",
      focus: ["history", "jobs", "monitor"],
      facts: [["Watch", "end-to-end delay"], ["Also", "reconnects, failed pushes"], ["Size by", "connections, fanout"]],
      changes: ["− Job lease, Worker 1", "+ Monitoring", "+ Queue depth, write latency", "~ Delivery lag: what users feel"],
      events: [
        { type: "hide", nodes: ["jobLease", "worker"] },
        { type: "show", nodes: ["monitor"] },
        { type: "state", node: "history", light: "on", detail: "replicated log", with: true },
        // readings flow in as quiet traffic and the notes name them: three resting messages crowded Monitoring's tag
        { type: "note", node: "jobs", text: "queue depth" },
        { type: "note", node: "history", text: "write latency", with: true },
        { type: "state", node: "monitor", light: "on", readout: "delivery lag" },
        { type: "stream", every: 450, routes: [{ path: ["jobs", "monitor"], kind: "quiet" }, { path: ["history", "monitor"], kind: "quiet" }] },
      ],
    },
  ],
};
