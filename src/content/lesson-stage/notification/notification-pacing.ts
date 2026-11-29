import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Control when and how much to send": an announcement to 1.2 million people waits as a due time and a plan, leaves in bounded batches past a per-person Frequency cap, and shares a 2,000 sends/s Provider quota with 200/s kept for receipts, so the campaign gets 1,800/s (900 every 0.5 s) and takes about 11 minutes; with no reserve it takes all 2,000/s (10 minutes) and receipts age behind it.
export const notificationPacingStage: StageScene = {
  id: "notification-pacing",
  intro: "Watch an announcement to 1.2 million people leave in paced batches under two separate limits, while receipts keep a lane of their own.",
  metrics: [{ id: "rate", label: "Campaign rate" }, { id: "done", label: "Done in" }, { id: "age", label: "Receipt age" }],
  // Two lanes through one limiter: the campaign runs along the back (lane −0.6) from the Scheduler through the
  // Frequency cap to the Campaign queue; the Receipts queue arrives in front of it in the same tier (lane 1.2), so both
  // queues feed the Provider quota, and the Email provider ends the line. The plan put the Receipts queue in tier 1;
  // tier 2 keeps its cable to the quota short and shows the two queues side by side on a phone. From step 4 the
  // Scheduler and the Frequency cap leave, so the camera closes in on the send side with no cable running off the stage.
  // Phone rows: Scheduler | Frequency cap | Campaign queue, Receipts queue | Provider quota | Email provider.
  nodes: [
    { id: "scheduler", role: "scheduler", label: "Scheduler", detail: "due time, by zone", at: [0, -0.6], opts: { items: 4 } },
    { id: "freqcap", role: "gate", label: "Frequency cap", detail: "per user", at: [1, -0.6], opts: { open: true } },
    { id: "campq", role: "queue", label: "Campaign queue", detail: "1.2M recipients", at: [2, -0.6], opts: { items: 0 } },
    { id: "receiptq", role: "queue", label: "Receipts queue", detail: "200/s reserved", at: [2, 1.2], appear: 3, opts: { items: 1 } },
    { id: "quota", role: "limiter", label: "Provider quota", detail: "2,000 sends/s", at: [3, 0], opts: { count: 1 } },
    { id: "emailp", role: "sender", label: "Email provider", detail: "accepts mail", at: [4, 0] },
  ],
  links: [
    { from: "scheduler", to: "freqcap" },
    { from: "freqcap", to: "campq" },
    { from: "campq", to: "quota" },
    { from: "receiptq", to: "quota" },
    { from: "quota", to: "emailp" },
  ],
  steps: [
    {
      title: "A campaign waits with a due time and a plan",
      short: "Due time",
      text: "An announcement to 1.2 million people waits in the Scheduler as a due time and a recipient selection plan. The Scheduler doesn’t load every recipient into one process or fire the whole campaign in one second.",
      focus: ["scheduler"],
      facts: [["Audience", "1.2 million people"], ["Stored", "due time + selection plan"]],
      changes: ["+ Campaign scheduled", "+ 1.2M recipients planned"],
      events: [
        { type: "state", node: "scheduler", light: "on" },
        { type: "note", node: "scheduler", text: "1.2M: not all at once" },
      ],
    },
    {
      title: "Due intents leave in bounded batches",
      short: "Batch release",
      text: "At the due time, the Scheduler releases due intents in bounded batches through the Frequency cap into the Campaign queue. It follows each recipient’s time zone and quiet hours, and rechecks newly changed preferences.",
      focus: ["scheduler", "freqcap", "campq"],
      facts: [["Released by", "zone, quiet hours"], ["Rechecks", "changed preferences"]],
      changes: ["+ Batches released at the due time", "~ By time zone and quiet hours"],
      events: [
        { type: "state", node: "scheduler", light: "work", opts: { items: 3 } },
        { type: "note", node: "scheduler", text: "by zone, after quiet hours", with: true },
        { type: "state", node: "freqcap", light: "on", with: true },
        { type: "stream", every: 260, routes: [{ path: ["scheduler", "freqcap", "campq"], kind: "work" }] },
        { type: "state", node: "campq", light: "on", opts: { items: 2 }, gap: 900 },
      ],
    },
    {
      title: "A frequency cap protects each person",
      short: "Frequency cap",
      text: "The Frequency cap stops one person receiving too many promotional messages: a recipient already at the cap is held while the rest of the batch passes. It protects people; it doesn’t protect the provider during a huge burst.",
      focus: ["scheduler", "freqcap", "campq"],
      facts: [["Limits", "promos per person"], ["Doesn’t limit", "total send rate"]],
      changes: ["+ Recipient at the cap held", "~ The rest of the batch passes"],
      events: [
        { type: "state", node: "freqcap", light: "on", opts: { open: "half" } },
        { type: "packet", path: ["scheduler", "freqcap"], label: "promo · user at cap", lost: true },
        { type: "note", node: "scheduler", text: "1 promo held at cap" },
        { type: "stream", every: 260, routes: [{ path: ["scheduler", "freqcap", "campq"], kind: "work" }] },
      ],
    },
    {
      title: "Reserve 200 of 2,000 a second for receipts",
      short: "Receipt reserve",
      text: "Each provider account has a send-rate budget, as Amazon SES sets per account; this one allows 2,000 sends a second. The Provider quota keeps 200 of them for the Receipts queue, so the campaign gets 1,800. It protects the provider, not any one person.",
      focus: ["campq", "receiptq", "quota", "emailp"],
      facts: [["Quota", "2,000/s"], ["Receipts", "200/s reserved"], ["Campaign", "1,800/s"]],
      metrics: { rate: { n: 1800, unit: "/s" } },
      changes: ["+ Receipts queue", "~ 200 of 2,000/s kept for receipts", "~ Campaign gets 1,800/s"],
      events: [
        { type: "hide", nodes: ["scheduler", "freqcap"] },
        { type: "show", nodes: ["receiptq"], with: true },
        { type: "state", node: "quota", light: "on", readout: "2,000/s", with: true },
        { type: "state", node: "receiptq", light: "on", readout: "200/s", with: true },
        { type: "state", node: "emailp", light: "work", with: true },
        {
          type: "stream", every: 200, routes: [
            { path: ["campq", "quota", "emailp"], w: 9, kind: "work" },
            { path: ["receiptq", "quota", "emailp"], w: 1 },
          ],
        },
      ],
    },
    {
      title: "1.2 million at 1,800/s: about 11 minutes",
      short: "11 minutes",
      text: "At 900 sends every half second, 1,800 a second, the campaign’s 1.2 million take about 11 minutes: fine for marketing, unacceptable for a login code. Batches stay small enough for retries and per-recipient status; a list well within the quota may need no scheduler.",
      focus: ["campq", "receiptq", "quota", "emailp"],
      facts: [["Batch", "900 every 0.5 s"], ["Time", "1.2M ÷ 1,800/s: about 11 min"]],
      metrics: { done: { n: 11, unit: " min" } },
      changes: ["~ 900 sends every 0.5 s", "+ Done in about 11 minutes"],
      events: [
        { type: "state", node: "campq", detail: "900 every 0.5 s", light: "work" },
        { type: "note", node: "campq", text: "about 11 minutes", tone: "work", with: true },
        {
          type: "stream", every: 200, routes: [
            { path: ["campq", "quota", "emailp"], w: 9, kind: "work" },
            { path: ["receiptq", "quota", "emailp"], w: 1 },
          ],
        },
      ],
    },
    {
      title: "Queue age shows who is waiting too long",
      short: "Queue age",
      text: "Watch the oldest receipt’s age, not only queue length. 200/s reserved: receipts keep a low age. None: the campaign takes all 2,000 a second, done in 10 minutes, and receipts age behind it. Drop stale promos only by expiry policy; never silently drop receipts.",
      focus: ["campq", "receiptq", "quota", "emailp"],
      changes: ["~ Receipts: reserved or waiting", "~ Watch age, not only length"],
      events: [],
      control: {
        label: "Receipt reserve",
        options: [
          {
            label: "200/s",
            metrics: { rate: { n: 1800, unit: "/s" }, done: { n: 11, unit: " min" }, age: "low" },
            events: [
              { type: "state", node: "campq", detail: "900 every 0.5 s", light: "work" },
              { type: "state", node: "receiptq", detail: "200/s reserved", light: "work", readout: "age: low", with: true },
              {
                type: "stream", every: 200, routes: [
                  { path: ["campq", "quota", "emailp"], w: 9, kind: "work" },
                  { path: ["receiptq", "quota", "emailp"], w: 1 },
                ],
              },
            ],
          },
          {
            label: "None",
            metrics: { rate: { n: 2000, unit: "/s" }, done: { n: 10, unit: " min" }, age: "rising" },
            events: [
              { type: "state", node: "campq", detail: "takes all 2,000/s", light: "work" },
              { type: "state", node: "receiptq", detail: "no reserve", light: "hot", tone: "hot", readout: "age rising", opts: { items: 4 }, with: true },
              { type: "note", node: "receiptq", text: "behind promos", tone: "hot", with: true },
              { type: "stream", every: 200, routes: [{ path: ["campq", "quota", "emailp"], kind: "work" }] },
            ],
          },
        ],
      },
    },
  ],
};
