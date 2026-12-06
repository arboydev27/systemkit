import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Define the conversation": Ana's "lunch?" is accepted, seen live on Ben's laptop and found later by his phone; then 30 million daily users × 10% × 1.5 devices = 4.5 million sockets, 1.2 billion messages a day (about 14,000/s, 42,000/s at peak), 249 deliveries per full group, and a 500-person team on one server.
export const chatScopeStage: StageScene = {
  id: "chat-scope",
  intro: "Watch one message make three separate promises, then size the system that has to keep them.",
  metrics: [
    { id: "promises", label: "Promises kept" },
    { id: "sockets", label: "Open sockets" },
    { id: "peak", label: "Peak sends" },
  ],
  // A hub: Chat service in lane 0, every other part one lane off it. Wide: Ben's phone, the Gateway and Ben's laptop
  // along the top (lane −1), Ana's phone and Message history along the bottom (lane 1), so the cables to Ben's phone
  // and Message history run clear of every tag and the resting messages have room. Phone rows: Ben's phone, Ana's
  // phone | Chat service | Gateway, Message history | Ben's laptop; each cross-link spans one lane, so it stays a clean
  // diagonal at any zoom. Steps 1–4 frame all six parts and each has a note on a row-0 phone, so a phone's zoom and row
  // spacing hold still (a change would redraw the cross-links mid-step). Sizing (steps 5–7) swaps the phones for the
  // crowd above Chat service and uses notes rather than load pills.
  nodes: [
    { id: "ana", role: "phone", label: "Ana’s phone", detail: "sender", at: [0, 1] },
    { id: "users", role: "crowd", label: "30M daily users", detail: "10% online at peak", at: [0, 0], appear: 4 },
    { id: "benPhone", role: "phone", label: "Ben’s phone", detail: "offline", at: [0, -1] },
    { id: "chat", role: "web", label: "Chat service", detail: "accepts sends", at: [1, 0] },
    { id: "history", role: "database", label: "Message history", detail: "durable, by position", at: [2, 1] },
    { id: "gw", role: "socket", label: "Gateway", detail: "holds sockets", at: [2, -1], opts: { items: 1 } },
    { id: "benLaptop", role: "client", label: "Ben’s laptop", detail: "online", at: [3, -1] },
  ],
  links: [
    { from: "ana", to: "chat" },
    { from: "users", to: "chat" },
    { from: "benPhone", to: "chat" },
    { from: "chat", to: "history" },
    { from: "chat", to: "gw" },
    { from: "gw", to: "benLaptop" },
  ],
  steps: [
    {
      title: "Decide which chat you are building",
      short: "Product scope",
      text: "Ana writes to Ben, who has a laptop and a phone on one account. Assume text, one-to-one chats and groups of at most 250. Decide whether edits, attachments and end-to-end encryption ship first: WhatsApp encrypts by default, which rules out the server-side search Slack offers.",
      metrics: { promises: { n: 0, unit: " of 3" } },
      facts: [["Groups", "up to 250"], ["Devices", "several each"], ["Decide now", "edits, files, E2EE"]],
      changes: ["+ Text, 1:1, groups up to 250", "+ Several devices per account", "~ Edits, files, E2EE: decide now"],
      events: [
        { type: "state", node: "ana", light: "on" },
        { type: "state", node: "benLaptop", light: "on", with: true },
        { type: "note", node: "chat", text: "groups ≤ 250" },
        { type: "note", node: "benPhone", text: "2 devices" },
      ],
    },
    {
      title: "Acceptance: stored, then confirmed",
      short: "Send accepted",
      text: "Ana sends “lunch?”. The Chat service stores it in Message history first, then answers Ana’s phone with “accepted”. That answer is the sender’s promise: the message is durable. It doesn’t say any of Ben’s devices has it.",
      focus: ["ana", "chat", "history"],
      frame: ["ana", "benPhone", "chat", "history", "gw", "benLaptop"],
      metrics: { promises: { n: 1, unit: " of 3" } },
      changes: ["+ “lunch?” stored", "+ Ana sees “accepted”"],
      events: [
        { type: "packet", path: ["ana", "chat", "history"], label: "lunch?" },
        { type: "state", node: "chat", light: "on" },
        { type: "state", node: "history", light: "work", with: true },
        { type: "note", node: "history", text: "stored durably", tone: "work", with: true },
        { type: "packet", path: ["chat", "ana"], label: "accepted", kind: "response" },
        { type: "state", node: "ana", light: "work", detail: "sees “accepted”" },
        { type: "note", node: "ana", text: "accepted", tone: "work", with: true },
      ],
    },
    {
      title: "Live: an online device sees it quickly",
      short: "Live delivery",
      text: "Ben’s laptop is online, holding an open socket on the Gateway. The Chat service sends “lunch?” through it, and the laptop shows it quickly: the second promise. Ben’s phone is offline and has nothing yet.",
      focus: ["benPhone", "chat", "gw", "benLaptop"],
      frame: ["ana", "benPhone", "chat", "history", "gw", "benLaptop"],
      metrics: { promises: { n: 2, unit: " of 3" } },
      changes: ["+ “lunch?” live on Ben’s laptop", "~ Ben’s phone: nothing yet"],
      events: [
        { type: "state", node: "gw", light: "on" },
        { type: "packet", path: ["chat", "gw", "benLaptop"], label: "lunch?", kind: "work" },
        { type: "state", node: "benLaptop", light: "work", detail: "shows “lunch?”" },
        { type: "note", node: "benLaptop", text: "seen live", tone: "work", with: true },
        { type: "note", node: "benPhone", text: "nothing yet", with: true },
      ],
    },
    {
      title: "Offline: a device finds it on return",
      short: "Found later",
      text: "Ben’s phone comes back online and fetches what it missed from Message history, so it finds “lunch?” too: the third promise. A green dot or a push notification can’t stand in for this durable delivery.",
      focus: ["benPhone", "chat", "history"],
      frame: ["ana", "benPhone", "chat", "history", "gw", "benLaptop"],
      metrics: { promises: { n: 3, unit: " of 3" } },
      changes: ["~ Ben’s phone back online", "+ “lunch?” fetched from history"],
      events: [
        { type: "state", node: "benPhone", light: "on", detail: "back online" },
        { type: "packet", path: ["benPhone", "chat", "history"], label: "fetch missed", gap: 160 },
        { type: "packet", path: ["history", "chat", "benPhone"], label: "lunch?", kind: "response", gap: 160 },
        { type: "state", node: "benPhone", light: "work", detail: "has “lunch?”" },
        { type: "note", node: "benPhone", text: "found later", tone: "work", with: true },
      ],
    },
    {
      title: "Size by open sockets, not by accounts",
      short: "Open sockets",
      text: "Now size the whole system. Of 30 million daily users, 10% are connected at peak with 1.5 devices each: 4.5 million open sockets for the Gateway fleet to hold. Registered accounts alone can’t size that connection fleet.",
      focus: ["users", "gw"],
      frame: ["users", "chat", "history", "gw"],
      facts: [["Daily users", "30 million"], ["At peak", "10% connected"], ["Devices", "1.5 each"]],
      metrics: { sockets: "4.5M" },
      changes: ["− Ana’s and Ben’s devices", "+ 30 million daily users", "~ Gateway becomes a fleet", "+ 4.5M open sockets at peak"],
      events: [
        { type: "hide", nodes: ["ana", "benPhone", "benLaptop"] },
        { type: "show", nodes: ["users"] },
        { type: "state", node: "gw", light: "on", label: "Gateway fleet", opts: { items: 8, many: true } },
        { type: "note", node: "users", text: "10% × 1.5 devices", with: true },
        { type: "note", node: "gw", text: "4.5M sockets", with: true },
      ],
    },
    {
      title: "Peak sends and group fanout set the load",
      short: "Message rate",
      text: "At 40 messages per user a day, 30 million users send 1.2 billion messages: about 14,000 a second on average and 42,000 at a threefold peak. One message to a full group of 250 becomes 249 deliveries.",
      facts: [["Per day", "1.2 billion"], ["Average", "14,000/s"], ["Full group", "249 deliveries"]],
      metrics: { peak: { n: 42000, unit: "/s" } },
      changes: ["+ 40 messages per user a day", "+ 42,000 sends/s at peak", "+ 249 deliveries per full-group send"],
      events: [
        { type: "state", node: "users", detail: "40 sends a day each" },
        { type: "state", node: "chat", light: "work", with: true },
        { type: "stream", every: 220, routes: [{ path: ["users", "chat", "history"], kind: "work" }, { path: ["users", "chat", "gw"], kind: "work" }] },
        { type: "note", node: "users", text: "42,000 sends/s", with: true },
        { type: "note", node: "chat", text: "249 per full group", with: true },
      ],
    },
    {
      title: "A small team needs none of this fleet",
      short: "Check assumptions",
      text: "Carry these numbers as assumptions and revisit them. Switch the audience: a 500-person team could run on one server and one database, where connection fleets and sharding would cost more than they return; 30 million daily users need the Gateway fleet.",
      facts: [["Team of 500", "one server, one database"]],
      changes: ["~ Audience: a 500-person team", "− Gateway fleet", "~ One server, one database"],
      events: [],
      control: {
        label: "Audience",
        options: [
          {
            label: "500-person team",
            metrics: { sockets: "hundreds", peak: "small" },
            events: [
              { type: "hide", nodes: ["gw"] },
              { type: "state", node: "users", label: "500-person team", detail: "team chat", with: true },
              { type: "state", node: "chat", light: "on", detail: "one server", with: true },
              { type: "state", node: "history", detail: "one database", with: true },
              { type: "stream", every: 700, routes: [{ path: ["users", "chat", "history"], kind: "quiet" }] },
              { type: "note", node: "chat", text: "could run on one server", with: true },
            ],
          },
          {
            label: "30M daily users",
            metrics: { sockets: "4.5M", peak: { n: 42000, unit: "/s" } },
            events: [
              { type: "stream", every: 220, routes: [{ path: ["users", "chat", "history"], kind: "work" }, { path: ["users", "chat", "gw"], kind: "work" }] },
              { type: "note", node: "users", text: "42,000 sends/s", with: true },
              { type: "note", node: "gw", text: "4.5M sockets", with: true },
            ],
          },
        ],
      },
    },
  ],
};
