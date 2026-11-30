import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Assemble one feed page": 20 inbox IDs + 2 pulled posts − 1 duplicate = 21 candidates, 1 blocked → 20 allowed, one batched read instead of 20 × 2 ms = 40 ms, page one ends at post 4398 (09:41:07) with an opaque cursor, 3 new posts make OFFSET 20 repeat 3, the cursor repeats none, and a cold cache costs time, not posts.
export const feedReadStage: StageScene = {
  id: "feed-read",
  intro: "Watch one page of 20 get gathered, checked, hydrated in one batch and paged with a cursor.",
  metrics: [
    { id: "cands", label: "Candidates" },
    { id: "onpage", label: "On the page" },
    { id: "repeats", label: "Page 2 repeats" },
  ],
  // The read path along lane +1.05 (Reader → Feed service → Access check → Post cache), the sources it reads along
  // lane −1.05 (Inboxes, Author index, Post store). Lanes 2.1 apart rather than the plan's 2.4: on a phone the read
  // path is the right column, and a narrower gap leaves its messages room before the stage's edge; on a wide screen
  // 2.1 still lifts the upper row's tags clear of the notes over the lower row. Inboxes stand half a tier back, so the
  // Feed service–Inboxes cable and the messages resting on it pass left of the Author index's tag.
  // Phone rows: Reader; Inboxes (left, half a row lower); Feed service; Author index | Access check; Post store | Post
  // cache. Each step focuses only the parts it uses. No step sets `frame`, which would zoom the wide camera too, so a
  // wide screen always shows every part and a phone frames the step's focus. Under reduced motion a resting message
  // takes the space beside a note on the part it reaches, so steps 1, 3 and 4 send their busiest message unlabelled
  // (the note, the text and the change name it) and the other labels stay short.
  nodes: [
    { id: "reader", role: "phone", label: "Reader", detail: "home timeline", at: [0, 1.05], opts: { items: 0 } },
    { id: "feed", role: "web", label: "Feed service", detail: "builds pages", at: [1, 1.05] },
    { id: "inbox", role: "mailbox", label: "Inboxes", detail: "this reader’s IDs", at: [0.5, -1.05], opts: { items: 3 } },
    { id: "index", role: "index", label: "Author index", detail: "large authors’ posts", at: [2, -1.05] },
    { id: "check", role: "gate", label: "Access check", detail: "current rules", at: [2, 1.05] },
    { id: "cache", role: "cache", label: "Post cache", detail: "posts, authors", at: [3, 1.05] },
    { id: "posts", role: "database", label: "Post store", detail: "canonical posts", at: [3, -1.05], appear: 6 },
  ],
  links: [
    { from: "reader", to: "feed" },
    { from: "feed", to: "inbox" },
    { from: "feed", to: "index" },
    { from: "feed", to: "check" },
    { from: "check", to: "cache" },
    { from: "check", to: "posts" },
  ],
  steps: [
    {
      title: "Gather candidates from inbox and index",
      short: "Gather candidates",
      text: "The Reader asks the Feed service for a page of 20. It takes 20 post IDs from the Reader’s inbox and 2 posts from the Author index, removes 1 duplicate, and keeps a bounded window of 21 candidates.",
      focus: ["reader", "inbox", "feed", "index"],
      facts: [["From the inbox", "20 post IDs"], ["Pulled", "2 posts"], ["Duplicates", "1 removed"]],
      metrics: { cands: 21 },
      changes: ["+ GET /feed, page of 20", "+ 20 inbox IDs, 2 pulled posts", "− 1 duplicate: 21 candidates"],
      events: [
        { type: "state", node: "reader", light: "on" },
        { type: "packet", path: ["reader", "feed"], label: "" },
        { type: "state", node: "feed", light: "on" },
        { type: "state", node: "inbox", light: "on", with: true },
        { type: "state", node: "index", light: "on", opts: { mark: 4 }, with: true },
        { type: "note", node: "inbox", text: "20 post IDs", with: true },
        { type: "note", node: "index", text: "2 posts", with: true },
        { type: "packet", path: ["inbox", "feed"], label: "20 IDs", kind: "response" },
        { type: "packet", path: ["index", "feed"], label: "2 posts", kind: "response", with: true },
        { type: "state", node: "feed", light: "work" },
        { type: "note", node: "feed", text: "−1 duplicate", tone: "work", with: true },
      ],
    },
    {
      title: "Check current rules before hydrating",
      short: "Access check",
      text: "An inbox entry is a candidate, not permission. Before fetching any post details, the Access check tests all 21 against current follow, block, mute, deletion and audience rules. One is from an author the Reader blocked, so it is dropped, leaving 20.",
      focus: ["inbox", "feed", "check"],
      facts: [["Checked", "21 candidates"], ["Dropped", "1, author blocked"], ["Allowed", "20"]],
      metrics: { cands: 20 },
      changes: ["+ 21 candidates checked", "− 1 from a blocked author", "~ 20 allowed"],
      events: [
        { type: "state", node: "index", light: "idle", opts: { mark: undefined } },
        { type: "state", node: "reader", light: "idle", with: true },
        { type: "state", node: "inbox", light: "idle", with: true },
        { type: "state", node: "feed", light: "on", with: true },
        { type: "note", node: "inbox", text: "candidates", with: true },
        { type: "packet", path: ["feed", "check"], label: "21 IDs" },
        { type: "state", node: "check", light: "on", opts: { open: "half" } },
        { type: "note", node: "check", text: "1 of 21 blocked", with: true },
      ],
    },
    {
      title: "Hydrate all 20 in one batched read",
      short: "Batch hydrate",
      text: "Hydrating fetches each allowed post’s text and author details. Fetching 20 posts one at a time at 2 ms each takes 40 ms, so the 20 allowed IDs go to the Post cache as one batched read, and the posts and their authors come back.",
      focus: ["feed", "check", "cache"],
      facts: [["One at a time", "20 × 2 ms = 40 ms"], ["Batched", "1 round trip"]],
      changes: ["+ 20 IDs in one batch", "+ 20 posts with authors"],
      events: [
        { type: "packet", path: ["check", "cache"], label: "20 IDs" },
        { type: "state", node: "cache", light: "work" },
        { type: "note", node: "cache", text: "1 round trip", tone: "work", with: true },
        { type: "packet", path: ["cache", "check", "feed"], label: "", kind: "response" },
        { type: "state", node: "feed", light: "work" },
        { type: "note", node: "feed", text: "20 posts hydrated", tone: "work", with: true },
      ],
    },
    {
      title: "The page returns with an opaque cursor",
      short: "Opaque cursor",
      text: "The Feed service orders the 20 posts by server timestamp, breaking ties by post ID, and returns them with an opaque cursor: a token the Reader sends back without interpreting. It marks where page one ends, post 4398 at 09:41:07.",
      focus: ["reader", "feed"],
      facts: [["Order", "server time, then ID"], ["Page one ends", "post 4398, 09:41:07"]],
      metrics: { onpage: 20 },
      changes: ["+ Page one: 20 posts", "+ Opaque cursor", "~ Ends at post 4398"],
      events: [
        { type: "state", nodes: ["check", "cache"], light: "idle" },
        { type: "state", node: "feed", light: "on", with: true },
        { type: "note", node: "feed", text: "time, then post ID", with: true },
        { type: "packet", path: ["feed", "reader"], label: "", kind: "response" },
        { type: "state", node: "reader", light: "work", detail: "page 1 ends at 4398", opts: { items: 3 } },
        { type: "note", node: "reader", text: "opaque cursor", tone: "work", with: true },
      ],
    },
    {
      title: "OFFSET 20 repeats 3 posts from page one",
      short: "Offset paging",
      text: "Suppose page two used OFFSET 20 instead. Before the Reader scrolls, 3 new posts arrive at the top of the inbox and push every post down 3 places, so OFFSET 20 returns the last 3 posts of page one again, then 17 unseen ones.",
      focus: ["reader", "inbox", "feed"],
      facts: [["New on top", "3 posts"], ["OFFSET 20 returns", "3 repeats + 17 unseen"]],
      metrics: { repeats: { n: 3, tone: "hot" } },
      changes: ["+ 3 new posts on top", "~ Page two by OFFSET 20", "+ 3 posts repeated"],
      events: [
        { type: "state", node: "feed", light: "idle" },
        { type: "state", node: "reader", light: "on", with: true },
        { type: "state", node: "inbox", light: "on", opts: { items: 4 }, with: true },
        { type: "note", node: "inbox", text: "3 new on top", with: true },
        { type: "packet", path: ["reader", "feed", "inbox"], label: "OFFSET 20" },
        { type: "packet", path: ["inbox", "feed", "reader"], label: "3 repeats", kind: "hot" },
        { type: "state", node: "reader", light: "hot", tone: "hot" },
        { type: "note", node: "reader", text: "seen twice", tone: "hot", with: true },
      ],
    },
    {
      title: "A cursor asks for posts older than 4398",
      short: "Cursor paging",
      text: "Page two sends the cursor: posts older than post 4398 at 09:41:07, which Postgres can express as (created_at, id) < ($1, $2). The 3 new posts don’t shift it, so nothing repeats. Visibility changes can still remove posts, and there’s no jumping to page 50.",
      focus: ["reader", "inbox", "feed"],
      facts: [["Postgres", "(created_at, id) < ($1, $2)"], ["Gives up", "jumping to page 50"]],
      metrics: { repeats: 0 },
      changes: ["~ Page two after post 4398", "− Repeated posts", "~ Hidden posts can still drop out", "− Jump to page 50"],
      events: [
        { type: "state", node: "reader", light: "on", tone: "" },
        { type: "state", node: "inbox", light: "on", with: true },
        { type: "packet", path: ["reader", "feed", "inbox"], label: "after 4398" },
        { type: "packet", path: ["inbox", "feed", "reader"], label: "next 20", kind: "response" },
        { type: "state", node: "reader", light: "work", detail: "page 2 after 4398" },
        { type: "note", node: "reader", text: "no repeats", tone: "work", with: true },
      ],
    },
    {
      title: "A cold cache costs time, not posts",
      short: "Cold cache",
      text: "The Post cache holds popular posts and authors; canonical posts stay durable in the Post store. Warm: the cache answers the batch. Cold: the batch misses and goes to the Post store, so the page is slower, but all 20 posts still arrive.",
      focus: ["feed", "check", "cache", "posts"],
      facts: [["Canonical posts", "durable in the Post store"], ["Cold cache", "slower, nothing lost"]],
      changes: ["+ Post store", "~ Warm: batch from the cache", "~ Cold: batch from the Post store"],
      events: [
        { type: "state", nodes: ["reader", "inbox"], light: "idle" },
        { type: "state", node: "feed", light: "on", with: true },
      ],
      control: {
        label: "Post cache",
        options: [
          {
            label: "Warm",
            events: [
              { type: "state", node: "posts", light: "idle" },
              { type: "state", node: "cache", light: "work", with: true },
              { type: "note", node: "cache", text: "warm: 20 hits", tone: "work", with: true },
              { type: "packet", path: ["check", "cache"], label: "20 IDs" },
              { type: "packet", path: ["cache", "check", "feed"], label: "20 posts", kind: "response" },
              { type: "state", node: "feed", light: "work" },
              { type: "note", node: "feed", text: "20 posts, fast", tone: "work", with: true },
            ],
          },
          {
            label: "Cold",
            events: [
              { type: "state", node: "cache", light: "idle" },
              { type: "note", node: "cache", text: "cold: 20 misses", with: true },
              { type: "packet", path: ["check", "posts"], label: "20 IDs" },
              { type: "state", node: "posts", light: "work" },
              { type: "packet", path: ["posts", "check", "feed"], label: "20 posts", kind: "response" },
              { type: "state", node: "feed", light: "on" },
              { type: "note", node: "feed", text: "20 posts, slower", with: true },
            ],
          },
        ],
      },
    },
  ],
};
