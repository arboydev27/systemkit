import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Choose where requests are checked": the path client → Load balancer → Rate limiter → API service. An Abusive
// client that has switched off client pacing sends 5,000 requests/s straight to the API service, 20 ms of CPU each: 100
// cores. A Rate limiter (gateway, proxy or middleware) then checks the API client’s request before any app work; it
// reads the rule (100 per minute per key, the chapter’s quota) from Rate rules and increments the key’s count in the
// Counter store (42 of 100: forward). Three stateless copies share one count while the rules stay cached. The abuser’s
// 5,000/s all get a 429 at the gate, saving 100 cores (5,000 × 0.02 s); the price is a store round trip on every
// request and one more dependency, with authentication before any per-key limit and a coarse IP limit in front of it.
export const ratePlacementStage: StageScene = {
  id: "rate-placement",
  intro: "Watch an abusive client flood an API service, then see where a rate limiter belongs on the path and what checking there costs.",
  metrics: [
    { id: "reach", label: "Reaches API" },
    { id: "cpu", label: "CPU used" },
    { id: "rejected", label: "Rejected" },
  ],
  // One path, left to right: caller, Load balancer, Rate limiter, API service, with every other part on one side of it:
  // the API client beside the Abusive client, Rate rules beside the Rate limiter, the Counter store beside the API
  // service. Phone rows: Abusive client, API client | Load balancer | Rate limiter, Rate rules | API service, Counter
  // store, so the camera stays close enough for every label to read.
  nodes: [
    { id: "abuser", role: "client", label: "Abusive client", detail: "5,000 requests/s", at: [0, 0] },
    { id: "client", role: "client", label: "API client", detail: "paces its calls", at: [0, 1.65], appear: 1 },
    { id: "lb", role: "balancer", label: "Load balancer", detail: "spreads requests", at: [1, 0] },
    { id: "limiter", role: "limiter", label: "Rate limiter", detail: "gateway or proxy", at: [2, 0], appear: 1 },
    { id: "rules", role: "doc", label: "Rate rules", detail: "cached policy", at: [2, 1.65], appear: 2 },
    { id: "store", role: "cache", label: "Counter store", detail: "shared counters", at: [3, 1.65], appear: 2 },
    { id: "api", role: "web", label: "API service", detail: "20 ms CPU each", at: [3, 0] },
  ],
  links: [
    { from: "abuser", to: "lb" },
    { from: "client", to: "lb" },
    { from: "lb", to: "api", unless: "limiter" },
    { from: "lb", to: "limiter" },
    { from: "limiter", to: "api" },
    { from: "limiter", to: "rules" },
    { from: "limiter", to: "store" },
  ],
  steps: [
    {
      title: "Client pacing can be switched off",
      short: "No gate",
      text: "Client-side pacing helps polite callers, but an untrusted client can switch it off. The Abusive client sends 5,000 requests a second through the Load balancer straight to the API service. At 20 ms of CPU each, that is 100 cores of work.",
      facts: [["Client pacing", "bypassed"], ["5,000 × 20 ms", "100 cores"]],
      metrics: { reach: { n: 5000, unit: "/s", tone: "hot" }, cpu: { n: 100, unit: " cores", tone: "hot" }, rejected: "none" },
      changes: ["+ 5,000 requests/s", "~ Client pacing switched off", "~ API service: 100 cores busy"],
      events: [
        { type: "state", nodes: ["abuser", "lb"], light: "on" },
        { type: "stream", every: 200, with: true, routes: [{ path: ["abuser", "lb", "api"], kind: "hot" }] },
        { type: "note", node: "abuser", text: "pacing switched off", with: true },
        { type: "state", node: "api", light: "hot", tone: "hot", gap: 900 },
        { type: "note", node: "api", text: "100 cores busy", tone: "hot", with: true },
      ],
    },
    {
      title: "Check before the expensive work",
      short: "Gate first",
      text: "A Rate limiter now stands between the Load balancer and the API service: a gateway, a proxy or middleware that can reject a request before any app work. The API client’s request is checked first; only then does the API service spend its 20 ms.",
      facts: [["App-level limiter", "knows the customer’s plan"], ["No custom code", "Amazon API Gateway, NGINX"], ["Choose by", "features, rules, hop cost"]],
      metrics: { reach: "allowed only", cpu: "20 ms each" },
      changes: ["− Abusive client", "+ API client", "+ Rate limiter before the API"],
      events: [
        { type: "hide", nodes: ["abuser"] },
        { type: "state", node: "api", light: "idle", tone: "", readout: "", with: true },
        { type: "state", nodes: ["client", "limiter"], light: "on" },
        { type: "packet", path: ["lb", "limiter", "api"], label: "request", with: true },
        { type: "note", node: "limiter", text: "checked before app work", gap: 0 },
        { type: "state", node: "api", light: "work", with: true },
        { type: "note", node: "api", text: "20 ms CPU", with: true },
      ],
    },
    {
      title: "One decision from a rule and a counter",
      short: "One decision",
      text: "The Rate limiter reads the rule, 100 per minute, from Rate rules and increments this key’s count in the Counter store: 42. With 42 of 100 used, it forwards the request to the API service; past 100 it would return a 429 instead.",
      focus: ["limiter", "rules", "store", "api"],
      frame: ["client", "lb", "limiter", "rules", "store", "api"],
      facts: [["Rule", "100 per minute per key"], ["Count", "42 of 100"], ["Decision", "forward, or 429"]],
      changes: ["+ Rate rules", "+ Counter store", "~ 42 of 100: forwarded"],
      events: [
        { type: "state", node: "api", light: "idle", readout: "" },
        { type: "packet", path: ["limiter", "rules"], label: "read rule" },
        { type: "packet", path: ["limiter", "store"], label: "INCR count", with: true },
        { type: "packet", path: ["rules", "limiter"], label: "rule: 100/min", kind: "response", gap: 0 },
        { type: "state", node: "rules", light: "on", with: true },
        { type: "packet", path: ["store", "limiter"], label: "count 42", kind: "response", with: true },
        { type: "state", node: "store", light: "on", with: true },
        { type: "note", node: "store", text: "count 42", with: true },
        { type: "note", node: "limiter", text: "42 of 100: forward", tone: "work", gap: 0 },
        { type: "packet", path: ["limiter", "api"], label: "request", with: true },
        { type: "state", node: "api", light: "work" },
      ],
    },
    {
      title: "Rules sit still; counters change every time",
      short: "Shared counters",
      text: "The Rate limiter runs as three stateless copies. Rules change rarely, so each copy caches them and Rate rules sits idle. Counters change on every request, so all three increment one shared count in the Counter store and enforce one quota of 100 per minute.",
      focus: ["limiter", "rules", "store", "api"],
      frame: ["client", "lb", "limiter", "rules", "store", "api"],
      facts: [["Rules", "change rarely: cached"], ["Counters", "change every request"]],
      changes: ["~ 3 stateless limiters", "~ One shared count", "~ Rules cached"],
      events: [
        { type: "state", node: "limiter", label: "Rate limiters", detail: "stateless copies", opts: { count: 3 } },
        { type: "state", node: "rules", light: "idle", with: true },
        { type: "note", node: "limiter", text: "rules cached", with: true },
        {
          type: "stream", every: 420, with: true, routes: [
            { path: ["client", "lb", "limiter", "api"], w: 2 },
            { path: ["limiter", "store"], w: 1 },
            { path: ["store", "limiter"], w: 1, kind: "response" },
          ],
        },
        { type: "state", node: "store", light: "work", readout: "count 44", gap: 900 },
        { type: "state", node: "store", readout: "count 46", gap: 900 },
        { type: "state", node: "store", readout: "count 48", gap: 900 },
      ],
    },
    {
      title: "Rejecting at the gate saves 100 cores",
      short: "Cores saved",
      text: "The Abusive client returns at 5,000 requests a second. The Rate limiters turn its requests away with a 429, so none reach the API service and none of their 20 ms is spent: 5,000 × 0.02 s saves 100 CPU cores.",
      focus: ["abuser", "lb", "limiter", "api", "store"],
      frame: ["abuser", "lb", "limiter", "rules", "store", "api"],
      facts: [["5,000 × 0.02 s", "100 cores saved"], ["Rejected at", "the gate, with a 429"]],
      metrics: { reach: { n: 0, unit: "/s" }, cpu: { n: 0, unit: " cores" }, rejected: { n: 5000, unit: "/s" } },
      changes: ["+ Abusive client returns", "− API client", "~ 5,000/s get a 429", "~ 100 cores saved"],
      events: [
        { type: "hide", nodes: ["client"] },
        { type: "show", nodes: ["abuser"], with: true },
        { type: "state", node: "api", light: "idle", readout: "", with: true },
        { type: "state", node: "store", light: "on", readout: "", with: true },
        { type: "state", node: "abuser", light: "on" },
        {
          type: "stream", every: 200, with: true, routes: [
            { path: ["abuser", "lb", "limiter"], w: 3 },
            { path: ["limiter", "lb", "abuser"], w: 2, kind: "quiet" },
            { path: ["limiter", "store"], w: 1 },
          ],
        },
        { type: "state", node: "limiter", light: "on", gap: 900 },
        { type: "note", node: "limiter", text: "5,000/s get a 429", with: true },
        { type: "state", node: "api", readout: "100 cores saved", gap: 400 },
      ],
    },
    {
      title: "The gate adds a hop and a dependency",
      short: "Added hop",
      text: "Every request, allowed ones too, now pays a round trip to the Counter store, one more dependency that can fail. Authenticate before any per-key limit, since an unverified key could spend someone else’s quota, and keep a coarse IP limit in front of authentication.",
      focus: ["client", "lb", "limiter", "store", "api"],
      frame: ["abuser", "client", "lb", "limiter", "rules", "store", "api"],
      facts: [["Every request", "+1 store round trip"], ["Before auth", "coarse IP limit"], ["After auth", "per-key limit"]],
      metrics: { reach: "allowed only", cpu: "20 ms each" },
      changes: ["+ API client", "+ 1 store round trip per request", "+ The store can fail"],
      events: [
        { type: "show", nodes: ["client"] },
        { type: "state", node: "limiter", detail: "IP → auth → key", with: true },
        { type: "state", node: "api", readout: "", with: true },
        { type: "state", node: "client", light: "on" },
        {
          type: "stream", every: 360, with: true, routes: [
            { path: ["abuser", "lb", "limiter"], w: 2 },
            { path: ["limiter", "lb", "abuser"], w: 2, kind: "quiet" },
            { path: ["limiter", "store"], w: 1 },
          ],
        },
        { type: "packet", path: ["lb", "limiter"], label: "request", with: true },
        { type: "note", node: "store", text: "+1 round trip", with: true },
        { type: "packet", path: ["limiter", "store"], label: "INCR count" },
        { type: "packet", path: ["store", "limiter"], label: "count 49", kind: "response", gap: 120 },
        { type: "state", node: "store", light: "work", with: true },
        { type: "state", node: "api", light: "work", readout: "20 ms CPU", gap: 0 },
      ],
    },
  ],
};
