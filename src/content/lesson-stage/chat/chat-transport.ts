import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Choose the live transport": Ben's laptop waits for Ana's "lunch?" four ways (short polling, long polling, server-sent events, a WebSocket); 1 million open apps polling every 5 s make 200,000 requests/s; then a game lobby (every second) against a support inbox (every few hours).
export const chatTransportStage: StageScene = {
  id: "chat-transport",
  intro: "Watch Ben’s laptop wait for Ana’s message four ways, from asking again and again to one open two-way channel.",
  metrics: [
    { id: "requests", label: "Requests" },
    { id: "held", label: "Held open" },
    { id: "flow", label: "Direction" },
  ],
  // Wide: Ben's laptop on the left, the Chat service (HTTP API) up the diagonal with Ana's phone beyond it, and the
  // Gateway down the diagonal once the WebSocket arrives. Phone rows: Ben's laptop | Chat service, Gateway | Ana's phone.
  // Step 5 of the plan (upgrade, then both ways) is split in two: the handshake and the two-way exchange together ran
  // about 8.5 s, and the handshake is its own idea. Under reduced motion every message rests on its link, so the
  // laptop–Chat service link carries at most one message each way per step: the empty polls run as traffic, long
  // polling's next wait is a note, and SSE's plain-HTTP send is Ana's.
  nodes: [
    { id: "benLaptop", role: "client", label: "Ben's laptop", detail: "browser app", at: [0, 0] },
    { id: "chat", role: "web", label: "Chat service", detail: "HTTP API", at: [1, -0.9] },
    { id: "gw", role: "socket", label: "Gateway", detail: "WebSocket server", at: [1, 0.9], appear: 4, opts: { items: 0 } },
    { id: "ana", role: "phone", label: "Ana's phone", detail: "sends over HTTP", at: [2, -0.9] },
  ],
  links: [
    { from: "benLaptop", to: "chat" },
    { from: "benLaptop", to: "gw" },
    { from: "ana", to: "chat" },
    { from: "chat", to: "gw" },
  ],
  steps: [
    {
      title: "Short polling asks again and again",
      short: "Short polling",
      text: "With short polling, Ben’s laptop asks the Chat service for updates every 5 s, and while nothing is new each reply comes back empty. Ana sends “lunch?” over HTTP, and the laptop sees it only when its next poll asks.",
      metrics: { requests: "1 per 5 s", held: "nothing", flow: "client asks" },
      facts: [["Polls", "every 5 s"], ["While quiet", "empty replies"]],
      changes: ["+ A poll every 5 s", "~ Empty replies while quiet", "+ Next poll gets “lunch?”"],
      events: [
        // the polls as traffic (asks in ink, empty replies muted), so under reduced motion only the poll that finds
        // "lunch?" rests on the link, with its answer
        { type: "stream", every: 700, routes: [{ path: ["benLaptop", "chat"] }, { path: ["chat", "benLaptop"], kind: "quiet" }] },
        { type: "note", node: "chat", text: "nothing new: empty", with: true },
        { type: "pause", ms: 1400 },
        { type: "packet", path: ["ana", "chat"], label: "send: lunch?" },
        { type: "state", node: "chat", light: "on" },
        { type: "packet", path: ["benLaptop", "chat"], label: "poll", gap: 200 },
        { type: "packet", path: ["chat", "benLaptop"], label: "lunch?", kind: "response", gap: 200 },
        { type: "state", node: "benLaptop", light: "work" },
        { type: "note", node: "benLaptop", text: "next poll: “lunch?”", tone: "work", with: true },
      ],
    },
    {
      title: "Empty polls add up at scale",
      short: "Polling cost",
      text: "Scale it up: 1 million open apps, each polling every 5 s, send the Chat service 200,000 requests a second. While traffic is quiet, most come back empty, yet each one still costs work.",
      focus: ["benLaptop", "chat"],
      metrics: { requests: { n: 200000, unit: "/s", tone: "hot" } },
      facts: [["Open apps", "1 million"], ["Poll every", "5 s"]],
      changes: ["~ 1 million open apps", "+ 200,000 requests/s", "~ Most replies empty"],
      events: [
        { type: "state", node: "benLaptop", label: "1M open apps", detail: "poll every 5 s", light: "on", opts: { many: true } },
        { type: "state", node: "chat", light: "hot", tone: "hot", readout: "200,000 req/s", with: true },
        { type: "stream", every: 200, routes: [{ path: ["benLaptop", "chat"] }, { path: ["chat", "benLaptop"], kind: "quiet" }] },
      ],
    },
    {
      title: "Long polling holds the request open",
      short: "Long polling",
      text: "With long polling, Ben’s laptop sends one request and the Chat service holds it until an event or a timeout. Ana’s “lunch?” answers it at once, and the laptop opens the next wait. Fewer empty replies, but reconnects and timeouts still need handling.",
      metrics: { requests: "1 per event", held: "1 request" },
      facts: [["Held until", "event or timeout"], ["Example", "Telegram’s getUpdates"]],
      changes: ["+ GET held open", "+ “lunch?” answers it at once", "~ Laptop opens the next wait"],
      events: [
        { type: "state", node: "benLaptop", label: "Ben's laptop", detail: "browser app", light: "on", opts: { many: false } },
        { type: "state", node: "chat", light: "on", tone: "", readout: "", with: true },
        { type: "packet", path: ["benLaptop", "chat"], label: "GET, wait" },
        { type: "note", node: "chat", text: "held: event or timeout" },
        { type: "packet", path: ["ana", "chat"], label: "send: lunch?", gap: 200 },
        { type: "packet", path: ["chat", "benLaptop"], label: "lunch?", kind: "response", gap: 200 },
        { type: "state", node: "benLaptop", light: "work" },
        // a note rather than a second "GET, wait": two requests on one link stack under reduced motion
        { type: "note", node: "benLaptop", text: "opens the next wait", with: true },
      ],
    },
    {
      title: "Server-sent events stream one way",
      short: "Server-sent events",
      text: "With server-sent events, Ben’s laptop opens one GET /events and the response stays open. “lunch?” streams down it as an event, one way only, so sends such as Ana’s go over plain HTTP. EventSource reconnects with the last event ID it saw.",
      metrics: { requests: "1 to open", held: "1 response", flow: "server to client" },
      facts: [["Browser API", "EventSource"], ["Suits", "one-way feeds"]],
      changes: ["+ GET /events held open", "+ “lunch?” streamed as an event", "~ Sends stay plain HTTP"],
      events: [
        { type: "state", node: "benLaptop", light: "on" },
        { type: "packet", path: ["benLaptop", "chat"], label: "GET /events" },
        { type: "note", node: "chat", text: "response stays open" },
        { type: "packet", path: ["ana", "chat"], label: "send: lunch?", with: true },
        { type: "packet", path: ["chat", "benLaptop"], label: "event: lunch?", kind: "response", gap: 200 },
        { type: "state", node: "benLaptop", light: "work" },
        { type: "note", node: "benLaptop", text: "reconnects with last ID", with: true },
      ],
    },
    {
      title: "A WebSocket starts as an HTTP upgrade",
      short: "Upgrade handshake",
      text: "A WebSocket starts as an HTTP request. Ben’s laptop asks the Gateway to upgrade, the Gateway answers 101 Switching Protocols, and the same connection stays open as one two-way socket.",
      focus: ["benLaptop", "gw"],
      frame: ["benLaptop", "chat", "gw"],
      metrics: { requests: "1 handshake", held: "1 socket", flow: "both ways" },
      facts: [["Starts as", "an HTTP request"], ["Answer", "101 Switching Protocols"]],
      changes: ["+ Gateway", "+ Upgrade: websocket", "+ 1 socket held open"],
      events: [
        { type: "state", node: "benLaptop", light: "on" },
        { type: "packet", path: ["benLaptop", "gw"], label: "Upgrade: websocket" },
        { type: "packet", path: ["gw", "benLaptop"], label: "101 Switching", kind: "response", gap: 200 },
        { type: "state", node: "gw", light: "on", opts: { items: 1 } },
        // on the laptop, centred in its phone row: with the Chat service framed, the Gateway stands at a phone's right edge
        { type: "note", node: "benLaptop", text: "same connection, upgraded", with: true },
      ],
    },
    {
      title: "One socket carries messages both ways",
      short: "Both ways",
      text: "Ana’s “lunch?” reaches the Chat service, which passes it to the Gateway, and the Gateway sends it down Ben’s open socket. Ben answers “yes!” up the same socket, with no new request. It suits frequent, asynchronous chat updates.",
      facts: [["Channel", "one, both ways"], ["Suits", "frequent chat updates"]],
      changes: ["+ “lunch?” down the socket", "+ “yes!” up the same socket"],
      events: [
        { type: "packet", path: ["ana", "chat"], label: "send: lunch?" },
        { type: "packet", path: ["chat", "gw", "benLaptop"], label: "lunch?", kind: "work", gap: 200 },
        { type: "state", node: "benLaptop", light: "work" },
        { type: "packet", path: ["benLaptop", "gw"], label: "yes!", gap: 200 },
        { type: "state", node: "gw", light: "work" },
        // on the laptop, centred in its phone row: a note over the Gateway runs off a phone's right edge
        { type: "note", node: "benLaptop", text: "both ways, one socket", tone: "work", with: true },
      ],
    },
    {
      title: "An open socket brings its own chores",
      short: "Socket costs",
      text: "The Gateway pings and Ben’s laptop answers pong: a heartbeat proving the peer is still there. The server also handles reconnects, backpressure and tokens that expire while the socket stays open. The socket is a delivery path, not storage.",
      focus: ["benLaptop", "gw"],
      facts: [["Heartbeat", "ping, pong"], ["Not", "durable storage"]],
      changes: ["+ Heartbeats", "+ Reconnects, backpressure, token refresh", "~ A path, not storage"],
      events: [
        { type: "packet", path: ["gw", "benLaptop"], label: "ping", kind: "quiet" },
        { type: "packet", path: ["benLaptop", "gw"], label: "pong", kind: "quiet", gap: 200 },
        // the readout first, so a phone lifts the note above it
        { type: "state", node: "gw", light: "on", readout: "a path, not storage" },
        { type: "note", node: "gw", text: "heartbeats, backpressure", with: true },
        { type: "note", node: "benLaptop", text: "token refresh, reconnects", with: true },
      ],
    },
    {
      title: "Pick the simplest transport that fits",
      short: "Choose transport",
      // Ana's phone sits this one out, so a phone frames two rows and its labels keep their size
      focus: ["benLaptop", "chat", "gw"],
      text: "Use the simplest transport that meets your latency and scale goals. Try each: a game lobby updating every second keeps one WebSocket open both ways; a support inbox updating every few hours can start with long polling, polling or SSE.",
      facts: [["This chapter", "WebSocket for chat"], ["Account APIs", "plain HTTP"]],
      changes: ["~ Lobby: one WebSocket", "~ Inbox: long polling", "~ Account APIs stay on HTTP"],
      events: [],
      control: {
        label: "Updates arrive",
        options: [
          {
            label: "Every second",
            metrics: { requests: "1 handshake", held: "1 socket", flow: "both ways" },
            events: [
              { type: "state", node: "gw", light: "work", readout: "", opts: { items: 1 } },
              { type: "state", node: "benLaptop", detail: "game lobby", light: "work", with: true },
              { type: "stream", every: 260, routes: [{ path: ["chat", "gw", "benLaptop"], kind: "work" }, { path: ["benLaptop", "gw"], kind: "work" }] },
              { type: "note", node: "benLaptop", text: "lobby: every second", with: true },
            ],
          },
          {
            label: "Every few hours",
            metrics: { requests: "1 per event", held: "1 request", flow: "client asks" },
            events: [
              { type: "hide", nodes: ["gw"] },
              { type: "state", node: "benLaptop", detail: "support inbox", light: "on", with: true },
              { type: "state", node: "chat", light: "on", with: true },
              { type: "stream", every: 900, routes: [{ path: ["benLaptop", "chat"], kind: "quiet" }] },
              { type: "note", node: "benLaptop", text: "inbox: every few hours", with: true },
              { type: "note", node: "chat", text: "long polling is enough", with: true },
            ],
          },
        ],
      },
    },
  ],
};
