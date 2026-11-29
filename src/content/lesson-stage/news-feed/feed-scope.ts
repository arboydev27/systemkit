import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Define the feed promise": a post stored and a reader's own list, the questions to ask, then 8M readers × 12 = 96M loads (about 1,100/s), 2M posts × 200 = 400M writes (about 4,630/s), one author with 5M followers (roughly 8 min at 10,000/s), and that post's three separate promises.
export const feedScopeStage: StageScene = {
  id: "feed-scope",
  intro: "Watch a feed take shape as a separate list per reader, then size the reads, the writes and one large author’s fanout.",
  metrics: [
    { id: "reads", label: "Feed reads" },
    { id: "writes", label: "Inbox writes" },
    { id: "burst", label: "One big post" },
  ],
  // A U on the floor: the write path along lane −1.2 (Author → Post API → Post store), Fanout workers at the far end
  // and the read path back along lane +1.2 (Inboxes → Feed service → Reader). Fanout workers stand past tier 3 so their
  // tag clears the note over Inboxes. Phone rows: Author | Reader, Post API | Feed service, Post store | Inboxes, then
  // Fanout workers alone. Every step frames all seven parts so a phone's zoom and row spacing hold still from step to
  // step; focus only dims. Every step has a note and none has a load pill, because a phone's row spacing grows with
  // either. (While a step plays, a phone's camera counts the lone Fanout workers row as shared, so a step with a long
  // run, 1 or 5, opens out slightly when it settles: an engine quirk.) The last step's control speaks through the
  // Author's light and detail, plus the reply for "Durable post" or a note over the Post API for "Every inbox" (never
  // both: under reduced motion the note would sit beside the resting 201). A step's request and reply never share one
  // short cable: with reduced motion the second rests over the first.
  nodes: [
    { id: "author", role: "client", label: "Author", detail: "publishes posts", at: [0, -1.2] },
    { id: "api", role: "web", label: "Post API", detail: "auth, limits, commit", at: [1, -1.2] },
    { id: "posts", role: "database", label: "Post store", detail: "canonical posts", at: [2, -1.2] },
    { id: "fanout", role: "fanout", label: "Fanout workers", detail: "write post IDs", at: [3.3, 0], opts: { count: 4 } },
    { id: "inbox", role: "mailbox", label: "Inboxes", detail: "post IDs per reader", at: [2, 1.2], opts: { items: 2 } },
    { id: "feed", role: "web", label: "Feed service", detail: "builds pages", at: [1, 1.2] },
    { id: "reader", role: "phone", label: "Reader", detail: "home timeline", at: [0, 1.2], opts: { items: 0 } },
  ],
  links: [
    { from: "author", to: "api" },
    { from: "api", to: "posts" },
    { from: "posts", to: "fanout" },
    { from: "fanout", to: "inbox" },
    { from: "inbox", to: "feed" },
    { from: "feed", to: "reader" },
  ],
  steps: [
    {
      title: "Each reader gets a different list",
      short: "Per-reader feed",
      text: "The Author publishes a post with an image, and the Post store keeps it. The Reader asks the Feed service for a home timeline and gets their own list from Inboxes, newest first. A feed is a personalized view, not one shared list.",
      frame: ["author", "api", "posts", "fanout", "inbox", "feed", "reader"],
      facts: [["Order", "newest first"], ["Follows", "a few thousand max"], ["Separate designs", "search, ads, stories, recs"]],
      changes: ["+ Post with an image stored", "+ The Reader’s own list", "~ Newest first"],
      events: [
        { type: "state", nodes: ["author", "reader"], light: "on" },
        { type: "packet", path: ["author", "api", "posts"], label: "post + image" },
        // the reply alone: a request on the same short cable would rest under it with reduced motion; a short label,
        // because this column runs along a phone's right edge
        { type: "packet", path: ["inbox", "feed", "reader"], label: "own list", kind: "response", with: true },
        { type: "state", node: "posts", light: "work" },
        { type: "state", node: "reader", light: "work", opts: { items: 3 }, with: true },
        { type: "note", node: "inbox", text: "list per reader", with: true },
      ],
    },
    {
      title: "Pin down the rules before sizing",
      short: "Ask first",
      text: "Before sizing, ask: do follows need approval, can posts be private, and what does a block or mute mean? State a freshness goal, peak rates, active readers, media size and scroll depth. A small forum with one shared list needs none of this machinery.",
      frame: ["author", "api", "posts", "fanout", "inbox", "feed", "reader"],
      facts: [["Visibility", "approval, private, block"], ["Freshness", "a stated goal"], ["Load", "peaks, media, scroll"]],
      changes: ["+ Visibility rules to settle", "+ Freshness goal to state", "+ Rates, media, scroll depth"],
      events: [
        { type: "state", nodes: ["author", "posts", "reader"], light: "idle" },
        { type: "note", node: "posts", text: "private posts?", with: true },
        { type: "note", node: "feed", text: "block or mute?", with: true },
        { type: "note", node: "fanout", text: "how fresh?", with: true },
      ],
    },
    {
      title: "Readers load feeds 1,100 times a second",
      short: "Read rate",
      text: "Size the reads. 8 million daily readers each load the feed 12 times a day: 96 million loads, about 1,100 a second on average (96 million ÷ 86,400 seconds). Each load asks the Feed service for that reader’s own list.",
      focus: ["reader", "feed", "inbox"],
      frame: ["author", "api", "posts", "fanout", "inbox", "feed", "reader"],
      facts: [["Daily readers", "8 million"], ["Loads each", "12 a day"], ["Average", "1,100/s"]],
      metrics: { reads: { n: 1100, unit: "/s" } },
      changes: ["~ One Reader becomes 8 million", "+ 96 million loads a day", "+ About 1,100 reads/s"],
      events: [
        { type: "state", node: "reader", label: "Readers", detail: "8 million daily", light: "on", opts: { many: true, items: 3 } },
        { type: "state", node: "feed", light: "on", with: true },
        { type: "note", node: "feed", text: "1,100 reads/s", with: true },
        { type: "stream", every: 260, routes: [{ path: ["reader", "feed", "inbox"] }] },
      ],
    },
    {
      title: "Posts become 4,630 timeline writes a second",
      short: "Write rate",
      text: "Now the writes. 2 million posts a day, each reaching 200 followers on average, make 400 million timeline writes: about 4,630 a second. Fanout workers add each post to its followers’ inboxes.",
      focus: ["author", "api", "posts", "fanout", "inbox"],
      frame: ["author", "api", "posts", "fanout", "inbox", "feed", "reader"],
      facts: [["Posts a day", "2 million"], ["Followers", "200 on average"], ["Writes", "400 million a day"]],
      metrics: { writes: { n: 4630, unit: "/s" } },
      changes: ["~ One Author becomes many Authors", "+ 400 million writes a day", "+ About 4,630 writes/s"],
      events: [
        { type: "state", node: "author", label: "Authors", detail: "2M posts a day", light: "on", opts: { many: true } },
        { type: "state", node: "feed", light: "idle", with: true },
        { type: "state", node: "fanout", light: "work", with: true },
        { type: "note", node: "fanout", text: "4,630 writes/s", with: true },
        {
          type: "stream", every: 240, routes: [
            { path: ["author", "api", "posts"], w: 1 },
            { path: ["posts", "fanout", "inbox"], w: 2, kind: "work" },
          ],
        },
      ],
    },
    {
      title: "One author’s post means 5 million writes",
      short: "Author skew",
      text: "Skew matters. One Large author with 5 million followers turns a single post into 5 million writes: roughly 8 minutes of work at 10,000 writes a second. This distribution work is called fanout.",
      focus: ["author", "api", "posts", "fanout", "inbox"],
      frame: ["author", "api", "posts", "fanout", "inbox", "feed", "reader"],
      facts: [["Followers", "5 million"], ["Writes", "5 million"], ["At 10,000/s", "roughly 8 min"]],
      metrics: { burst: { n: 8, unit: " min", tone: "hot" } },
      changes: ["~ Authors → one Large author", "+ 1 post, 5 million writes", "~ Roughly 8 minutes of fanout"],
      events: [
        { type: "state", node: "author", label: "Large author", detail: "5M followers", light: "on", opts: { many: false } },
        { type: "state", node: "fanout", light: "idle", with: true },
        { type: "packet", path: ["author", "api", "posts", "fanout"], label: "post to 5M" },
        { type: "state", node: "fanout", light: "hot", tone: "hot" },
        // the note on Inboxes, not on Fanout workers, where the resting post would sit beside it
        { type: "note", node: "inbox", text: "5M inbox writes", tone: "hot", with: true },
        { type: "stream", every: 200, routes: [{ path: ["fanout", "inbox"], kind: "hot" }], with: true },
      ],
    },
    {
      title: "Publish, distribute and read are separate",
      short: "Three promises",
      text: "Three operations stay apart: the Post store accepts the post durably, fanout makes it eligible later, and the Feed service renders pages on request. Answer after the durable post (201 at once) or after every inbox (about 8 minutes); the product must state the delay.",
      frame: ["author", "api", "posts", "fanout", "inbox", "feed", "reader"],
      facts: [["1 · Publish", "durable post"], ["2 · Distribute", "eligible later"], ["3 · Read", "page on request"]],
      changes: ["+ Post stored durably", "~ Fanout later, reads on request", "~ Answer: durable post or every inbox"],
      events: [
        { type: "state", node: "fanout", light: "on", tone: "" },
        { type: "state", node: "posts", light: "work", with: true },
        { type: "note", node: "posts", text: "1 · durable", tone: "work", with: true },
        { type: "note", node: "fanout", text: "2 · eligible later", with: true },
        { type: "note", node: "feed", text: "3 · on request", with: true },
      ],
      control: {
        label: "Publish answers after",
        options: [
          {
            label: "Durable post",
            events: [
              { type: "packet", path: ["api", "author"], label: "201 · stored", kind: "response" },
              { type: "state", nodes: ["api", "author"], light: "work", tone: "" },
              { type: "state", node: "author", detail: "got 201 at once", with: true },
            ],
          },
          {
            label: "Every inbox",
            events: [
              { type: "state", nodes: ["api", "author"], light: "hot", tone: "hot" },
              { type: "state", node: "author", detail: "waits about 8 min", with: true },
              { type: "note", node: "api", text: "holds 201 ~8 min", tone: "hot", with: true },
            ],
          },
        ],
      },
    },
  ],
};
