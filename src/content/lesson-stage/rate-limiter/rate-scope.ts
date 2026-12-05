import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Define what is being limited": a Guessing bot tries one account’s password with no limit; a Rate limiter
// with an Account counter (5 failed logins per account in 15 minutes) throttles the 6th guess; the bot spreads over
// many accounts, so an IP counter (300 attempts per IP a minute) refuses the 301st; an Office of 2,000 people behind
// one IP stays under 300 a minute while one person’s typos lock only their own account; an excess request gets
// HTTP 429 with Retry-After; and every request pays a counter lookup.
export const rateScopeStage: StageScene = {
  id: "rate-scope",
  intro: "Watch a login endpoint gain two limits keyed differently, one per account and one per IP address, and see whose requests each one counts.",
  metrics: [
    { id: "acct", label: "Account fails" },
    { id: "ip", label: "IP attempts" },
    { id: "throttled", label: "Throttled" },
  ],
  // One path, left to right: caller, Rate limiter, Login service. Both counters stand in front of the path, so the
  // Login service’s cable runs over the top and no cable crosses another: the IP counter just past the limiter, the
  // Account counter beside the Login service, each on its own cable from the limiter. (The plan’s order, Account
  // counter first, sent the limiter’s cable to it up and round the Office on a phone.) The Office takes the Guessing
  // bot’s place. Phone rows: Guessing bot / Office | Rate limiter | IP counter | Login service, Account counter.
  nodes: [
    { id: "bot", role: "client", label: "Guessing bot", detail: "one machine", at: [0, 0] },
    { id: "office", role: "crowd", label: "Office", detail: "2,000 people, 1 IP", at: [0, 0], appear: 3 },
    { id: "limiter", role: "limiter", label: "Rate limiter", detail: "login rules", at: [1.15, 0], appear: 1 },
    { id: "acct", role: "counter", label: "Account counter", detail: "5 fails / 15 min", at: [2.3, 1.8], appear: 1 },
    { id: "ip", role: "counter", label: "IP counter", detail: "300 / minute", at: [1.35, 1.8], appear: 2 },
    { id: "login", role: "web", label: "Login service", detail: "checks passwords", at: [2.3, 0] },
  ],
  links: [
    { from: "bot", to: "login", unless: "limiter" },
    { from: "bot", to: "limiter" },
    { from: "office", to: "limiter" },
    { from: "limiter", to: "login" },
    { from: "limiter", to: "acct" },
    { from: "limiter", to: "ip" },
  ],
  steps: [
    {
      title: "A limit starts with a reason",
      short: "Reason first",
      text: "With no limit, the Guessing bot tries one account’s password as fast as the Login service answers. Throttling refuses or delays requests beyond an agreed allowance. Start with its reason: protect an expensive endpoint, contain abuse, or share capacity fairly. Here the reason is abuse.",
      facts: [["Throttling", "refuse or delay the excess"], ["Reason here", "contain abuse"]],
      metrics: { throttled: "none" },
      changes: ["+ Guesses at one account", "~ No limit yet"],
      events: [
        { type: "state", node: "bot", light: "on" },
        { type: "stream", every: 240, with: true, routes: [{ path: ["bot", "login"], kind: "hot" }] },
        { type: "state", node: "login", light: "hot", gap: 700 },
        { type: "note", node: "login", text: "no limit on guesses", tone: "hot", with: true },
      ],
    },
    {
      title: "Five failed logins per account in 15 min",
      short: "Account rule",
      text: "A Rate limiter now checks one rule before the Login service: key, the account; action, a failed login; amount, 5; period, 15 minutes. The Account counter counts the bot’s failed guesses to 5 of 5, and the 6th guess gets a 429 at the limiter.",
      facts: [["Key", "account"], ["Action", "failed login"], ["Quota", "5 per 15 min"]],
      metrics: { acct: { n: 5, unit: " of 5" }, throttled: "6th guess" },
      changes: ["+ Rate limiter", "+ Account counter: 5 per 15 min", "~ 6th guess throttled"],
      events: [
        { type: "state", node: "limiter", light: "on" },
        { type: "state", node: "acct", light: "on", readout: "0 of 5", with: true },
        { type: "state", node: "login", light: "on", with: true },
        {
          type: "stream", every: 380, with: true, routes: [
            { path: ["bot", "limiter", "login"] },
            { path: ["limiter", "acct"] },
          ],
        },
        { type: "state", node: "acct", readout: "3 of 5", gap: 550 },
        { type: "state", node: "acct", readout: "5 of 5", gap: 550 },
        // The account is locked: guesses stop at the limiter and go back refused.
        {
          type: "stream", every: 380, routes: [
            { path: ["bot", "limiter"] },
            { path: ["limiter", "bot"], kind: "quiet" },
          ],
        },
        { type: "state", node: "login", light: "idle", with: true },
        { type: "packet", path: ["limiter", "bot"], label: "429", kind: "quiet", with: true },
        { type: "note", node: "bot", text: "6th guess: throttled", with: true },
      ],
    },
    {
      title: "A second key: 300 attempts per IP a minute",
      short: "IP rule",
      text: "The Guessing bot switches to many accounts, one or two guesses each, so no Account counter fills. A second rule keys on the IP address: the IP counter counts every attempt from that one machine, up to 300 a minute, and the 301st is refused.",
      facts: [["Key · quota", "IP · 300 per minute"], ["GitHub by IP", "60/h signed out"], ["GitHub account", "5,000/h signed in"]],
      metrics: { acct: "1–2 of 5", ip: { n: 300, unit: " of 300" }, throttled: "the 301st" },
      changes: ["+ IP counter: 300 per minute", "~ Bot spreads over many accounts", "~ 301st attempt throttled"],
      events: [
        { type: "state", node: "bot", detail: "tries many accounts" },
        { type: "state", node: "acct", readout: "1–2 of 5", with: true },
        { type: "state", node: "ip", light: "on", readout: "0 of 300", with: true },
        { type: "state", node: "login", light: "on", with: true },
        {
          type: "stream", every: 300, with: true, routes: [
            { path: ["bot", "limiter", "login"], w: 2 },
            { path: ["limiter", "ip"], w: 1 },
            { path: ["limiter", "acct"], w: 1 },
          ],
        },
        { type: "state", node: "ip", readout: "150 of 300", gap: 550 },
        { type: "state", node: "ip", readout: "300 of 300", gap: 550 },
        {
          type: "stream", every: 380, routes: [
            { path: ["bot", "limiter"] },
            { path: ["limiter", "bot"], kind: "quiet" },
          ],
        },
        { type: "state", node: "login", light: "idle", with: true },
        { type: "packet", path: ["limiter", "bot"], label: "429", kind: "quiet", with: true },
        { type: "note", node: "bot", text: "301st attempt: throttled", with: true },
      ],
    },
    {
      title: "One address can hold 2,000 people",
      short: "Shared IP",
      text: "An Office of 2,000 people signs in from one IP address and stays under the IP rule unless more than 300 sign in within a minute. One person’s typos fill only their own Account counter: one account is locked, and everyone else signs in.",
      facts: [["IP rule trips", "over 300 sign-ins a minute"], ["IP rule alone", "can punish a shared network"], ["Typos lock", "one account only"]],
      metrics: { acct: { n: 5, unit: " of 5" }, ip: "under 300", throttled: "1 account" },
      changes: ["− Guessing bot", "+ Office: 2,000 people, 1 IP", "~ One account locked"],
      events: [
        { type: "hide", nodes: ["bot"] },
        { type: "show", nodes: ["office"], with: true },
        { type: "state", node: "acct", readout: "", with: true },
        { type: "state", node: "ip", readout: "under 300", with: true },
        { type: "state", node: "office", light: "on" },
        { type: "state", node: "login", light: "work", with: true },
        {
          type: "stream", every: 260, with: true, routes: [
            { path: ["office", "limiter", "login"], w: 3, kind: "work" },
            { path: ["limiter", "ip"], w: 1 },
            { path: ["limiter", "acct"], w: 1 },
          ],
        },
        { type: "state", node: "acct", readout: "2 of 5", gap: 900 },
        { type: "state", node: "acct", readout: "5 of 5", gap: 800 },
        { type: "note", node: "acct", text: "one account locked", with: true },
        { type: "note", node: "office", text: "the rest sign in", tone: "work", with: true },
      ],
    },
    {
      title: "Decide what an excess request gets",
      short: "Excess response",
      text: "An excess request can be rejected, delayed or queued. This synchronous login returns HTTP 429 with a retry signal, telling the locked user when to retry. Before choosing an algorithm, decide how strict the quota is, whether bursts help, and what a store outage does.",
      // No focus: on a 375 phone an unfocused Login service by the playback bar fades, and the fade outlasted this
      // step into step 6 (the camera doesn’t move between them). The 429 is the only thing moving.
      frame: ["office", "limiter", "acct", "login", "ip"],
      facts: [["Excess", "reject, delay or queue"], ["Store down", "decided up front"], ["Set first", "latency, accuracy targets"]],
      changes: ["+ 429 with Retry-After", "~ Policy set before the algorithm"],
      events: [
        // No request message: under reduced motion it rested against the 429 on this short hop. The limiter’s pill
        // says an excess request came in. The note goes first so the resting 429 keeps clear of it.
        { type: "state", node: "limiter", readout: "excess: 429" },
        { type: "note", node: "office", text: "told when to retry" },
        { type: "packet", path: ["limiter", "office"], label: "429 · Retry-After", kind: "quiet", with: true },
      ],
    },
    {
      title: "Every limit costs a lookup",
      short: "Lookup cost",
      text: "Every login now pays a counter lookup before the Login service sees it, and the rules block some real users, like the person with typos. For internal batch work you control, a queue with a fixed number of workers is often simpler.",
      facts: [["Every request", "a counter lookup"], ["Internal batch", "a queue, fixed workers"]],
      metrics: { throttled: "real users" },
      changes: ["+ A lookup on every request", "~ Some real users blocked"],
      events: [
        // A note, not a pill: a pill this long would reach the Login service on a wide screen.
        { type: "state", node: "limiter", light: "work", readout: "" },
        { type: "note", node: "limiter", text: "a lookup per request", with: true },
        {
          type: "stream", every: 240, with: true, routes: [
            { path: ["office", "limiter", "login"], w: 2, kind: "work" },
            { path: ["limiter", "acct"], w: 1 },
            { path: ["limiter", "ip"], w: 1 },
          ],
        },
        // Here the lock is the limit’s cost, a real user wrongly blocked, so it is orange (step 4’s is the rule working).
        { type: "note", node: "acct", text: "a real user blocked", tone: "hot", gap: 600 },
      ],
    },
  ],
};
