import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Follow one message end to end": Ana's phone sends "lunch?" with key k-71; it is stored as message 1042 at
// position 88, the acknowledgement is lost in a dead zone, and the retry returns 1042 without a second row (1 stored
// copy). Ben's laptop gets a live push, his asleep phone a nudge from the Push provider, then it fetches after 87.
// Then accepted, delivered and read as three receipts, and the cost: a lookup per send, keys kept a few days, one
// unique index on conversation and key.
export const chatDeliveryStage: StageScene = {
  id: "chat-delivery",
  intro: "Watch Ana’s “lunch?” get through a lost acknowledgement and a retry, then reach Ben’s laptop and his sleeping phone.",
  metrics: [
    { id: "sent", label: "Ana sees" },
    { id: "copies", label: "Stored copies" },
    { id: "devices", label: "Devices have it" },
  ],
  // A loop on the floor: the write path (Ana's phone → Chat service → Message history) along lane −1.1, delivery back
  // along lane 1.1 (Delivery worker → Push provider → Ben's phone), and the phone's fetch up the diagonal to the Chat
  // service. Ben's laptop ends the top row, past Message history: beyond the worker, or between the rows, its tag met
  // the worker's note. Lanes ±1.1 leave a wide screen's delivery-row notes clear of the write path's tags, and keep a
  // phone's two columns close enough to frame side by side. Phone rows: Ana's phone, Ben's phone | Chat service, Push
  // provider | Message history, Delivery worker | Ben's laptop. Ben's devices arrive with the worker, the phone dimmed
  // and asleep, before it is woken. The live push and the nudge leave Message history out of focus: with it in, its
  // link to the worker widens a phone's frame to all four rows. `frame` frames a wide screen too, so no step sets it.
  // The Chat service's and Push provider's details are shorter than the plan's, so the tags in a wide row keep apart.
  // No gateway or route directory is drawn: the worker's note and the laptop's detail carry them (plan, deviation 2).
  // The plan's last step is split in two: the three receipts, then the cost.
  nodes: [
    { id: "ana", role: "phone", label: "Ana's phone", detail: "sender", at: [0, -1.1] },
    { id: "benPhone", role: "phone", label: "Ben's phone", detail: "asleep", at: [0, 1.1], appear: 3 },
    { id: "chat", role: "web", label: "Chat service", detail: "assigns IDs", at: [1, -1.1] },
    { id: "push", role: "sender", label: "Push provider", detail: "wakes phones", at: [1, 1.1], appear: 4 },
    { id: "history", role: "database", label: "Message history", detail: "durable, by position", at: [2, -1.1] },
    { id: "worker", role: "worker", label: "Delivery worker", detail: "checks live routes", at: [2, 1.1], appear: 3 },
    { id: "benLaptop", role: "client", label: "Ben's laptop", detail: "on a gateway", at: [3, -1.1], appear: 3 },
  ],
  links: [
    { from: "ana", to: "chat" },
    { from: "chat", to: "history" },
    { from: "history", to: "worker" },
    { from: "worker", to: "benLaptop" },
    { from: "worker", to: "push" },
    { from: "push", to: "benPhone" },
    { from: "benPhone", to: "chat" },
  ],
  steps: [
    {
      title: "The send carries its own retry key",
      short: "Send with key",
      text: "Ana’s phone sends “lunch?” with the conversation ID and k-71, an idempotency key it made for this one send. A retry will carry the same key. The Chat service first checks that Ana is a member of the conversation.",
      facts: [["Key", "k-71"], ["Text", "lunch?"]],
      metrics: { sent: "sending", copies: 0, devices: { n: 0, unit: " of 2" } },
      changes: ["+ “lunch?” sent with key k-71", "~ Membership checked"],
      events: [
        { type: "state", node: "ana", light: "on", detail: "sending k-71" },
        { type: "packet", path: ["ana", "chat"], label: "k-71: lunch?" },
        { type: "state", node: "chat", light: "on" },
        { type: "note", node: "chat", text: "Ana is a member", with: true },
        { type: "note", node: "ana", text: "key k-71: one send", with: true },
      ],
    },
    {
      title: "Store first, then acknowledge",
      short: "Store, then ack",
      text: "The Chat service assigns message 1042 at position 88 and stores it in Message history. Only then does it acknowledge, so “sent” will mean stored. But the acknowledgement is lost in a dead zone, and Ana’s phone can’t tell whether the send was stored.",
      focus: ["ana", "chat", "history"],
      metrics: { sent: "no ack", copies: 1 },
      changes: ["+ Message 1042 at position 88", "+ 1 stored copy", "− Acknowledgement lost"],
      events: [
        { type: "packet", path: ["chat", "history"], label: "store 1042 · pos 88" },
        { type: "state", node: "history", light: "work" },
        { type: "note", node: "history", text: "message 1042, position 88", tone: "work", with: true },
        { type: "packet", path: ["chat", "ana"], label: "accepted: 1042", kind: "hot", lost: true },
        { type: "state", node: "ana", detail: "no ack" },
        { type: "note", node: "ana", text: "no ack: stored or not?", tone: "hot", with: true },
      ],
    },
    {
      title: "The retry finds the stored message",
      short: "Retry, same key",
      text: "Ana’s phone retries with the same key, k-71. The Chat service looks the key up, finds message 1042 and returns it without writing another row. Ana’s phone now shows “sent”, and Message history still holds one copy.",
      focus: ["ana", "chat", "history"],
      metrics: { sent: "sent" },
      changes: ["+ Retry with k-71", "~ Key found: same 1042 returned", "~ Still 1 stored copy"],
      events: [
        { type: "packet", path: ["ana", "chat"], label: "k-71 again" },
        { type: "packet", path: ["chat", "history"], label: "find k-71", gap: 200 },
        // the lookup's answer is a note, not a reply: under reduced motion two messages on this short hop overlap
        { type: "note", node: "history", text: "found 1042: no new row" },
        { type: "packet", path: ["chat", "ana"], label: "accepted: 1042", kind: "response", gap: 200 },
        { type: "state", node: "ana", light: "work", detail: "shows sent" },
        { type: "note", node: "ana", text: "sent: message 1042", tone: "work", with: true },
      ],
    },
    {
      title: "A connected device gets a live push",
      short: "Live push",
      text: "The Delivery worker takes message 1042 and checks each of Ben’s devices for a live route. His laptop is connected to a gateway, so “lunch?” goes to it at once. His phone is asleep, with no live route.",
      focus: ["worker", "benLaptop"],
      metrics: { devices: { n: 1, unit: " of 2" } },
      changes: ["+ Delivery worker", "+ “lunch?” live on Ben’s laptop", "~ Ben’s phone asleep"],
      events: [
        { type: "state", nodes: ["ana", "chat"], light: "idle" },
        { type: "packet", path: ["history", "worker"], label: "deliver 1042" },
        { type: "state", node: "worker", light: "on" },
        { type: "note", node: "worker", text: "phone asleep", with: true },
        { type: "packet", path: ["worker", "benLaptop"], label: "lunch?", kind: "work" },
        { type: "state", node: "benLaptop", light: "work", detail: "has 1042" },
        { type: "note", node: "benLaptop", text: "live: lunch?", tone: "work", with: true },
      ],
    },
    {
      title: "A sleeping phone gets only a nudge",
      short: "Wake-up nudge",
      text: "Ben’s phone is asleep, so the Delivery worker asks the Push provider to wake it. A notification is only a hint: Apple’s APNs keeps just the latest per app for an offline device, so earlier ones can vanish.",
      focus: ["worker", "push", "benPhone"],
      changes: ["+ Push provider", "+ Notification wakes Ben’s phone", "~ Push is a hint"],
      events: [
        { type: "packet", path: ["worker", "push"], label: "wake phone" },
        // short note and pills: under reduced motion a wide screen rests both pills beside the note. The detail keeps
        // the APNs point there; a phone shows the note only
        { type: "state", node: "push", light: "on", detail: "may drop old ones" },
        { type: "note", node: "push", text: "only a hint", with: true },
        { type: "packet", path: ["push", "benPhone"], label: "nudge" },
        // the phone's light and card say it woke: a second note in the delivery row would meet the Push provider's
        { type: "state", node: "benPhone", light: "on", detail: "woken", opts: { items: 1 } },
      ],
    },
    {
      title: "The phone fetches what it missed",
      short: "Fetch after 87",
      text: "Woken, Ben’s phone asks the Chat service for everything after position 87. Message history, the source of truth, returns position 88: “lunch?”. Both of Ben’s devices now have message 1042.",
      focus: ["benPhone", "chat", "history"],
      metrics: { devices: { n: 2, unit: " of 2" } },
      changes: ["+ Fetch after position 87", "+ Position 88 on Ben’s phone", "~ 2 of 2 devices"],
      events: [
        { type: "state", nodes: ["worker", "push"], light: "idle" },
        { type: "state", node: "push", detail: "wakes phones" },
        { type: "packet", path: ["benPhone", "chat", "history"], label: "after 87" },
        // a detail, not a note: a note over Message history meets the resting "after 87" under reduced motion
        { type: "state", node: "history", light: "work", detail: "source of truth" },
        { type: "packet", path: ["history", "chat", "benPhone"], label: "88: lunch?", kind: "response", gap: 200 },
        { type: "state", node: "benPhone", light: "work", detail: "has 88" },
        { type: "note", node: "benPhone", text: "has 88: lunch?", tone: "work", with: true },
      ],
    },
    {
      title: "Accepted, delivered and read are different",
      short: "Three receipts",
      text: "Ana’s “sent” means accepted: message 1042 is stored with an ID, nothing more. Delivered means a device has it, as Ben’s phone now does; read means Ben has seen it. These acknowledgements may reach Ana late, or never.",
      focus: ["ana", "benPhone", "history"],
      facts: [["Accepted", "stored, with an ID"], ["Delivered", "on a device"], ["Read", "by a person"]],
      changes: ["~ “Sent” means accepted: stored", "~ Ben’s phone: delivered, unread", "~ Read: not until Ben sees it"],
      events: [
        { type: "note", node: "ana", text: "sent = accepted" },
        { type: "note", node: "benPhone", text: "delivered, unread", with: true },
        { type: "note", node: "history", text: "stored, has an ID", tone: "work", with: true },
      ],
    },
    {
      title: "Retry safety costs a lookup per send",
      short: "Cost of safety",
      text: "Safe retries have a price: the Chat service looks up the key on every send, from Ana or Ben, and keys are kept for a few days. A unique index on conversation and key in Message history covers both.",
      focus: ["ana", "benPhone", "chat", "history"],
      facts: [["Per send", "1 key lookup"], ["Keys kept", "a few days"], ["Index", "conversation + key"]],
      changes: ["+ 1 lookup per send", "~ Keys kept a few days", "+ Unique index: conversation + key"],
      events: [
        { type: "state", node: "chat", light: "on" },
        { type: "stream", every: 600, routes: [{ path: ["ana", "chat", "history"] }, { path: ["benPhone", "chat", "history"] }] },
        { type: "note", node: "chat", text: "1 lookup per send", with: true },
        { type: "note", node: "history", text: "unique index", with: true },
      ],
    },
  ],
};
