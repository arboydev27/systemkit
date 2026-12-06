import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Availability you can actually afford": a 30-day month has 43,200 minutes, so 99.9% leaves 43.2 minutes down
// (99% 432, 99.99% 4.32, too few for a paged person). Nightly backups alone mean an RPO of up to 24 hours; archiving the
// write-ahead log after the 00:00 backup (09:30 INSERT, 11:05 UPDATE, 13:58 UPDATE) lets a restore stop at any point.
// A faulty script's DELETE at 14:00 reaches the in-sync standby too, so a separate restored copy replays the archive to
// the line just before it. Restoring 500 GB at 100 MB/s takes 5,000 s, about 83 minutes before replay, nearly twice the
// 43.2-minute budget; tested restores, safe deploys and a standby in a second zone come before a second region.
export const osAvailabilityStage: StageScene = {
  id: "os-availability",
  intro: "Watch a 99.9% target become 43.2 minutes a month, then bring deleted invoices back from the log and time the restore.",
  metrics: [
    { id: "budget", label: "Budget" },
    { id: "point", label: "Can restore to" },
    { id: "rto", label: "Restore time" },
  ],
  // Wide: the live system along the back (App server, Primary, Standby in zone B), the recovery along the front
  // (Restored copy beside Backups), with the archive strip lying under Backups. Phone: App server; Primary beside
  // Restored copy; Standby beside Backups, with the strip under that last row. No part stands left of lane 0, and
  // the recovery pair shares lane 2, so a phone row stays two lanes wide.
  nodes: [
    { id: "web", role: "web", label: "App server", detail: "the monolith", at: [0, 0] },
    { id: "primary", role: "database", label: "Primary", detail: "zone A", at: [1, 0] },
    { id: "standby", role: "database", label: "Standby", detail: "zone B, in sync", at: [2, 0], appear: 3, opts: { replica: true } },
    { id: "backups", role: "storage", label: "Backups", detail: "nightly", at: [2, 2.2], appear: 1 },
    { id: "restore", role: "database", label: "Restored copy", detail: "separate instance", at: [1, 2.2], appear: 4 },
  ],
  links: [
    { from: "web", to: "primary" },
    { from: "primary", to: "standby" },
    { from: "primary", to: "backups" },
    { from: "backups", to: "restore" },
  ],
  // The 00:00 backup sits in its own closed segment; the archived log follows it, one record per change.
  logs: [{ id: "wal", node: "backups", side: "below", appear: 1 }],
  steps: [
    {
      title: "99.9% leaves 43.2 minutes a month",
      short: "Downtime budget",
      text: "The App server sends every request to one Primary in zone A. A 30-day month has 43,200 minutes, so 99.9% allows 43.2 minutes down. At 99.99% only 4.32 remain, too few for a paged person: failover must be automated.",
      facts: [["99%", "432 min"], ["99.9%", "43.2 min"], ["99.99%", "4.32 min"]],
      metrics: { budget: "43.2 min" },
      changes: ["+ Target 99.9%", "~ 43.2 minutes down a month"],
      events: [
        { type: "stream", every: 420, routes: [{ path: ["web", "primary"] }] },
        { type: "state", nodes: ["web", "primary"], light: "on" },
        { type: "note", node: "web", text: "43.2 min down a month" },
      ],
    },
    {
      title: "Nightly backups lose up to 24 hours",
      short: "Nightly backup",
      text: "At 00:00 a nightly backup copies Primary to Backups. RPO is how much recent data you can afford to lose, measured in time. Nightly backups alone mean an RPO of up to 24 hours.",
      facts: [["RPO", "data you can lose"], ["Nightly RPO", "up to 24 h"]],
      metrics: { point: "00:00" },
      changes: ["+ Backups, nightly", "+ 00:00 backup", "~ RPO up to 24 h"],
      events: [
        { type: "show", nodes: ["backups"] },
        { type: "append", log: "wal", from: "primary", records: [{ text: "00:00" }] },
        { type: "roll", log: "wal" },
        { type: "state", node: "backups", light: "on", with: true },
        { type: "stream", every: 520, routes: [{ path: ["web", "primary"] }] },
        { type: "note", node: "primary", text: "RPO up to 24 h", with: true },
      ],
    },
    {
      title: "Archive the log as it is written",
      short: "Log archive",
      text: "Primary now also archives its write-ahead log to Backups as it writes: the 09:30 INSERT, the 11:05 UPDATE, the 13:58 UPDATE. The 00:00 backup plus every change since allows point-in-time recovery: a restore can stop at any point.",
      facts: [["09:30", "INSERT"], ["11:05", "UPDATE"], ["13:58", "UPDATE"]],
      metrics: { point: "any point" },
      changes: ["+ Write-ahead log archived", "+ 3 changes since 00:00", "~ Restore to any point"],
      events: [
        { type: "state", node: "backups", label: "Backups + WAL", detail: "nightly + log" },
        { type: "stream", every: 520, routes: [{ path: ["web", "primary"] }], with: true },
        { type: "append", log: "wal", from: "primary", records: [{ text: "09:30" }] },
        // the next two changes ride one message, so the step keeps one cable trip short of three
        { type: "append", log: "wal", from: "primary", records: [{ text: "11:05" }, { text: "13:58" }], gap: 120 },
        { type: "state", node: "backups", light: "work" },
      ],
    },
    {
      title: "A bad DELETE reaches the standby too",
      short: "Not a backup",
      text: "A Standby in zone B follows Primary in sync. At 14:00 a faulty script deletes a customer’s invoices: Primary applies the DELETE, Standby copies it at once, and the archive records it. A replica is not a backup.",
      facts: [["14:00", "DELETE invoices"], ["Standby", "in sync, deletes too"]],
      changes: ["+ Standby in zone B", "− Invoices deleted at 14:00", "~ The DELETE reaches Standby"],
      events: [
        { type: "show", nodes: ["standby"] },
        { type: "state", node: "standby", light: "on", with: true },
        { type: "packet", path: ["web", "primary"], label: "DELETE", kind: "hot" },
        { type: "state", node: "primary", light: "hot", tone: "hot" },
        { type: "packet", path: ["primary", "standby"], label: "DELETE", kind: "hot", with: true },
        { type: "append", log: "wal", from: "primary", records: [{ text: "14:00", tone: "hot" }], with: true },
        { type: "state", node: "standby", light: "hot", tone: "hot" },
        { type: "note", node: "primary", text: "invoices gone", tone: "hot", with: true },
        { type: "note", node: "standby", text: "deleted too", tone: "hot", with: true },
      ],
    },
    {
      title: "Restore to just before 14:00",
      short: "Point in time",
      text: "Point-in-time recovery starts a separate Restored copy from the 00:00 backup, replays the archive through 13:58 and stops at the line before the 14:00 DELETE. The invoices are back on the copy, and their rows can be copied back.",
      focus: ["backups", "restore"],
      // framed with the App server, so a phone doesn't push it just past the top and leave its faded tag under the chips
      frame: ["web", "primary", "standby", "backups", "restore"],
      facts: [["Start from", "00:00 backup"], ["Replay", "09:30 to 13:58"], ["Stop before", "14:00 DELETE"]],
      changes: ["+ Restored copy, separate instance", "+ Log replayed through 13:58", "~ Invoices back on the copy"],
      events: [
        { type: "show", nodes: ["restore"] },
        { type: "state", node: "restore", light: "on", with: true },
        { type: "cursor", log: "wal", id: "restore", at: 4, line: true, label: "restore to", with: true },
        { type: "read", log: "wal", at: 0, to: "restore", label: "00:00 backup", with: true },
        { type: "read", log: "wal", at: 1, to: "restore", gap: 0 },
        { type: "read", log: "wal", at: 2, to: "restore", gap: 0 },
        { type: "read", log: "wal", at: 3, to: "restore", gap: 0 },
        { type: "state", node: "restore", light: "work", gap: 120 },
        { type: "note", node: "restore", text: "invoices back", tone: "work", with: true },
      ],
    },
    {
      title: "Time it: 83 minutes before replay",
      short: "Timed restore",
      text: "Until you restore a backup, you don’t know whether it works or how long it takes. RTO is how long you can take to come back: loading 500 GB at 100 MB/s takes about 83 minutes before any log replay, nearly twice the 43.2-minute budget.",
      focus: ["backups", "restore"],
      facts: [["500 GB at 100 MB/s", "5,000 s"], ["RTO", "≈ 83 min + replay"], ["99.9% budget", "43.2 min"]],
      metrics: { rto: { n: 83, unit: " min", tone: "hot" } },
      changes: ["+ Restore timed", "~ 83 minutes, nearly twice the budget"],
      events: [
        { type: "state", node: "restore", detail: "500 GB at 100 MB/s", light: "work" },
        { type: "stream", every: 260, routes: [{ path: ["backups", "restore"], kind: "work" }], with: true },
        { type: "pause", ms: 900 },
        { type: "note", node: "restore", text: "≈ 83 min", tone: "hot" },
      ],
    },
    {
      title: "A second zone before a second region",
      short: "Zone first",
      text: "Multi-region is often not the first step: a bad deploy or an expired certificate can reach both regions, and a second region usually replicates asynchronously, so failover can lose recent writes. Start with tested restores, safe deploys and this Standby in zone B.",
      facts: [["First", "restores, deploys, zone B"], ["Region 2 if", "contract, law, latency"]],
      changes: ["− Restored copy", "~ Invoices copied back to Primary", "+ Restores tested on a schedule", "~ Standby in zone B first"],
      events: [
        { type: "hide", nodes: ["restore"] },
        { type: "state", nodes: ["web", "primary"], light: "on", tone: "", with: true },
        { type: "state", node: "standby", light: "work", tone: "", with: true },
        { type: "state", node: "backups", detail: "restores tested", with: true },
        { type: "cursor", log: "wal", id: "restore", at: null, with: true },
        { type: "stream", every: 420, routes: [{ path: ["web", "primary", "standby"] }] },
      ],
    },
  ],
};
