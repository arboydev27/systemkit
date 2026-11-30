import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Separate candidates from order": newest first, then a Ranker scoring 500 allowed candidates at an example 0.1 ms each (50 ms) after the Access check holds 1 private post of 501; rescoring page 2 drops 5007 to #21 and lifts 5033 to #20, so 5007 repeats and 5033 is never seen; a session snapshot of 500 IDs × 8 B = 4 KB (4 GB for 1M sessions), a token or a rescore for page two.
export const feedRankingStage: StageScene = {
  id: "feed-ranking",
  intro: "Watch a ranked feed score 500 candidates, then hold its order steady from page one to page two.",
  metrics: [
    { id: "scoring", label: "Scoring" },
    { id: "repeats", label: "Page 2 repeats" },
    { id: "memory", label: "Snapshot" },
  ],
  // The read path along lane +1.05 (Reader → Feed service → Access check), and half a tier behind each hop, along
  // lane −1.05, what that hop reads: the Inboxes (replaced by the Feed sessions in step 5) between the Reader and
  // the Feed service, the Ranker between the Feed service and the Access check. The plan put the Ranker in a fourth
  // tier, which made four phone rows and shrank a 375×667 phone's tags below 10 px; behind the Access check in the
  // same tier, its cable ran off a wide stage's right edge. Half a tier back, both side cables run straight along the
  // floor's diagonal, and the phone keeps three rows. The Feed sessions stand near the Reader's tier: their wide tag
  // covers the front port on a zoomed-out phone, so their cable leaves from under the tag and needs most of a tier's
  // drop to reach the Feed service on the diagonal (at a half or quarter tier it zig-zagged at 375 or 390 px).
  // No load pills: on a phone a pill deepens every row and bent these cables; readouts are notes instead.
  // Phone: Reader, Feed service and Access check down the right; Inboxes (then Feed sessions) and Ranker between
  // them on the left. Notes stay within about 17 characters, 16 on the left-hand parts, so they clear a phone's edges.
  nodes: [
    { id: "reader", role: "phone", label: "Reader", detail: "home timeline", at: [0, 1.05], opts: { items: 0 } },
    { id: "inbox", role: "mailbox", label: "Inboxes", detail: "post IDs per reader", at: [0.5, -1.05], opts: { items: 3 } },
    { id: "sessions", role: "cache", label: "Feed sessions", detail: "ranked snapshots", at: [0.15, -1.05], appear: 4 },
    { id: "feed", role: "web", label: "Feed service", detail: "builds pages", at: [1, 1.05] },
    { id: "ranker", role: "web", label: "Ranker", detail: "scores candidates", at: [1.5, -1.05], appear: 1 },
    { id: "check", role: "gate", label: "Access check", detail: "current rules", at: [2, 1.05] },
  ],
  links: [
    { from: "reader", to: "feed" },
    { from: "inbox", to: "feed" },
    { from: "sessions", to: "feed" },
    { from: "feed", to: "check" },
    { from: "check", to: "ranker" },
  ],
  steps: [
    {
      title: "Newest first is easy to reason about",
      short: "Newest first",
      text: "A chronological feed is easy to reason about: the Feed service gathers candidates from the Inboxes, the Access check keeps the allowed ones, and the page sorts them newest first. Decide early between this and ranking, because storage and paging differ.",
      focus: ["reader", "inbox", "feed", "check"],
      frame: ["reader", "inbox", "feed", "check"],
      facts: [["Order", "time, then post ID"], ["Instagram", "ranked since 2016"], ["Mastodon", "chronological"]],
      changes: ["+ Candidates from the Inboxes", "+ Allowed posts only", "+ Newest first"],
      events: [
        { type: "state", node: "inbox", light: "on" },
        { type: "packet", path: ["inbox", "feed"], label: "candidate IDs", kind: "response", with: true },
        { type: "state", node: "feed", light: "on", gap: 120 },
        { type: "packet", path: ["feed", "check"], label: "candidates", with: true },
        { type: "state", node: "check", light: "on", opts: { open: "half" } },
        { type: "note", node: "check", text: "allowed only", with: true },
        { type: "packet", path: ["check", "feed", "reader"], label: "newest allowed", kind: "response" },
        { type: "state", node: "reader", light: "work", opts: { items: 3 }, gap: 120 },
        { type: "state", node: "feed", light: "work", with: true },
        { type: "note", node: "feed", text: "newest first", tone: "work", with: true },
      ],
    },
    {
      title: "A ranker scores a bounded candidate set",
      short: "Ranker scores",
      text: "A ranked feed adds a Ranker after the Access check. It scores a bounded set of 500 allowed candidates on relationship, freshness and past interactions. At an example 0.1 ms a post, that uses 50 ms of the page’s latency budget.",
      focus: ["feed", "check", "ranker"],
      frame: ["reader", "inbox", "feed", "ranker", "check"],
      facts: [["Per post", "0.1 ms"], ["500 candidates", "50 ms"], ["Score", "derived, can change"]],
      metrics: { scoring: { n: 50, unit: " ms" } },
      changes: ["+ Ranker", "+ 500 allowed candidates scored", "+ 50 ms of latency"],
      events: [
        { type: "state", nodes: ["reader", "inbox"], light: "idle" },
        { type: "state", nodes: ["feed", "check"], light: "on", with: true },
        { type: "packet", path: ["check", "ranker"], label: "500 allowed" },
        { type: "state", node: "ranker", light: "work" },
        { type: "note", node: "ranker", text: "0.1 ms × 500", with: true },
        { type: "packet", path: ["ranker", "check", "feed"], label: "scored order", kind: "response" },
        { type: "state", node: "feed", light: "work", gap: 120 },
        { type: "note", node: "feed", text: "scored order", tone: "work", with: true },
      ],
    },
    {
      title: "A high score can’t unlock a private post",
      short: "Check first",
      text: "The Access check runs before the Ranker. Of 501 candidates, one is a private post the Reader may not see: the check holds it, and only 500 reach the Ranker. Ranking also needs diversity, quality and abuse controls, so engagement can’t amplify spam.",
      focus: ["feed", "check", "ranker"],
      frame: ["reader", "inbox", "feed", "ranker", "check"],
      facts: [["Candidates", "501"], ["Held", "1 private post"], ["Scored", "500"]],
      changes: ["~ Access check before the Ranker", "− 1 private post held", "+ Diversity and abuse controls"],
      events: [
        { type: "state", node: "ranker", light: "idle" },
        { type: "state", nodes: ["feed", "check"], light: "on", with: true },
        { type: "packet", path: ["feed", "check"], label: "501 posts" },
        { type: "note", node: "check", text: "private post held" },
        { type: "packet", path: ["check", "ranker"], label: "500 allowed" },
        { type: "state", node: "ranker", light: "work" },
        { type: "note", node: "ranker", text: "anti-spam rules", with: true },
      ],
    },
    {
      title: "Rescoring between pages reorders them",
      short: "Rescored pages",
      text: "Suppose page two rescores every candidate. With pages of 20, post 5007 falls from #20 to #21 between requests, and post 5033 rises from #21 to #20. Page two opens with 5007 again, and 5033, now on page one, is never seen.",
      focus: ["reader", "feed", "ranker", "check"],
      frame: ["reader", "inbox", "feed", "ranker", "check"],
      facts: [["Post 5007", "#20 → #21"], ["Post 5033", "#21 → #20"]],
      metrics: { repeats: { n: 1, tone: "hot" } },
      changes: ["~ Scores recomputed for page 2", "+ 5007 shown twice", "− 5033 never seen"],
      events: [
        { type: "state", nodes: ["reader", "feed", "check"], light: "on" },
        { type: "state", node: "ranker", light: "work", with: true },
        { type: "note", node: "ranker", text: "5007 ↔ 5033", with: true },
        { type: "packet", path: ["ranker", "check", "feed", "reader"], label: "5007 again", kind: "hot", gap: 600 },
        { type: "state", node: "reader", light: "hot", tone: "hot", gap: 120 },
        { type: "note", node: "reader", text: "5007 seen twice", tone: "hot", with: true },
        { type: "note", node: "feed", text: "5033 never shown", tone: "hot", with: true },
      ],
    },
    {
      title: "A snapshot keeps one order per session",
      short: "Session snapshot",
      text: "The Feed service pins a session: it stores 500 ranked IDs in Feed sessions. Page two reads ranks 21–40 from that snapshot instead of rescoring, so nothing repeats. At 8 bytes an ID, that is about 4 KB a session, 4 GB for a million.",
      focus: ["reader", "feed", "sessions"],
      frame: ["reader", "sessions", "feed", "ranker", "check"],
      facts: [["Per session", "500 × 8 B = 4 KB"], ["1M sessions", "4 GB"]],
      metrics: { repeats: 0, memory: { n: 4, unit: " KB" } },
      changes: ["− Inboxes", "+ Feed sessions", "+ 500 ranked IDs stored", "~ Page two: ranks 21–40"],
      events: [
        { type: "hide", nodes: ["inbox"] },
        { type: "state", nodes: ["ranker", "check"], light: "idle", with: true },
        { type: "state", node: "reader", light: "on", tone: "", with: true },
        { type: "state", node: "feed", light: "on", with: true },
        { type: "show", nodes: ["sessions"] },
        { type: "state", node: "sessions", light: "work" },
        { type: "note", node: "sessions", text: "500 IDs · 4 KB", with: true },
        { type: "packet", path: ["sessions", "feed", "reader"], label: "ranks 21–40", kind: "response" },
        { type: "state", node: "reader", light: "work", gap: 120 },
        { type: "note", node: "reader", text: "no repeats", tone: "work", with: true },
      ],
    },
    {
      title: "Page two needs an ordering contract",
      short: "Page contract",
      text: "Ranked paging needs an ordering contract across pages. Try each: Snapshot reads the IDs ranked 21–40 from 4 KB of session memory; Token keeps the order in an opaque token and stores nothing; Rescore shows 5007 again. Measure relevance and freshness, not only click rate.",
      focus: ["reader", "sessions", "feed", "ranker", "check"],
      frame: ["reader", "sessions", "feed", "ranker", "check"],
      facts: [["Measure", "relevance + freshness"], ["Not only", "click rate"]],
      changes: ["~ Snapshot: 4 KB a session", "~ Token: nothing stored", "~ Rescore: 5007 repeats"],
      events: [
        { type: "state", nodes: ["reader", "feed"], light: "on" },
      ],
      control: {
        label: "Page two from",
        options: [
          {
            label: "Snapshot",
            metrics: { repeats: 0, memory: { n: 4, unit: " KB" } },
            events: [
              { type: "note", node: "sessions", text: "500 IDs · 4 KB" },
              { type: "note", node: "feed", text: "order in snapshot", with: true },
              { type: "packet", path: ["sessions", "feed", "reader"], label: "ranks 21–40", kind: "response", gap: 120 },
              { type: "state", node: "reader", light: "work", gap: 120 },
              { type: "note", node: "reader", text: "no repeats", tone: "work", with: true },
            ],
          },
          {
            label: "Token",
            metrics: { repeats: 0, memory: "none" },
            events: [
              { type: "hide", nodes: ["sessions"] },
              { type: "note", node: "feed", text: "order in token" },
              { type: "packet", path: ["feed", "reader"], label: "ranks 21–40", kind: "response", gap: 120 },
              { type: "state", node: "reader", light: "work", gap: 120 },
              { type: "note", node: "reader", text: "no repeats", tone: "work", with: true },
            ],
          },
          {
            label: "Rescore",
            metrics: { repeats: { n: 1, tone: "hot" }, memory: "none" },
            events: [
              { type: "hide", nodes: ["sessions"] },
              { type: "state", node: "ranker", light: "work" },
              { type: "note", node: "ranker", text: "rescored", with: true },
              { type: "packet", path: ["ranker", "check", "feed", "reader"], label: "5007 again", kind: "hot" },
              { type: "state", node: "reader", light: "hot", tone: "hot", gap: 120 },
              { type: "note", node: "reader", text: "5007 seen twice", tone: "hot", with: true },
              { type: "note", node: "feed", text: "5033 never shown", tone: "hot", with: true },
            ],
          },
        ],
      },
    },
  ],
};
