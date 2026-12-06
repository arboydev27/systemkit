import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Fan out to a small group": Ana posts message 1077 to a group of 250; the Chat service checks she is a member
// and stores one canonical copy, and the Group fanout puts 249 refs in inboxes (Ben's and 248 more). A repeated fanout
// adds nothing (unique key: message + member). Then a 100,000-member channel at 10 posts a minute needs about 16,700
// inbox writes a second; pushing only to the 2% active needs about 330 a second while the rest pull, and pull makes
// every open a read that works out unread counts.
export const chatGroupsStage: StageScene = {
  id: "chat-groups",
  intro: "Watch one group message get stored once and fanned out to 249 inboxes, then see why a 100,000-member channel needs another plan.",
  metrics: [
    { id: "copies", label: "Stored copies" },
    { id: "work", label: "Fanout work" },
  ],
  // A whole tier per hop, so a phone gets a column of full rows and every cable keeps one route while a step plays:
  // Ana's phone | Chat service | Message history | Group fanout | Ben's inbox beside 248 more inboxes (1.4 lanes
  // apart, which a 390 phone holds at full size). Message history sits left and the fanout right, so on a wide screen
  // the cable between them runs straight down the floor's axis and the scene reads as a gentle zigzag. They aren't
  // siblings: a cable between two parts in one phone row has to climb round them. Channel members sit in Message
  // history's lane, so on a phone the pull cable runs straight up, clear of the fanout and its tag; their tier is pushed
  // out a little so on a wide screen the fanout's note clears their tag. The fanout's rates are notes, not load pills.
  // Steps 4–6 focus the three parts the load runs through, so a phone frames them. The plan's last step is split in
  // two: push to the active few, then pull's own cost, with the control.
  nodes: [
    { id: "ana", role: "phone", label: "Ana’s phone", detail: "group member", at: [0, 0] },
    { id: "chat", role: "web", label: "Chat service", detail: "checks membership", at: [1, 0] },
    { id: "history", role: "database", label: "Message history", detail: "1 canonical copy", at: [2, -0.6] },
    { id: "fanout", role: "fanout", label: "Group fanout", detail: "a ref per member", at: [3, 0.5], appear: 1, opts: { count: 3 } },
    { id: "inboxBen", role: "mailbox", label: "Ben’s inbox", detail: "refs to read", at: [4, -0.7], appear: 1, opts: { items: 0 } },
    { id: "inboxRest", role: "mailbox", label: "248 more inboxes", detail: "rest of the group", at: [4, 0.7], appear: 1, opts: { items: 0 } },
    { id: "members", role: "crowd", label: "Channel members", detail: "100,000", at: [4.35, -0.6], appear: 3 },
  ],
  links: [
    { from: "ana", to: "chat" },
    { from: "chat", to: "history" },
    { from: "history", to: "fanout" },
    { from: "fanout", to: "inboxBen" },
    { from: "fanout", to: "inboxRest" },
    { from: "fanout", to: "members" },
    // the pull cable draws in with pull, a step after the members arrive
    { from: "members", to: "history", appear: 4 },
  ],
  steps: [
    {
      title: "Check membership, then store one message",
      short: "Store once",
      text: "Ana posts to a group of 250. The Chat service checks that she is a current member, gives the message the group’s next sequence and stores it once in Message history: message 1077, the single authoritative record.",
      facts: [["Group", "250 members"], ["Message", "1077"], ["Order", "group sequence"]],
      metrics: { copies: 1, work: 0 },
      changes: ["+ Message 1077 posted", "~ Ana’s membership checked", "+ 1 canonical copy stored"],
      events: [
        { type: "state", node: "ana", light: "on" },
        { type: "packet", path: ["ana", "chat"], label: "post to group" },
        { type: "state", node: "chat", light: "on" },
        { type: "note", node: "chat", text: "Ana is a member", with: true },
        { type: "packet", path: ["chat", "history"], label: "store 1077" },
        { type: "state", node: "history", light: "work" },
        { type: "note", node: "history", text: "canonical message 1077", tone: "work", with: true },
      ],
    },
    {
      title: "Fanout writes one reference per member",
      short: "Fan out refs",
      text: "A fanout job puts a reference to 1077 in each recipient’s inbox: Ben’s and 248 more, 249 in all. These are delivery entries, not copies of the message, and each member reads one simple list.",
      focus: ["history", "fanout", "inboxBen", "inboxRest"],
      metrics: { work: { n: 249, unit: " refs" } },
      changes: ["+ Group fanout", "+ 249 refs: Ben + 248 more", "~ Still 1 stored copy"],
      events: [
        { type: "state", nodes: ["ana", "chat"], light: "idle" },
        { type: "packet", path: ["history", "fanout"], label: "fan out" },
        { type: "state", node: "fanout", light: "on" },
        { type: "packet", path: ["fanout", "inboxBen"], label: "ref 1077", kind: "work" },
        { type: "packet", path: ["fanout", "inboxRest"], label: "248 refs", kind: "work", with: true },
        { type: "state", node: "inboxBen", light: "work", detail: "ref 1077", opts: { items: 1 } },
        { type: "state", node: "inboxRest", light: "work", detail: "248 refs", opts: { items: 4 }, with: true },
        { type: "note", node: "history", text: "1 copy, 249 refs", with: true },
      ],
    },
    {
      title: "A repeated fanout adds no second entry",
      short: "Retry, no repeat",
      text: "A retried job runs the fanout for 1077 again. Each inbox entry has a unique key, message plus member, so Ben’s inbox skips the repeat. He still has one ref, and Message history still holds one copy.",
      // 248 more inboxes stays in focus (idle) so a phone frames step 2's four parts again and keeps the inboxes' row whole
      focus: ["history", "fanout", "inboxBen", "inboxRest"],
      facts: [["Unique key", "message + member"]],
      changes: ["+ Fanout for 1077 repeated", "~ Ben’s inbox skips it", "~ Still 249 refs, 1 copy"],
      events: [
        { type: "state", node: "inboxRest", light: "idle" },
        // one message over both hops: under reduced motion it rests on the long fanout → inbox cable, not under a tag
        { type: "packet", path: ["history", "fanout", "inboxBen"], label: "ref 1077 again" },
        { type: "note", node: "inboxBen", text: "1077 + Ben exists" },
        { type: "note", node: "history", text: "still one copy", tone: "work", with: true },
      ],
    },
    {
      title: "A huge channel turns posts into a flood",
      short: "Big channel",
      text: "Now take a 100,000-member channel posting 10 messages a minute. Writing an inbox entry for every member needs about 16,700 writes a second, and nearly all of them are for people who are not looking.",
      focus: ["history", "fanout", "members"],
      facts: [["Members", "100,000"], ["Posts", "10 a minute"], ["Inbox writes", "about 16,700/s"]],
      metrics: { work: { n: 16700, unit: "/s", tone: "hot" } },
      changes: ["− Group inboxes", "+ 100,000 channel members", "~ 16,700 inbox writes/s"],
      events: [
        { type: "hide", nodes: ["inboxBen", "inboxRest"] },
        { type: "show", nodes: ["members"] },
        { type: "state", node: "ana", light: "on", detail: "posts in a channel" },
        { type: "state", node: "chat", light: "on", with: true },
        { type: "state", node: "fanout", light: "hot", tone: "hot", opts: { count: 6 }, with: true },
        { type: "stream", every: 200, routes: [{ path: ["ana", "chat", "history"], w: 1 }, { path: ["history", "fanout", "members"], w: 5, kind: "hot" }] },
        { type: "note", node: "fanout", text: "16,700 writes/s", tone: "hot", with: true },
        { type: "note", node: "members", text: "few are looking", with: true },
      ],
    },
    {
      title: "Push to the active few, let the rest pull",
      short: "Push and pull",
      text: "If 2% of the members are active, pushing only to them needs about 330 a second. The rest pull from the channel when they open it. Discord, for example, stores messages per channel rather than per user.",
      focus: ["history", "fanout", "members"],
      facts: [["Active", "2%"], ["Pushes", "about 330/s"], ["Everyone else", "pulls on open"]],
      metrics: { work: { n: 330, unit: "/s" } },
      changes: ["~ Push to the 2% active", "~ 330 pushes/s", "+ The rest pull on open"],
      events: [
        { type: "state", node: "fanout", light: "work", tone: "", detail: "pushes to the active", opts: { count: 3 } },
        { type: "state", node: "members", detail: "2% active", with: true },
        { type: "state", node: "history", detail: "stored per channel", with: true },
        { type: "stream", every: 260, routes: [{ path: ["ana", "chat", "history"], w: 1 }, { path: ["history", "fanout", "members"], w: 2, kind: "work" }, { path: ["members", "history"], w: 3, kind: "quiet" }] },
        { type: "note", node: "fanout", text: "330 pushes/s", tone: "work", with: true },
        { type: "note", node: "members", text: "the rest pull on open", with: true },
      ],
    },
    {
      title: "Pull trades inbox writes for reads on open",
      short: "Choose delivery",
      text: "Pull has its own cost: each open reads the channel and works out the member’s unread count. Switch to writing every inbox: opens stay simple, but writes return to 16,700 a second. The threshold depends on active readership, group size and latency goals.",
      focus: ["history", "fanout", "members"],
      facts: [["Pull", "a read per open"], ["Every inbox", "16,700 writes/s"], ["Threshold", "readers, size, latency"]],
      changes: ["~ Pull: a read per open", "+ Unread count per member", "~ Every inbox: 16,700 writes/s"],
      events: [],
      control: {
        label: "Delivery",
        options: [
          {
            label: "Push 2%, rest pull",
            metrics: { work: { n: 330, unit: "/s" } },
            events: [
              { type: "state", node: "fanout", light: "work", tone: "", detail: "pushes to the active", opts: { count: 3 } },
              { type: "state", node: "members", detail: "2% active", with: true },
              { type: "state", node: "history", light: "work", with: true },
              { type: "stream", every: 260, routes: [{ path: ["ana", "chat", "history"], w: 1 }, { path: ["history", "fanout", "members"], w: 2, kind: "work" }, { path: ["members", "history"], w: 3, kind: "quiet" }] },
              { type: "note", node: "fanout", text: "330 pushes/s", tone: "work", with: true },
              { type: "note", node: "members", text: "each open: unread count", with: true },
              { type: "note", node: "history", text: "a read per open", with: true },
            ],
          },
          {
            label: "Write every inbox",
            metrics: { work: { n: 16700, unit: "/s", tone: "hot" } },
            events: [
              { type: "state", node: "fanout", light: "hot", tone: "hot", detail: "a ref per member", opts: { count: 6 } },
              { type: "state", node: "members", detail: "100,000", with: true },
              { type: "state", node: "history", light: "on", detail: "1 canonical copy", with: true },
              { type: "stream", every: 200, routes: [{ path: ["ana", "chat", "history"], w: 1 }, { path: ["history", "fanout", "members"], w: 5, kind: "hot" }] },
              { type: "note", node: "fanout", text: "16,700 writes/s", tone: "hot", with: true },
              { type: "note", node: "members", text: "opens read own inbox", with: true },
            ],
          },
        ],
      },
    },
  ],
};
