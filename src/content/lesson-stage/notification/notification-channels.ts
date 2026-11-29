import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Hand off through channel workers": the Push worker's adapter sends an APNs request and records "accepted · req 7f3a" while the phone stays offline; an order receipt, msg 51c2, bounces and the bounce callback arrives twice but counts once; with the Email provider down, diverting 1 million promos to SMS at $0.01 would cost $10,000; fraud alert n-6620 tries push, waits 5 minutes, then only a rule that allows it texts a consenting user ($0.01), while a coupon has no fallback.
export const notificationChannelsStage: StageScene = {
  id: "notification-channels",
  intro: "Watch each channel hand off through its own adapter, see what a provider’s answer doesn’t prove, then weigh a fallback to SMS.",
  metrics: [{ id: "ack", label: "Provider ack" }, { id: "bounces", label: "Bounces" }, { id: "sms", label: "SMS cost" }],
  // Three delivery paths side by side: push behind (lane −1.3), email in the middle (lane 0), SMS in front (lane 1.6),
  // each a worker in tier 0 and its provider in tier 1. The Phone ends the push lane and the Callback API stands well in
  // front of it in tier 2, so the API's note clears the Phone's tag. Once email leaves (step 6), the Fallback wait takes
  // the Email worker's place, a little forward so it clears the Push worker's tag. The Phone moves in to [1.7, −0.3] in
  // step 5, between the push and the SMS paths that both end at it. A part with another part close above it in its
  // tier speaks through readouts, which sit beside it, not notes, which would cover the tag above.
  // On screen: 3 (steps 1–2), 6 (3–4), 5 (5: push and callbacks leave, SMS arrives), 6 (6–7: email leaves, push returns).
  // Phone rows: Push worker, Email worker or Fallback wait, SMS worker | Push service, Email provider or SMS gateway |
  // Phone, Callback API. No step sets `frame`: each phone frames its step's focus, so labels keep their size. Notes on
  // the right-hand parts stay short, since a phone centres them on parts near its edge.
  nodes: [
    { id: "pushw", role: "worker", label: "Push worker", detail: "APNs/FCM adapter", at: [0, -1.3] },
    { id: "push", role: "sender", label: "Push service", detail: "APNs or FCM", at: [1, -1.3] },
    { id: "phone", role: "phone", label: "Phone", detail: "app installed", at: [2, -1.3], opts: { items: 0 } },
    { id: "emailw", role: "worker", label: "Email worker", detail: "email adapter", at: [0, 0], appear: 2 },
    { id: "emailp", role: "sender", label: "Email provider", detail: "accepts mail", at: [1, 0], appear: 2 },
    { id: "callbacks", role: "web", label: "Callback API", detail: "auth + dedupe", at: [2, 0.8], appear: 2 },
    { id: "smsw", role: "worker", label: "SMS worker", detail: "gateway adapter", at: [0, 1.6], appear: 4 },
    { id: "smsp", role: "sender", label: "SMS gateway", detail: "$0.01 a message", at: [1, 1.6], appear: 4 },
    { id: "fallback", role: "timer", label: "Fallback wait", detail: "5 minutes", at: [0, 0.25], appear: 5 },
  ],
  links: [
    { from: "pushw", to: "push" },
    { from: "push", to: "phone" },
    { from: "emailw", to: "emailp" },
    { from: "emailp", to: "callbacks" },
    { from: "smsw", to: "smsp" },
    { from: "smsp", to: "phone" },
    { from: "pushw", to: "fallback" },
    { from: "fallback", to: "smsw" },
  ],
  steps: [
    {
      title: "A worker calls its provider via an adapter",
      short: "The adapter",
      text: "The Push worker pulls an attempt and calls its adapter, a thin module that turns it into one APNs request with the device token. The adapter holds format, credentials, rate rules and response codes, so a new provider leaves ingestion alone.",
      focus: ["pushw", "push"],
      facts: [["Adapter holds", "format, credentials, codes"], ["One provider", "a plain wrapper is enough"]],
      changes: ["+ APNs request with device token", "~ Provider details stay in the adapter"],
      events: [
        { type: "state", node: "pushw", light: "on" },
        { type: "note", node: "pushw", text: "format, credentials, codes", with: true },
        { type: "packet", path: ["pushw", "push"], label: "APNs request · token" },
        { type: "state", node: "push", light: "on" },
      ],
    },
    {
      title: "An acknowledgement means accepted, not seen",
      short: "Accepted only",
      text: "The Push service answers accepted, and the Push worker records the provider’s request ID, 7f3a, with that outcome. Accepted means the provider took the request, not that anyone saw it: the phone is offline, and nothing is shown yet.",
      focus: ["pushw", "push", "phone"],
      facts: [["Recorded", "req 7f3a · accepted"], ["Not proven", "seen by the user"]],
      metrics: { ack: "Accepted" },
      changes: ["+ Accepted · req 7f3a recorded", "~ Phone offline: nothing shown"],
      events: [
        { type: "packet", path: ["push", "pushw"], label: "accepted · req 7f3a", kind: "response" },
        { type: "state", node: "push", light: "work" },
        { type: "state", node: "pushw", light: "work", with: true },
        { type: "note", node: "pushw", text: "recorded: req 7f3a", tone: "work", with: true },
        { type: "state", node: "phone", detail: "offline", with: true },
        { type: "note", node: "phone", text: "nothing shown yet", with: true },
      ],
    },
    {
      title: "A bounce arrives later, as a callback",
      short: "Late callback",
      text: "The Email worker sends an order receipt, msg 51c2, to the Email provider. Later the address bounces, a separate signal the provider reports to our Callback API. Callbacks are untrusted input, so the API authenticates this one before it counts 1 bounce.",
      focus: ["emailw", "emailp", "callbacks"],
      facts: [["Sent", "receipt msg 51c2"], ["Later signal", "bounce callback"]],
      metrics: { bounces: 1 },
      changes: ["+ Receipt msg 51c2 sent", "+ Bounce callback, authenticated"],
      events: [
        { type: "state", nodes: ["pushw", "push"], light: "idle" },
        { type: "packet", path: ["emailw", "emailp"], label: "receipt · msg 51c2" },
        { type: "state", node: "emailp", light: "on" },
        { type: "pause", ms: 600 },
        { type: "packet", path: ["emailp", "callbacks"], label: "bounce · msg 51c2" },
        { type: "state", node: "callbacks", light: "work" },
        { type: "note", node: "callbacks", text: "authenticated", tone: "work", with: true },
      ],
    },
    {
      title: "A second copy of the bounce changes nothing",
      short: "Duplicate copy",
      text: "Amazon SES, for example, can report bounces through SNS, which may deliver a notification more than once. A second copy of the msg 51c2 bounce arrives; the Callback API has already seen it, so the copy changes nothing: still 1 bounce.",
      focus: ["emailw", "emailp", "callbacks"],
      facts: [["Copies received", "2"], ["Bounces counted", "1"]],
      metrics: { bounces: 1 },
      changes: ["+ Second copy of the bounce", "~ Deduplicated: still 1 bounce"],
      events: [
        { type: "packet", path: ["emailp", "callbacks"], label: "bounce · msg 51c2" },
        { type: "note", node: "callbacks", text: "seen: no change", tone: "work" },
      ],
    },
    {
      title: "Diverting 1M emails to SMS costs $10,000",
      short: "Fallback cost",
      text: "The Email provider is down, and 1 million promotional emails wait for the Email worker. Diverting them to the SMS gateway at an example $0.01 a message would cost $10,000 and could bypass SMS consent, so it isn’t automatic: fallback is a product decision.",
      focus: ["emailw", "emailp", "smsw", "smsp"],
      facts: [["If diverted", "1 million emails"], ["At $0.01 each", "$10,000"]],
      metrics: { sms: "$10,000" },
      changes: ["− Email provider down", "~ 1M promos wait, not diverted", "+ SMS gateway: $0.01 a message"],
      events: [
        // push and callbacks leave first; then SMS arrives and the Phone moves in to [1.7, −0.3], between the push and
        // SMS paths that both end at it in steps 6–7, and less than a tier down, so step 7 fits a 375×667 phone
        { type: "hide", nodes: ["pushw", "push", "callbacks"] },
        { type: "show", nodes: ["smsw", "smsp"], at: { phone: [1.7, -0.3] } },
        { type: "state", node: "emailp", light: "idle", down: true, tone: "hot" },
        { type: "packet", path: ["emailw", "emailp"], label: "promo email", lost: true },
        // a note over the Email worker (the push lane above it has gone) and a readout beside the SMS gateway, which
        // charges the $0.01: a note there would cover the Email provider's tag. The readout stays short, since a phone
        // centres it over the gateway at the right of its row; the chip carries the $10,000.
        { type: "state", node: "emailw", light: "on" },
        { type: "note", node: "emailw", text: "1M promos waiting", with: true },
        { type: "state", node: "smsp", light: "on", readout: "1M × $0.01", gap: 400 },
      ],
    },
    {
      title: "A fraud alert tries push, then waits",
      short: "Wait 5 min",
      text: "Fraud alert n-6620 tries push first. The Push service accepts it, but acceptance isn’t receipt, so the Push worker starts the Fallback wait: 5 minutes for the app to confirm. The time runs out with no confirmation; the phone is still offline.",
      focus: ["pushw", "push", "fallback"],
      facts: [["Wait", "5 minutes"], ["Confirmed", "no: phone offline"]],
      metrics: { sms: "$0" },
      changes: ["+ Fraud alert n-6620, accepted", "+ Fallback wait: 5 minutes", "~ No confirmation from the app"],
      events: [
        { type: "state", node: "smsp", light: "idle", readout: "" },
        { type: "hide", nodes: ["emailw", "emailp"], with: true },
        // the push parts and the Fallback wait rise as soon as the email parts have sunk (arrivals wait for what leaves,
        // so the wait never meets the Email worker whose place it takes). The acceptance is a note rather than a reply,
        // and the wait starts on the link it lies on. The packet label stays short: under reduced motion it rests on the
        // Push worker's link, at a phone's left edge and beside the "accepted" note.
        { type: "show", nodes: ["pushw", "push", "fallback"], with: true },
        { type: "packet", path: ["pushw", "push"], label: "fraud alert" },
        { type: "state", node: "push", light: "work" },
        { type: "note", node: "push", text: "accepted", tone: "work", with: true },
        { type: "state", node: "pushw", light: "on", with: true },
        { type: "state", node: "fallback", light: "on", meter: 1, readout: "waiting 5 min", gap: 160 },
        { type: "pause", ms: 700 },
        { type: "state", node: "fallback", meter: 0, readout: "no confirmation" },
      ],
    },
    {
      title: "Only a policy that allows it falls back",
      short: "Fallback policy",
      text: "After 5 minutes with no confirmation, the policy decides. Fraud alert: its rule allows SMS and the user consented, so the SMS gateway texts it for $0.01 under ID n-6620; a late push then reads as the same alert. Coupon: no fallback rule, no text.",
      focus: ["fallback", "smsw", "smsp", "phone"],
      facts: [["Fraud alert", "SMS, if consented"], ["Coupon", "no fallback"]],
      changes: ["~ Each message’s rule decides", "~ Any SMS keeps ID n-6620"],
      events: [],
      control: {
        label: "Message",
        options: [
          {
            label: "Fraud alert",
            metrics: { sms: "$0.01" },
            events: [
              { type: "state", node: "fallback", light: "work", readout: "rule + consent ok" },
              { type: "packet", path: ["fallback", "smsw", "smsp"], label: "SMS · n-6620" },
              { type: "state", node: "smsp", light: "on" },
              { type: "packet", path: ["smsp", "phone"], label: "fraud alert · n-6620", gap: 160 },
              { type: "state", node: "phone", light: "work", detail: "SMS received", opts: { items: 1 } },
              { type: "note", node: "phone", text: "one alert", tone: "work", with: true },
            ],
          },
          {
            label: "Coupon",
            metrics: { sms: "$0" },
            events: [
              { type: "state", node: "fallback", light: "idle", readout: "coupon: no rule" },
            ],
          },
        ],
      },
    },
  ],
};
