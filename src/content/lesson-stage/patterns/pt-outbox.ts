import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Stop writing to two places": the dual write fails both ways (order 810 commits and its event is never sent;
// billing charges for order 811, whose commit then fails), then order 812 and outbox row 5041 commit in one
// transaction. The Relay publishes 5041, the broker acknowledges, Billing charges 812, and the Relay dies before
// marking the row; on restart it publishes 5041 again and Billing skips it by event ID (published twice, billed once).
// Then the costs (polling, delay, pruning; the order ID as key) and the late commit: 813 takes 5042 but commits after
// 814's 5043, so a poller that tracks the highest ID seen skips it.
export const ptOutboxStage: StageScene = {
  id: "pt-outbox",
  intro: "Watch an order and its event part ways under a dual write, then commit together through an outbox.",
  metrics: [
    { id: "unsent", label: "Unsent rows" },
    { id: "published", label: "5041 published" },
    { id: "billed", label: "812 billed" },
  ],
  // The outbox table lies to the Database's right, so the tiers after it keep that lane free: the Relay stands in front
  // of the strip (as st-log's producer does) and the broker and Billing go out along lane 1.8. The Database stands a
  // little back (lane -0.4) so the Relay's note and the row it reads keep clear of the Database's tag. On a phone the
  // Database and the Relay share a row with the strip under it, and the broker and Billing take a row each. No step
  // sets `frame`: focus frames a phone, and the wide camera keeps every part in view.
  nodes: [
    { id: "svc", role: "web", label: "Order service", detail: "saves orders", at: [-0.2, 0] },
    { id: "db", role: "database", label: "Database", detail: "orders", at: [1, -0.4] },
    { id: "relay", role: "worker", label: "Relay", detail: "publishes unsent", at: [1, 1.8], appear: 2 },
    { id: "broker", role: "broker", label: "Broker", detail: "orders topic", at: [2.6, 1.8], opts: { count: 3, items: 2 } },
    { id: "billing", role: "web", label: "Billing", detail: "charges orders", at: [3.6, 1.8] },
  ],
  links: [
    { from: "svc", to: "db" },
    { from: "svc", to: "broker", unless: "relay" },
    { from: "db", to: "relay" },
    { from: "relay", to: "broker" },
    { from: "broker", to: "billing" },
  ],
  logs: [{ id: "outbox", node: "db", label: "Outbox table", start: 5041, appear: 2 }],
  steps: [
    {
      title: "Commit, then crash: the event is lost",
      short: "Commit, crash",
      text: "The Order service saves an order and publishes an OrderPlaced event: two writes with no transaction across them. Order 810 commits, then the service crashes before publishing. The order exists, but Billing never hears about it.",
      facts: [["Order 810", "saved"], ["Its event", "never sent"]],
      changes: ["+ Order 810 committed", "− Order service crashes", "− OrderPlaced 810 never sent"],
      events: [
        { type: "packet", path: ["svc", "db"], label: "INSERT order 810" },
        { type: "state", node: "db", light: "work" },
        { type: "note", node: "db", text: "810 saved", tone: "work", with: true },
        { type: "state", node: "svc", light: "hot", tone: "hot", down: true },
        { type: "note", node: "svc", text: "crash before publish", tone: "hot", with: true },
        { type: "note", node: "billing", text: "never hears of 810" },
      ],
    },
    {
      title: "Publish, then fail: Billing charges anyway",
      short: "Publish, fail",
      text: "Publish first instead. Billing charges for order 811, then the commit fails, so order 811 doesn’t exist. A try/catch doesn’t help: a crash skips the catch, and a publish timeout doesn’t say whether the broker got the message.",
      facts: [["Billing", "charged 811"], ["Order 811", "doesn’t exist"]],
      changes: ["~ Order service back up", "+ OrderPlaced 811 published", "− Order 811 commit fails"],
      events: [
        { type: "state", node: "svc", light: "on", tone: "", down: false },
        { type: "state", node: "db", light: "idle", with: true },
        { type: "packet", path: ["svc", "broker", "billing"], label: "OrderPlaced 811" },
        { type: "state", node: "billing", light: "hot", tone: "hot" },
        { type: "note", node: "billing", text: "charges 811", tone: "hot", with: true },
        { type: "packet", path: ["svc", "db"], label: "INSERT order 811" },
        { type: "note", node: "db", text: "commit fails", tone: "hot" },
      ],
    },
    {
      title: "Order and outbox row commit together",
      short: "Outbox row",
      text: "In one transaction, the Order service inserts order 812 and an outbox row holding event ID 5041, the order ID and a payload. Either both commit or neither does. The direct publish is gone: a separate Relay publishes unsent rows.",
      focus: ["svc", "db", "relay"],
      facts: [["Event ID", "5041"], ["Row holds", "event ID, order, payload"]],
      metrics: { unsent: 1, published: { n: 0, unit: "×" }, billed: { n: 0, unit: "×" } },
      changes: ["+ Outbox table", "+ Order 812 and row 5041, one commit", "+ Relay", "− Direct publish"],
      events: [
        { type: "state", nodes: ["svc", "billing"], light: "idle", tone: "" },
        { type: "packet", path: ["svc", "db"], label: "order 812 + outbox row" },
        { type: "state", node: "db", light: "work", detail: "orders + outbox" },
        { type: "append", log: "outbox", records: [{ text: "812 unsent", key: "812" }], with: true },
        { type: "note", node: "db", text: "one commit", tone: "work", with: true },
      ],
    },
    {
      title: "The Relay publishes, then dies",
      short: "Relay dies",
      text: "The Relay reads unsent row 5041 and publishes OrderPlaced for order 812. The broker acknowledges, and Billing charges 812. Then the Relay dies before marking the row sent, so 5041 is still unsent.",
      focus: ["db", "relay", "broker", "billing"],
      metrics: { published: { n: 1, unit: "×" }, billed: { n: 1, unit: "×" } },
      changes: ["+ OrderPlaced 812 published", "+ Billing charges 812", "− Relay dies before marking 5041"],
      events: [
        { type: "state", node: "db", light: "idle" },
        { type: "state", node: "relay", light: "on", with: true },
        { type: "read", log: "outbox", at: 5041, to: "relay", label: "row 5041" },
        { type: "packet", path: ["relay", "broker"], label: "OrderPlaced 812" },
        { type: "packet", path: ["broker", "billing"], label: "OrderPlaced 812" },
        { type: "packet", path: ["broker", "relay"], label: "ack", kind: "response", with: true },
        { type: "state", node: "billing", light: "work" },
        { type: "note", node: "billing", text: "charged 812", tone: "work", with: true },
        { type: "state", node: "relay", light: "hot", tone: "hot", down: true },
        { type: "note", node: "relay", text: "died before marking", tone: "hot", with: true },
      ],
    },
    {
      title: "It publishes again, and Billing dedupes",
      short: "Billing dedupes",
      text: "The Relay restarts, finds row 5041 still unsent and publishes it again. Billing has already seen event 5041 and skips it, so order 812 is charged once. The Relay marks 5041 sent. Delivery is at least once, and nothing committed is lost.",
      focus: ["db", "relay", "broker", "billing"],
      facts: [["Delivery", "at least once"], ["Billing", "dedupes by event ID"]],
      metrics: { unsent: 0, published: { n: 2, unit: "×" }, billed: { n: 1, unit: "×" } },
      changes: ["~ Relay back up", "+ 5041 published again", "~ Billing skips 5041", "~ Row 5041 marked sent"],
      events: [
        { type: "state", node: "relay", light: "on", tone: "", down: false },
        { type: "state", node: "billing", light: "idle", detail: "dedupes by event ID", with: true },
        { type: "read", log: "outbox", at: 5041, to: "relay", label: "row 5041" },
        { type: "packet", path: ["relay", "broker"], label: "5041 again" },
        { type: "packet", path: ["broker", "billing"], label: "5041 again" },
        { type: "packet", path: ["broker", "relay"], label: "ack", kind: "response", with: true },
        { type: "state", node: "billing", light: "work" },
        { type: "note", node: "billing", text: "5041 seen: skip", tone: "work", with: true },
        { type: "packet", path: ["relay", "db"], label: "mark 5041 sent", with: true },
        { type: "record", log: "outbox", at: 5041, text: "812 sent", tone: "quiet" },
      ],
    },
    {
      title: "A Relay to run and a table to prune",
      short: "The costs",
      text: "The costs: a Relay to run, polling that loads the Database, and a delay of up to one polling interval. Sent rows pile up, so the table needs pruning. Publishing with the order ID as the key keeps each order’s events in sequence.",
      focus: ["db", "relay", "broker"],
      facts: [["Delay", "up to one poll"], ["Prune", "sent rows"], ["Broker key", "order ID"]],
      changes: ["+ Polling the Database", "− Sent row 5041 pruned", "~ Events keyed by order ID"],
      events: [
        { type: "state", nodes: ["relay", "billing"], light: "idle" },
        { type: "packet", path: ["relay", "db"], label: "SELECT unsent", kind: "quiet" },
        { type: "pause", ms: 500 },
        { type: "packet", path: ["relay", "db"], label: "SELECT unsent", kind: "quiet" },
        { type: "note", node: "relay", text: "polls on a timer", with: true },
        { type: "record", log: "outbox", at: 5041, tomb: true },
        { type: "compact", log: "outbox" },
        { type: "note", node: "db", text: "sent rows pruned", with: true },
        { type: "state", node: "broker", opts: { mark: 1 } },
        { type: "note", node: "broker", text: "key: order ID", with: true },
      ],
    },
    {
      title: "Poll by status, not by highest ID",
      short: "Late commit",
      text: "IDs are assigned before commit. Order 813 takes 5042 but commits after 814’s row, 5043. A Relay that polls only for IDs above the highest it has seen publishes 5043, moves past it and never sees 5042. Select by unsent status instead.",
      focus: ["db", "relay"],
      facts: [["Poll by", "unsent status"], ["Not by", "highest ID seen"]],
      metrics: { unsent: { n: 1, tone: "hot" } },
      changes: ["+ 5042 for 813, still in its transaction", "+ 5043 for 814, published", "− 5042 commits late and is skipped"],
      events: [
        // Both rows land in one append (5042 still in its transaction, 5043 committed), which keeps the step near six
        // seconds. "814 sent" and the change line carry the publish of 5043: once the strip is three records wide, a
        // phone routes the Relay's cable to the Broker round the strip and off the screen's right edge.
        {
          type: "append", log: "outbox", records: [
            { text: "813 in txn", key: "813", tone: "quiet" },
            { text: "814 unsent", key: "814" },
          ],
        },
        { type: "read", log: "outbox", at: 5043, to: "relay", label: "row 5043" },
        { type: "record", log: "outbox", at: 5043, text: "814 sent", tone: "quiet" },
        { type: "cursor", log: "outbox", id: "relay", at: "end", line: true, label: "max seen", with: true },
        { type: "record", log: "outbox", at: 5042, text: "813 unsent", tone: "hot" },
        { type: "packet", path: ["relay", "db"], label: "SELECT id > 5043", kind: "quiet" },
        { type: "state", node: "relay", light: "hot", tone: "hot" },
        { type: "note", node: "relay", text: "skips 5042", tone: "hot", with: true },
      ],
    },
  ],
};
