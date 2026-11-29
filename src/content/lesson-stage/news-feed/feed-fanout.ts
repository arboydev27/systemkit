import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Choose where fanout happens": push writes post 4430 into 200 inboxes; a Large author with 2M followers
// posting 10 times a day costs 20M inbox writes, 19M unread when 5% look; pull writes nothing but makes 100,000
// active readers merge on every load; a hybrid merges pushed IDs with the Author index; the threshold is measured and
// the work bounded; and a switch from push to pull leaves post 4520 in both sources, so the merge dedupes by post ID.
export const feedFanoutStage: StageScene = {
  id: "feed-fanout",
  intro: "Watch posts get pushed into inboxes and a large author’s posts get pulled instead, then watch a hybrid merge both at read time.",
  metrics: [
    { id: "writes", label: "Large author push" },
    { id: "unread", label: "Unread" },
    { id: "merging", label: "Merging" },
  ],
  // Two rows on the floor that meet at the Feed service: the push path along lane −1.2 (Ordinary author → Fanout
  // workers → Inboxes) and the pull path along lane +1.2 (Large author → Author index → Feed service → Reader).
  // Phone rows: Ordinary author | Large author, Fanout workers | Author index, Inboxes | Feed service, then Reader.
  // The metrics count only the Large author's example (2M followers × 10 posts a day), and the first label says so:
  // "—" while only the Ordinary author posts, then 20M a day pushed, then none once that author is pulled. "push"
  // rather than "writes" keeps the three chips inside a 375 px phone.
  nodes: [
    { id: "small", role: "client", label: "Ordinary author", detail: "200 followers", at: [0, -1.2] },
    { id: "large", role: "client", label: "Large author", detail: "2M followers", at: [0, 1.2] },
    { id: "fanout", role: "fanout", label: "Fanout workers", detail: "push on write", at: [1, -1.2], opts: { count: 4 } },
    { id: "index", role: "index", label: "Author index", detail: "pull on read", at: [1, 1.2], appear: 2 },
    { id: "inbox", role: "mailbox", label: "Inboxes", detail: "post IDs per reader", at: [2, -1.2], opts: { items: 1 } },
    { id: "feed", role: "web", label: "Feed service", detail: "builds pages", at: [2, 1.2] },
    { id: "reader", role: "phone", label: "Reader", detail: "home timeline", at: [3, 1.2], opts: { items: 0 } },
  ],
  links: [
    { from: "small", to: "fanout" },
    { from: "large", to: "fanout", unless: "index" },
    { from: "large", to: "index" },
    { from: "fanout", to: "inbox" },
    { from: "inbox", to: "feed" },
    { from: "index", to: "feed" },
    { from: "feed", to: "reader" },
  ],
  steps: [
    {
      title: "Push writes a post ID into each inbox",
      short: "Fanout on write",
      text: "Fanout on write: the Ordinary author publishes post 4430, and Fanout workers add its ID to each of the 200 followers’ inboxes. When the Reader opens the feed, the candidate list is already there, so the read is cheap.",
      focus: ["small", "fanout", "inbox", "feed", "reader"],
      frame: ["small", "large", "fanout", "inbox", "feed", "reader"],
      facts: [["Followers", "200"], ["Writes", "200 per post"], ["At read time", "list ready"]],
      changes: ["+ Post 4430 published", "+ 4430 in 200 inboxes", "~ Reader’s candidates ready"],
      events: [
        { type: "state", node: "small", light: "on" },
        { type: "packet", path: ["small", "fanout"], label: "post 4430" },
        // the 200 writes as traffic: on a phone the short cable above Inboxes has no room for a resting message
        // beside the note
        { type: "state", node: "fanout", light: "work" },
        { type: "stream", every: 240, routes: [{ path: ["fanout", "inbox"], kind: "work" }], with: true },
        { type: "state", node: "inbox", light: "work", opts: { items: 2 }, gap: 700 },
        { type: "note", node: "inbox", text: "200 IDs written", tone: "work", with: true },
        { type: "packet", path: ["inbox", "feed", "reader"], label: "candidates", kind: "response" },
        { type: "state", node: "reader", light: "work", opts: { items: 3 } },
      ],
    },
    {
      title: "A large author floods unread inboxes",
      short: "Push cost",
      text: "The Large author has 2 million followers and posts 10 times a day, so pushing post 4520 alone means 2 million inbox writes, 20 million a day. Only 5% of followers open the app today, so 19 million go to people who don’t look.",
      focus: ["large", "fanout", "inbox"],
      frame: ["small", "large", "fanout", "inbox", "feed", "reader"],
      facts: [["Writes", "2M × 10 = 20M a day"], ["Open the app", "5% today"], ["Unread", "19M writes a day"]],
      metrics: { writes: { n: 20, unit: "M/day", tone: "hot" }, unread: { n: 19, unit: "M/day", tone: "hot" } },
      changes: ["+ Post 4520: 2M inbox writes", "+ 20M inbox writes a day", "+ 19M of them unread"],
      events: [
        // traffic rather than a labelled message: the Large author's cable bends under the Inboxes tag on a wide
        // screen, where a resting message would cover it under reduced motion; the note names the post
        { type: "state", nodes: ["small", "fanout", "inbox", "reader"], light: "idle" },
        { type: "state", node: "large", light: "on", with: true },
        { type: "note", node: "large", text: "4520 → 2M", with: true },
        { type: "stream", every: 200, with: true, routes: [{ path: ["large", "fanout"], w: 1 }, { path: ["fanout", "inbox"], w: 3, kind: "hot" }] },
        { type: "state", node: "fanout", light: "hot", tone: "hot" },
        { type: "note", node: "fanout", text: "20M writes a day", tone: "hot", with: true },
        { type: "state", node: "inbox", light: "on", opts: { items: 4 }, with: true },
        { type: "note", node: "inbox", text: "19M unread a day", tone: "hot", with: true },
      ],
    },
    {
      title: "Pull writes nothing; every read merges",
      short: "Fanout on read",
      text: "Fanout on read: the Large author’s post 4521 goes only into the Author index, with no inbox writes. Instead, each of the 100,000 active readers fetches and merges that author’s posts on every feed load, which adds read latency and merge cost.",
      focus: ["large", "index", "feed", "reader"],
      frame: ["small", "large", "fanout", "index", "inbox", "feed", "reader"],
      facts: [["Inbox writes", "none"], ["Active readers", "100,000 (5% of 2M)"], ["Every load", "fetch + merge"]],
      metrics: { writes: "none", unread: "none", merging: 100000 },
      changes: ["+ Author index", "− 20M inbox writes a day", "+ 100,000 readers merge on load"],
      events: [
        { type: "state", nodes: ["fanout", "inbox"], light: "idle", tone: "" },
        { type: "packet", path: ["large", "index"], label: "post 4521" },
        { type: "state", node: "index", light: "work", opts: { mark: 4 } },
        { type: "note", node: "index", text: "has 4521", with: true },
        { type: "state", node: "reader", label: "Active readers", detail: "100,000 today", light: "on", opts: { many: true }, with: true },
        { type: "state", node: "feed", light: "on", with: true },
        { type: "note", node: "feed", text: "merge on every load", with: true },
        {
          type: "stream", every: 260, with: true, routes: [
            { path: ["reader", "feed", "index"] },
            { path: ["index", "feed", "reader"], kind: "response" },
          ],
        },
      ],
    },
    {
      title: "Hybrid: push most authors, pull the largest",
      short: "Hybrid fanout",
      text: "A hybrid pushes ordinary authors into inboxes and keeps very large authors in the Author index; the Feed service merges both when the Reader loads the feed. That is two read paths to test, so a network without extreme accounts can stay with push alone.",
      focus: ["inbox", "index", "feed", "reader"],
      frame: ["small", "large", "fanout", "index", "inbox", "feed", "reader"],
      facts: [["Pushed", "ordinary authors"], ["Pulled", "very large authors"], ["Described by", "Twitter engineers"]],
      changes: ["+ Ordinary authors from Inboxes", "+ Largest authors from the index", "~ One merged feed"],
      events: [
        { type: "state", node: "reader", label: "Reader", detail: "home timeline", light: "on", opts: { many: false } },
        { type: "state", node: "large", light: "idle", with: true },
        { type: "state", node: "index", light: "on", opts: { mark: undefined }, with: true },
        { type: "state", node: "inbox", light: "on", with: true },
        // what each source holds as notes and the flow into the merge as traffic, as in the last step
        { type: "note", node: "inbox", text: "ordinary authors", with: true },
        { type: "note", node: "index", text: "largest authors", with: true },
        {
          type: "stream", every: 320, with: true, routes: [
            { path: ["inbox", "feed"], kind: "response" },
            { path: ["index", "feed"], kind: "response" },
          ],
        },
        { type: "state", node: "feed", light: "work", gap: 900 },
        { type: "note", node: "feed", text: "merge both", tone: "work", with: true },
        { type: "state", node: "reader", light: "work", detail: "one merged feed", opts: { items: 3 }, gap: 500 },
      ],
    },
    {
      title: "Measure active readers, not followers",
      short: "Set the threshold",
      text: "The threshold is measured: one million inactive followers differ from one million readers refreshing now, and the Large author’s 2 million followers include 100,000 active readers. Weigh publish rate, fanout lag and read latency too, and bound push work with partitions, per-author limits and backpressure.",
      focus: ["large", "fanout", "feed"],
      frame: ["small", "large", "fanout", "index", "inbox", "feed", "reader"],
      facts: [["Active readers", "100,000 of 2M"], ["Also weigh", "publish rate, lag, latency"], ["Bound with", "queue partitions, limits"]],
      changes: ["+ Threshold from active readers", "+ Per-author limits", "+ Backpressure"],
      events: [
        { type: "state", nodes: ["inbox", "reader"], light: "idle" },
        { type: "state", node: "reader", detail: "home timeline", with: true },
        { type: "state", node: "large", light: "on", with: true },
        { type: "note", node: "large", text: "100,000 active", with: true },
        { type: "state", node: "fanout", light: "on", with: true },
        { type: "note", node: "fanout", text: "limits · backpressure", with: true },
        { type: "state", node: "feed", light: "on", with: true },
        { type: "note", node: "feed", text: "read latency", with: true },
      ],
    },
    {
      title: "A switch must not show a post twice",
      short: "Switch safely",
      text: "The Large author has moved from push to pull, so post 4520 is in pushed inboxes and the Author index. A transition rule keeps posts neither missing nor doubled: Dedupe by post ID shows 4520 once; No dedupe shows it twice.",
      focus: ["inbox", "index", "feed", "reader"],
      frame: ["small", "large", "fanout", "index", "inbox", "feed", "reader"],
      facts: [["Pushed earlier", "4520"], ["In the index", "4520, 4521"]],
      changes: ["~ Large author: push → pull", "+ 4520 in both sources", "+ Transition rule needed"],
      events: [
        { type: "state", nodes: ["large", "fanout"], light: "idle" },
        { type: "state", nodes: ["inbox", "index", "feed"], light: "on", with: true },
        { type: "state", node: "reader", light: "on", tone: "", detail: "home timeline", with: true },
        // what each source holds as notes and the flow into the merge as traffic (in each option, since choosing one
        // replays only that option's passing events): two labelled messages resting by the Feed service crowd its
        // note under reduced motion on a wide screen
        { type: "note", node: "inbox", text: "has 4520", with: true },
        { type: "note", node: "index", text: "has 4520, 4521", with: true },
      ],
      control: {
        label: "Merge rule",
        options: [
          {
            label: "Dedupe by post ID",
            events: [
              { type: "stream", every: 320, with: true, routes: [{ path: ["inbox", "feed"], kind: "response" }, { path: ["index", "feed"], kind: "response" }] },
              { type: "state", node: "feed", light: "work", tone: "" },
              { type: "note", node: "feed", text: "4520 once", tone: "work", with: true },
              { type: "state", node: "reader", light: "work", tone: "", detail: "sees 4520 once", with: true },
            ],
          },
          {
            label: "No dedupe",
            events: [
              { type: "stream", every: 320, with: true, routes: [{ path: ["inbox", "feed"], kind: "response" }, { path: ["index", "feed"], kind: "response" }] },
              { type: "state", node: "feed", light: "on", tone: "" },
              { type: "note", node: "feed", text: "4520 twice", tone: "hot", with: true },
              { type: "state", node: "reader", light: "hot", tone: "hot", detail: "sees 4520 twice", with: true },
            ],
          },
        ],
      },
    },
  ],
};
