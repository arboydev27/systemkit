import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Resolve who should receive what": shipping update evt-5120 for a user with a phone token, an old tablet token, a verified email (shipping emails off) and no verified phone becomes 2 push attempts and no email or SMS, rendered from Template v3 within a 4 KB push payload (SMS segment 160 characters); the tablet token is rejected and removed (2 → 1 token); a repeat of evt-5120 makes no new attempt; a 5 million person campaign means 5 million lookups, and a 60 s cache trades load for opt-outs up to a minute late.
// Rendering plays before the attempts, the order a send runs in, though the lesson describes it last.
export const notificationPersonalizeStage: StageScene = {
  id: "notification-personalize",
  intro: "Watch one shipping update resolve to two push attempts and no email, then lose a dead tablet token.",
  metrics: [{ id: "tokens", label: "Push tokens" }, { id: "attempts", label: "Attempts" }, { id: "lookups", label: "DB reads" }],
  // Lookups branch off the Resolver: Preferences behind the path, Template v3 in front of it, the push path along lane 0.
  // Wide cables of one tier are short, so under reduced motion a step rests at most one short message on each: step 1's
  // "lookup" (Preferences' readout is the answer), step 3's reply, step 4's "2 attempts", step 5's "2 pushes" with the
  // rejection as a note on the Push service; step 2's check is told by its notes. Preferences sits at lane −1.45 so its
  // tag clears the messages that rest under it (step 4 on a wide screen and on a phone). Template v3 leaves once
  // rendered (step 4), clearing the phone row and the push path for the attempts.
  // Preferences' tag stands close above the Resolver, so the Resolver takes notes only while the camera is close in
  // (steps 2 and 6, after the push path and template leave); step 4's note sits on the Push worker. Step 7 draws
  // Preferences and its cache closer together, so a phone frames both in one row at full size; the cache's note is
  // kept no wider than its tag, which a phone frames to the stage's edge.
  // Phone rows: Notification API | Resolver | Preferences, Template v3 (later Preference cache) | Push worker | Push service.
  nodes: [
    { id: "api", role: "web", label: "Notification API", detail: "accepts intents", at: [0, 0] },
    { id: "resolver", role: "web", label: "Resolver", detail: "who gets what", at: [1, 0] },
    { id: "prefs", role: "database", label: "Preferences", detail: "consent, devices", at: [2.2, -1.45] },
    { id: "template", role: "doc", label: "Template v3", detail: "shipping update", at: [2.2, 1.2], appear: 2, opts: { count: 3 } },
    { id: "pushw", role: "worker", label: "Push worker", detail: "APNs/FCM adapter", at: [3.2, 0], appear: 3 },
    { id: "push", role: "sender", label: "Push service", detail: "APNs or FCM", at: [4.2, 0], appear: 4 },
    { id: "prefcache", role: "cache", label: "Preference cache", detail: "60 s copy", at: [2.2, 0.7], appear: 6 },
  ],
  links: [
    { from: "api", to: "resolver" },
    { from: "resolver", to: "prefs" },
    { from: "resolver", to: "template" },
    { from: "resolver", to: "pushw" },
    { from: "pushw", to: "push" },
    { from: "pushw", to: "prefs" },
    { from: "resolver", to: "prefcache" },
  ],
  steps: [
    {
      title: "Tokens are kept per device, not per user",
      short: "Per-device tokens",
      text: "Shipping update evt-5120 reaches the Resolver, which looks up the recipient in Preferences: a token for the phone, one for an old tablet, a verified email and no verified phone number. Tokens are stored per device, since one user-level address can’t reach several devices.",
      focus: ["api", "resolver", "prefs"],
      facts: [["Push tokens", "phone, old tablet"], ["Email", "verified"], ["Phone number", "not verified"]],
      metrics: { tokens: 2 },
      changes: ["+ Shipping update evt-5120", "+ 2 push tokens, 1 verified email"],
      events: [
        { type: "packet", path: ["api", "resolver"], label: "evt-5120" },
        { type: "state", node: "resolver", light: "on" },
        { type: "packet", path: ["resolver", "prefs"], label: "lookup" },
        { type: "state", node: "prefs", light: "work", readout: "phone, tablet, email" },
      ],
    },
    {
      title: "Consent rules out email before any attempt",
      short: "Consent first",
      text: "Before creating any attempt, the Resolver checks preferences: shipping emails are turned off, so no email, and no verified phone number means no SMS. That leaves push. Scheduled work rechecks consent close to send time, since a user can opt out after it is queued.",
      focus: ["resolver", "prefs"],
      facts: [["Shipping email", "turned off"], ["SMS", "no verified number"]],
      metrics: { attempts: 0 },
      changes: ["− Email: shipping emails off", "− SMS: no verified number", "~ Push only"],
      events: [
        { type: "state", node: "prefs", light: "on" },
        { type: "note", node: "prefs", text: "shipping email: off", with: true },
        { type: "state", node: "resolver", light: "work", detail: "push only" },
        { type: "note", node: "resolver", text: "no email · no SMS", tone: "work", with: true },
      ],
    },
    {
      title: "Render a versioned template within limits",
      short: "Render v3",
      text: "The Resolver renders Template v3 with validated data for push. Untrusted fields are escaped, and the text fits Apple’s 4 KB limit for a standard push payload, with no secrets on the lock screen. One GSM-encoded SMS segment holds 160 characters.",
      focus: ["resolver", "template"],
      facts: [["Push payload", "4 KB max"], ["SMS segment", "160 characters"]],
      changes: ["+ Template v3", "+ Push text, fields escaped"],
      events: [
        { type: "state", node: "prefs", light: "idle" },
        { type: "state", node: "template", light: "on" },
        { type: "packet", path: ["template", "resolver"], label: "push text, escaped", kind: "response" },
        { type: "state", node: "template", light: "work" },
        { type: "note", node: "template", text: "4 KB max · no secrets", with: true },
      ],
    },
    {
      title: "Two push attempts, no email or SMS",
      short: "Two attempts",
      text: "The Resolver creates two push attempts, one per device token, and none for email or SMS; the Push worker holds both. Each attempt records the policy and template version used, so operators can later explain this delivery.",
      focus: ["resolver", "pushw"],
      facts: [["Push attempts", "phone, tablet"], ["Recorded", "policy, Template v3"]],
      metrics: { attempts: 2 },
      changes: ["+ Push worker", "+ 2 push attempts", "+ Policy and v3 recorded"],
      events: [
        // Preferences' readout would sit at a phone's left edge while this step frames the rows below the Resolver.
        { type: "hide", nodes: ["template"] },
        { type: "state", node: "prefs", readout: "", with: true },
        // One message: a second would stack into Preferences' row on a 375 phone with reduced motion.
        { type: "packet", path: ["resolver", "pushw"], label: "2 attempts" },
        { type: "state", node: "pushw", light: "on" },
        { type: "note", node: "pushw", text: "policy + v3 recorded", tone: "work", with: true },
      ],
    },
    {
      title: "A rejected token is removed",
      short: "Bad token",
      text: "The Push worker sends both attempts to the Push service, which accepts the phone’s token and rejects the tablet’s as invalid. The worker removes the tablet token from Preferences. One token is left, so the next event creates one attempt.",
      focus: ["pushw", "push", "prefs"],
      facts: [["Phone token", "accepted"], ["Tablet token", "invalid, removed"]],
      metrics: { tokens: 1 },
      changes: ["+ Push service", "− Tablet token", "~ Next event: 1 attempt"],
      events: [
        { type: "packet", path: ["pushw", "push"], label: "2 pushes" },
        { type: "state", node: "push", light: "on" },
        { type: "note", node: "push", text: "tablet token rejected", tone: "hot", with: true },
        { type: "packet", path: ["pushw", "prefs"], label: "remove tablet token", gap: 160 },
        { type: "state", node: "prefs", light: "work", readout: "phone, email" },
      ],
    },
    {
      title: "A dedupe key stops a repeated intent",
      short: "Same key",
      text: "The same intent, evt-5120, arrives again. Its dedupe key, event ID plus recipient plus category, matches the first, so the Resolver creates no new attempt: still 2. The key must not be so broad that it merges two real events.",
      focus: ["api", "resolver"],
      facts: [["Dedupe key", "event + recipient + category"]],
      changes: ["~ Same key: no new attempt"],
      events: [
        { type: "hide", nodes: ["pushw", "push"] },
        { type: "state", node: "prefs", light: "idle", with: true },
        { type: "packet", path: ["api", "resolver"], label: "evt-5120 again" },
        { type: "state", node: "resolver", light: "work" },
        { type: "note", node: "resolver", text: "same key: no new attempt", tone: "work", with: true },
      ],
    },
    {
      title: "A cache saves reads but delays opt-outs",
      short: "Lookup load",
      text: "A 5 million person campaign means 5 million preference lookups. With a 60-second Preference cache, cached lookups skip Preferences, but an opt-out can miss a send by up to a minute. With no cache, every lookup reads Preferences, and opt-outs apply at once.",
      focus: ["resolver", "prefs", "prefcache"],
      facts: [["Campaign", "5 million lookups"], ["Cache copy", "up to 60 s old"]],
      metrics: { tokens: "—", attempts: "—" },
      changes: ["~ 5 million lookups per campaign", "~ Cache: less load, later opt-outs"],
      events: [
        { type: "state", node: "resolver", light: "on", detail: "who gets what" },
        { type: "show", nodes: ["prefcache"], at: { prefs: [2.2, -0.7] } },
      ],
      control: {
        label: "Preference reads",
        options: [
          {
            label: "60 s cache",
            metrics: { lookups: "fewer" },
            events: [
              { type: "state", node: "prefcache", light: "work" },
              { type: "state", node: "prefs", light: "on", readout: "fewer reads", with: true },
              { type: "stream", every: 200, routes: [{ path: ["resolver", "prefcache"], w: 9, kind: "work" }, { path: ["resolver", "prefs"], w: 1 }] },
              { type: "note", node: "prefcache", text: "opt-out lags ≤ 60 s", tone: "hot" },
            ],
          },
          {
            label: "No cache",
            metrics: { lookups: "5 million" },
            events: [
              { type: "hide", nodes: ["prefcache"] },
              { type: "state", node: "prefs", light: "on", readout: "5M reads", with: true },
              { type: "stream", every: 200, routes: [{ path: ["resolver", "prefs"] }] },
              { type: "note", node: "prefs", text: "opt-out applies at once", tone: "work" },
            ],
          },
        ],
      },
    },
  ],
};
