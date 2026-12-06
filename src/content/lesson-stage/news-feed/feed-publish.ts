import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Commit the post before fanout": key 7f3a commits post 4417 once, a retry returns it, fanout writes 5,000
// inboxes after the reply (1 ms × 5,000 = 5 s it doesn't wait); post 4418 commits but its enqueue fails, then an outbox
// row (offset 90) commits with it at 10:00:00, the Relay dies and is back at 10:02:00, and a worker crashes at 2,500 of
// 5,000 inserts and the repeat leaves 5,000 entries, not 7,500: two minutes late, nothing lost.
// A U on the floor: the write path along lane −1 (Author → Post API → Post store, its Outbox strip lying to the right in
// the free tier 3), the Relay at the far end, and fanout back along lane +1 (Fanout queue → Fanout workers → Inboxes).
// Lanes ±1 rather than the chapter's ±1.2: a phone spaces its two columns by lane, and at ±1.2 "Fanout workers" pushes
// them so far apart that the camera has to shrink every tag. Phone rows: Author | Inboxes, Post API | Fanout workers,
// Post store | Fanout queue (the strip under them), Relay. Steps 5 and 6 focus without a frame, so a wide screen keeps
// the whole U while a phone frames the step's parts; step 7 frames all but the Relay, so the strip stays whole.
// The strip holds one row already relayed (4417 at 89), so the Relay's cursor at 90 shows where it resumes. Its records
// are bare post IDs: on a phone the strip centres under Post store and Fanout queue, and a wider strip puts its name
// under Post store, where the cable to the Relay runs through it.
export const feedPublishStage: StageScene = {
  id: "feed-publish",
  intro: "Watch a post commit once despite a retry and fan out after the reply, then see an outbox carry the next post through two crashes.",
  metrics: [
    { id: "posts", label: "Posts" },
    { id: "entries", label: "Inbox entries" },
    { id: "delay", label: "Feed delay" },
  ],
  nodes: [
    { id: "author", role: "client", label: "Author", detail: "key 7f3a", at: [0, -1] },
    { id: "api", role: "web", label: "Post API", detail: "auth, limits, commit", at: [1, -1] },
    { id: "posts", role: "database", label: "Post store", detail: "canonical posts", at: [2, -1] },
    { id: "relay", role: "worker", label: "Relay", detail: "outbox to queue", at: [3.15, 0.1], appear: 4 },
    { id: "queue", role: "queue", label: "Fanout queue", detail: "durable", at: [2, 1], appear: 2, opts: { items: 0 } },
    { id: "fanout", role: "fanout", label: "Fanout workers", detail: "write post IDs", at: [1, 1], appear: 2, opts: { count: 4 } },
    { id: "inbox", role: "mailbox", label: "Inboxes", detail: "5,000 followers", at: [0, 1], appear: 2, opts: { items: 0 } },
  ],
  links: [
    { from: "author", to: "api" },
    { from: "api", to: "posts" },
    { from: "api", to: "queue", unless: "relay" },
    { from: "posts", to: "relay" },
    { from: "relay", to: "queue" },
    { from: "queue", to: "fanout" },
    { from: "fanout", to: "inbox" },
  ],
  logs: [
    { id: "outbox", node: "posts", label: "Outbox", start: 89, appear: 4, records: [{ text: "4417" }] },
  ],
  steps: [
    {
      title: "The API commits one canonical post",
      short: "Canonical post",
      text: "The Author sends a post with idempotency key 7f3a, chosen by the client. The Post API checks auth, the rate limit, the audience and media readiness, then stores one canonical post, 4417, with a server ID and creation time, and answers 201.",
      facts: [["Key", "7f3a, from the client"], ["Post ID", "4417, from the server"]],
      metrics: { posts: 1 },
      changes: ["+ Post 4417 stored", "~ Auth, limit, audience checked", "+ 201 to the Author"],
      events: [
        { type: "packet", path: ["author", "api"], label: "POST /posts · 7f3a" },
        { type: "state", node: "api", light: "on" },
        { type: "packet", path: ["api", "posts"], label: "INSERT 4417" },
        { type: "state", node: "posts", light: "work" },
        { type: "note", node: "posts", text: "post 4417 stored", tone: "work", with: true },
        { type: "packet", path: ["api", "author"], label: "201 · 4417", kind: "response" },
        { type: "state", nodes: ["api", "author"], light: "work" },
      ],
    },
    {
      title: "The same key returns the same post",
      short: "Safe retry",
      text: "Say the reply is slow and the Author retries with the same key, 7f3a. The Post API finds post 4417 already stored under that key and returns it again rather than publishing twice. The Author still has one post.",
      focus: ["author", "api", "posts"],
      facts: [["Retry key", "7f3a"], ["Returns", "post 4417 again"]],
      metrics: { posts: 1 },
      changes: ["+ Retry with key 7f3a", "~ Same post 4417 returned", "~ Still one post"],
      events: [
        { type: "state", nodes: ["author", "api", "posts"], light: "idle" },
        { type: "packet", path: ["author", "api", "posts"], label: "retry · key 7f3a" },
        { type: "state", node: "posts", light: "on" },
        { type: "packet", path: ["posts", "api", "author"], label: "post 4417 again", kind: "response" },
        { type: "note", node: "posts", text: "no second post", tone: "work", with: true },
        { type: "state", nodes: ["api", "author"], light: "work" },
      ],
    },
    {
      title: "Fanout runs after the response",
      short: "Async fanout",
      text: "After the commit, the Post API puts post 4417 on the durable Fanout queue. Fanout workers read a versioned follow graph and write its ID into 5,000 Inboxes. The response doesn’t wait: at, say, 1 ms a write, that would take 5 seconds.",
      frame: ["author", "api", "posts", "queue", "fanout", "inbox"],
      facts: [["Per write", "1 ms"], ["Followers", "5,000"], ["If it waited", "5 s"]],
      metrics: { entries: { n: 5000, unit: " for 4417" } },
      changes: ["+ Fanout queue, workers, Inboxes", "+ 4417 in 5,000 Inboxes", "~ The response doesn’t wait"],
      events: [
        { type: "state", nodes: ["author", "api", "posts"], light: "idle" },
        { type: "packet", path: ["api", "queue"], label: "post 4417" },
        { type: "state", node: "queue", light: "on", opts: { items: 1 } },
        { type: "note", node: "api", text: "doesn’t wait 5 s", with: true },
        { type: "packet", path: ["queue", "fanout"], label: "post 4417" },
        { type: "state", node: "queue", light: "idle", opts: { items: 0 } },
        { type: "state", node: "fanout", light: "work", with: true },
        { type: "packet", path: ["fanout", "inbox"], label: "4417 → 5,000", kind: "work" },
        { type: "state", node: "inbox", light: "work", opts: { items: 2 } },
      ],
    },
    {
      title: "A failed enqueue hides a committed post",
      short: "The gap",
      text: "Post 4418 commits, but the enqueue that follows fails. The post exists, yet no inbox gets it: a valid post is hidden from feeds. The reverse order is no better: an event sent before the commit can point at a post that doesn’t exist.",
      focus: ["author", "api", "posts", "queue", "inbox"],
      frame: ["author", "api", "posts", "queue", "fanout", "inbox"],
      facts: [["Commit, then enqueue", "post hidden"], ["Enqueue, then commit", "may point at nothing"]],
      metrics: { posts: 2, entries: { n: 0, unit: " for 4418", tone: "hot" }, delay: { text: "forever", tone: "hot" } },
      changes: ["+ Post 4418 stored", "− Its enqueue is lost", "~ 4418 reaches no inbox"],
      events: [
        { type: "state", nodes: ["fanout", "inbox"], light: "idle" },
        { type: "packet", path: ["author", "api"], label: "POST /posts" },
        { type: "packet", path: ["api", "posts"], label: "INSERT 4418" },
        { type: "state", node: "posts", light: "work" },
        { type: "packet", path: ["api", "queue"], label: "post 4418", kind: "hot", lost: true },
        { type: "state", node: "inbox", light: "hot", tone: "hot" },
        { type: "note", node: "inbox", text: "4418 never arrives", tone: "hot", with: true },
      ],
    },
    {
      title: "The outbox row commits with the post",
      short: "Outbox row",
      text: "Replay post 4418 with an outbox: the post and an outbox row for its fanout commit in one transaction at 10:00:00. A Relay moves unsent rows to the Fanout queue, starting at row 90. The cost: a table to purge, a relay to run.",
      focus: ["api", "posts", "relay", "queue"],
      facts: [["Commit", "10:00:00"], ["Relay tools", "e.g. Debezium to Kafka"]],
      metrics: { entries: { n: 0, unit: " for 4418" }, delay: "pending" },
      changes: ["+ Outbox row 90: post 4418", "+ Relay, cursor at row 90", "~ Post and row in one commit"],
      events: [
        { type: "show", nodes: ["relay"] },
        { type: "state", nodes: ["posts", "inbox"], light: "idle", tone: "", with: true },
        { type: "cursor", log: "outbox", id: "relay", at: "end", label: "relay" },
        { type: "packet", path: ["api", "posts"], label: "post + row" },
        { type: "state", node: "posts", light: "work" },
        { type: "note", node: "posts", text: "1 commit", tone: "work", with: true },
        { type: "append", log: "outbox", records: [{ text: "4418" }], gap: 0 },
      ],
    },
    {
      title: "The relay restarts and sends the row",
      short: "Relay crash",
      text: "The Relay dies before sending row 90. The post and its outbox row stay committed, so nothing is lost. At 10:02:00 the Relay restarts, resumes at row 90 and publishes post 4418 to the Fanout queue, two minutes late.",
      focus: ["posts", "relay", "queue"],
      facts: [["Committed", "10:00:00"], ["Relay back", "10:02:00"], ["Delay", "2 min"]],
      metrics: { delay: { n: 2, unit: " min" } },
      changes: ["− Relay crashes", "~ Row 90 waits, kept", "+ Post 4418 on the queue"],
      events: [
        { type: "state", node: "posts", light: "on" },
        { type: "state", node: "relay", light: "hot", tone: "hot", down: true, with: true },
        { type: "note", node: "posts", text: "row 90 kept", with: true },
        { type: "pause", ms: 900 },
        { type: "state", node: "relay", light: "on", tone: "", down: false, detail: "back at 10:02:00" },
        { type: "note", node: "relay", text: "restarted", with: true },
        { type: "read", log: "outbox", at: 90, to: "relay", label: "row 90" },
        { type: "packet", path: ["relay", "queue"], label: "4418" },
        { type: "state", node: "queue", light: "on", opts: { items: 1 } },
        { type: "state", node: "relay", light: "work", with: true },
        { type: "cursor", log: "outbox", id: "relay", at: "end", with: true },
      ],
    },
    {
      title: "Repeated inserts change nothing",
      short: "Worker retry",
      text: "A Fanout worker writes post 4418 into 2,500 of the 5,000 inboxes, then crashes, so another worker repeats the job. Inserts keyed by post and recipient make the repeats harmless: 5,000 entries, not 7,500. Followers see the post two minutes late; nothing is lost.",
      focus: ["queue", "fanout", "inbox"],
      frame: ["author", "api", "posts", "queue", "fanout", "inbox"],
      facts: [["Insert key", "post + recipient"], ["Repeated", "2,500 inserts"], ["Result", "5,000 entries"]],
      metrics: { entries: { n: 5000, unit: " for 4418" } },
      changes: ["− A worker crashes at 2,500", "+ Another worker repeats the job", "~ 5,000 entries, not 7,500"],
      events: [
        { type: "state", nodes: ["posts", "relay"], light: "idle" },
        // the first worker's 2,500 inserts land as the inbox's state, not a message: under reduced motion two messages
        // on the Fanout workers–Inboxes link would rest stacked over each other
        { type: "state", node: "fanout", light: "work", with: true },
        { type: "state", node: "inbox", light: "on", opts: { items: 1 }, gap: 700 },
        // the crash goes on the tag, not in a note: on a wide screen the messages resting on the bottom row's links
        // would cover a note over Fanout workers
        { type: "state", node: "fanout", light: "hot", tone: "hot", down: true, detail: "crashed at 2,500" },
        { type: "pause", ms: 600 },
        { type: "state", node: "fanout", light: "on", tone: "", down: false },
        // the repeat ends at the workers and the inbox's light shows the second pass: under reduced motion a message on
        // the Fanout workers–Inboxes link would rest on the Inboxes note; the label names the crash, which phones hide
        // with the detail
        { type: "packet", path: ["queue", "fanout"], label: "4418 after crash" },
        { type: "state", node: "queue", light: "idle", opts: { items: 0 }, with: true },
        { type: "state", node: "fanout", light: "work" },
        { type: "state", node: "inbox", light: "work", opts: { items: 3 }, gap: 500 },
        { type: "note", node: "inbox", text: "5,000, not 7,500", tone: "work", with: true },
      ],
    },
  ],
};
