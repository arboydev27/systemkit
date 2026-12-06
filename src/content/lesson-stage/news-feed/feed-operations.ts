import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Measure the feed that readers receive": eight signals along the whole path against a 1-minute freshness
// target; 99.99% publish success beside a 60-minute-old fanout job; poison post 4602 to dead letters while 4603 flows;
// a capped pull from the Author index while the Inboxes store is down; one post to 5M followers at 20,000 entries/s
// holding a partition 250 s, so others wait over 4 min; and a test post every minute seen after 40 s.
export const feedOperationsStage: StageScene = {
  id: "feed-operations",
  intro: "Watch a healthy Post API hide an hour of fanout lag, then see dead letters, a capped fallback, a hot partition and a test probe at work.",
  metrics: [
    { id: "success", label: "Publish success" },
    { id: "age", label: "Fanout age" },
    { id: "probe", label: "Probe" },
  ],
  // "Publish success" is the lesson's word; "Probe" rather than "Probe delay" keeps the three chips inside a 375 px
  // phone, and matches Monitoring's "probe: 40 s".
  // A U on the floor: the write path along lane −1.2 (Post API → Fanout queue → Fanout workers), the read path back
  // along lane +1.2 (Inboxes → Feed service → Reader → Monitoring), meeting at the Inboxes in tier 3. Dead letters
  // stand behind the Inboxes and the Author index in front of them, one at a time. On a wide screen a note over the
  // Inboxes would land on the Dead letters' tag and one over the Author index on the Inboxes' tag, so those two speak
  // through load pills; in step 3 the Fanout workers stay quiet, since their pill would sit on the Dead letters and
  // their note under the resting "post 4602", so the reason goes on the Dead letters as a note, clear above them; no
  // step notes the Feed service, whose note would touch the Inboxes' tag, and the Inboxes' outage shows without a lost
  // read, whose × would land on that tag too. Phone rows: Post API | Monitoring, Fanout queue | Reader, Fanout workers | Feed
  // service, then Dead letters or Author index beside the Inboxes. No step sets `frame`, which would zoom the wide camera
  // too and cut off the parts outside it, so a wide screen always shows every part; a phone frames the step's focus,
  // the three rows (or fewer) its text names, so its labels stay large. Steps 1 and 6 focus nothing and show the U.
  nodes: [
    { id: "api", role: "web", label: "Post API", detail: "auth, limits, commit", at: [0, -1.2] },
    { id: "monitor", role: "monitor", label: "Monitoring", detail: "freshness, lag", at: [0, 1.2] },
    { id: "queue", role: "queue", label: "Fanout queue", detail: "durable", at: [1, -1.2], opts: { items: 1 } },
    { id: "reader", role: "phone", label: "Reader", detail: "home timeline", at: [1, 1.2], opts: { items: 2 } },
    { id: "fanout", role: "fanout", label: "Fanout workers", detail: "20,000 writes/s", at: [2, -1.2], opts: { count: 4 } },
    { id: "feed", role: "web", label: "Feed service", detail: "builds pages", at: [2, 1.2] },
    { id: "inbox", role: "mailbox", label: "Inboxes", detail: "post IDs per reader", at: [3, 0], opts: { items: 2 } },
    { id: "dlq", role: "queue", label: "Dead letters", detail: "poison events", at: [3, -1.7], appear: 2, opts: { items: 0 } },
    { id: "index", role: "index", label: "Author index", detail: "recent posts", at: [3, 1.4], appear: 3 },
  ],
  links: [
    { from: "api", to: "queue" },
    { from: "queue", to: "fanout" },
    { from: "fanout", to: "inbox" },
    { from: "inbox", to: "feed" },
    { from: "feed", to: "reader" },
    { from: "reader", to: "monitor" },
    { from: "fanout", to: "dlq" },
    { from: "feed", to: "index" },
  ],
  steps: [
    {
      title: "Measure the whole path, not just the API",
      short: "Whole-path signals",
      text: "Monitoring tracks eight signals along the whole path: commit success and handoff failures at the Post API, Fanout queue age, the share of followers who see a post within the 1-minute target, first-page latency, cache hit rate, empty feeds and media errors.",
      facts: [["Freshness target", "seen within 1 min"], ["Write path", "commit, handoff, queue age"], ["Read path", "latency, hits, empty feeds"]],
      metrics: { age: "< 1 min" },
      changes: ["+ Signals on the write path", "+ Signals on the read path", "+ Target: seen within 1 min"],
      events: [
        { type: "state", node: "api", light: "work" },
        { type: "state", node: "queue", light: "on", with: true },
        { type: "state", nodes: ["fanout", "inbox"], light: "work", with: true },
        { type: "state", nodes: ["feed", "reader", "monitor"], light: "on", with: true },
        {
          type: "stream", every: 260, with: true, routes: [
            { path: ["api", "queue"], w: 1 },
            { path: ["queue", "fanout", "inbox"], w: 1, kind: "work" },
            { path: ["reader", "feed", "inbox"], w: 2 },
          ],
        },
        { type: "note", node: "monitor", text: "8 signals", gap: 600 },
        { type: "note", node: "api", text: "commit success", gap: 300 },
        { type: "note", node: "queue", text: "queue age", with: true },
        { type: "note", node: "inbox", text: "share seen in 1 min", with: true },
        { type: "note", node: "reader", text: "page latency", with: true },
      ],
    },
    {
      title: "A healthy API can hide an hour of lag",
      short: "Lag as age",
      text: "The Post API reports 99.99% publish success, yet followers see posts an hour late: the oldest Fanout queue job has waited 60 minutes. Kafka’s consumer lag, for example, counts messages behind, so Monitoring converts lag to age before comparing it with the 1-minute target.",
      focus: ["api", "queue", "fanout", "reader", "monitor"],
      facts: [["Publish success", "99.99%"], ["Kafka lag", "messages behind"], ["Oldest job", "60 min, target 1 min"]],
      metrics: { success: "99.99%", age: { n: 60, unit: " min", tone: "hot" } },
      changes: ["~ Post API healthy at 99.99%", "+ Oldest fanout job 60 min", "~ Lag read as age"],
      events: [
        { type: "state", nodes: ["inbox", "feed"], light: "idle" },
        { type: "state", node: "fanout", light: "on", with: true },
        { type: "state", node: "queue", light: "hot", tone: "hot", opts: { items: 4 }, with: true },
        { type: "note", node: "api", text: "99.99% success", tone: "work", with: true },
        {
          type: "stream", every: 300, with: true, routes: [
            { path: ["api", "queue"], w: 3 },
            { path: ["queue", "fanout", "inbox"], w: 1, kind: "quiet" },
          ],
        },
        { type: "note", node: "queue", text: "lag: msgs behind", gap: 500 },
        { type: "state", node: "reader", light: "hot", tone: "hot", gap: 500 },
        { type: "note", node: "reader", text: "an hour late", tone: "hot", with: true },
        { type: "state", node: "monitor", light: "hot", tone: "hot", gap: 500 },
        { type: "note", node: "monitor", text: "oldest: 60 min", tone: "hot", with: true },
      ],
    },
    {
      title: "Poison events go to dead letters",
      short: "Dead letters",
      text: "With the queue caught up, workers retry failed writes, and keys of post and recipient make each repeat harmless. Post 4602 is a poison event: it fails on every attempt, so it moves to Dead letters, and post 4603 behind it still reaches the Inboxes.",
      focus: ["queue", "fanout", "dlq", "inbox"],
      facts: [["Retry key", "post + recipient"], ["Poison event", "post 4602"], ["Next in line", "post 4603 written"]],
      metrics: { age: "< 1 min" },
      changes: ["+ Dead letters", "+ Post 4602 set aside", "~ Post 4603 written"],
      events: [
        { type: "show", nodes: ["dlq"] },
        { type: "state", node: "queue", light: "on", tone: "", opts: { items: 1 }, with: true },
        { type: "state", nodes: ["monitor", "reader"], light: "idle", tone: "", with: true },
        { type: "state", node: "api", light: "idle", with: true },
        { type: "state", node: "inbox", light: "on", with: true },
        { type: "packet", path: ["queue", "fanout"], label: "post 4602" },
        { type: "state", node: "fanout", light: "hot", tone: "hot" },
        { type: "pause", ms: 700 },
        { type: "packet", path: ["fanout", "dlq"], label: "post 4602", kind: "hot" },
        { type: "state", node: "dlq", light: "on", opts: { items: 1 } },
        { type: "note", node: "dlq", text: "4602 always fails", tone: "hot", with: true },
        { type: "state", node: "fanout", light: "work", tone: "", with: true },
        // the posts behind it as traffic: a resting "post 4603" would sit on the Dead letters' tag under reduced motion
        { type: "stream", every: 300, with: true, routes: [{ path: ["queue", "fanout", "inbox"], kind: "work" }] },
        { type: "state", node: "inbox", light: "work", readout: "4603 written", gap: 900 },
      ],
    },
    {
      title: "A capped pull keeps a first page up",
      short: "Bounded fallback",
      text: "The Inboxes store is unavailable. Rather than an empty feed, the Feed service pulls recent posts from the Author index for a degraded first page, if capacity allows, and caps that pull so a broad outage doesn’t overload the post database.",
      focus: ["reader", "feed", "inbox", "index"],
      facts: [["Inbox store", "unavailable"], ["Fallback", "recent posts, capped"], ["Protects", "the post database"]],
      changes: ["− Dead letters", "− Inboxes store down", "+ Capped pull from the index", "~ Degraded first page"],
      events: [
        { type: "hide", nodes: ["dlq"] },
        { type: "show", nodes: ["index"], with: true },
        { type: "state", nodes: ["queue", "fanout"], light: "idle", tone: "", with: true },
        { type: "state", node: "inbox", light: "hot", tone: "hot", readout: "", down: true, with: true },
        { type: "state", nodes: ["feed", "reader"], light: "on", with: true },
        { type: "note", node: "inbox", text: "store unavailable", tone: "hot", with: true },
        { type: "state", node: "index", light: "work", readout: "capped pull", opts: { mark: 4 }, gap: 600 },
        // the reply alone, and only as far as the Feed service, the page going on as traffic: under reduced motion a
        // request would rest on the Author index's pill on a phone, and a reply to the Reader over the Reader's note
        { type: "packet", path: ["index", "feed"], label: "recent posts", kind: "response", gap: 200 },
        { type: "stream", every: 420, with: true, routes: [{ path: ["feed", "reader"], kind: "response" }] },
        { type: "state", node: "reader", light: "work", opts: { items: 1 }, gap: 500 },
        { type: "note", node: "reader", text: "degraded page", tone: "work", with: true },
      ],
    },
    {
      title: "One big post holds a partition 250 s",
      short: "Hot partition",
      text: "Workers write 20,000 inbox entries a second. One post to 5 million followers takes 250 seconds, and other authors’ posts in that partition wait behind it for over four minutes. Partition the work, cap concurrency and monitor per-author hotspots.",
      focus: ["queue", "fanout", "inbox"],
      facts: [["One post", "5M inbox entries"], ["At 20,000/s", "250 s"], ["Same partition", "waits over 4 min"]],
      metrics: { age: { n: 4, unit: "+ min", tone: "hot" } },
      changes: ["− Author index", "+ Post to 5M followers", "+ Partition busy 250 s", "+ Partitions, caps, hotspot watch"],
      events: [
        { type: "hide", nodes: ["index"] },
        { type: "state", node: "inbox", light: "on", tone: "", down: false, with: true },
        { type: "state", node: "feed", light: "idle", with: true },
        { type: "state", node: "reader", light: "idle", opts: { items: 2 }, with: true },
        // the big post is already waiting in the queue, so it starts there
        { type: "packet", path: ["queue", "fanout"], label: "post · 5M followers" },
        { type: "state", node: "fanout", light: "hot", tone: "hot", readout: "20,000/s · 250 s" },
        { type: "stream", every: 200, with: true, routes: [{ path: ["fanout", "inbox"], kind: "hot" }] },
        // the queue shows its partitions here, the big post's one backed up (a hot partition)
        { type: "state", node: "queue", light: "hot", tone: "hot", opts: { items: 1, count: 3, mark: 0 }, gap: 600 },
        // the wait on the Inboxes, not the Fanout queue: under reduced motion the big post rests over a queue note
        { type: "note", node: "inbox", text: "others 4+ min late", tone: "hot", with: true },
      ],
    },
    {
      title: "Probe the delay readers actually get",
      short: "Probe freshness",
      text: "A test account posts every minute, and a test follower reports when each appears: this one after 40 seconds, inside the 1-minute target. Reconciling sampled inboxes against canonical posts catches lost fanout or duplicates at a small read cost. Revisit fanout thresholds from observed activity.",
      facts: [["Test post", "every minute"], ["Seen after", "40 s, target 1 min"], ["Reconcile", "sampled inboxes"]],
      metrics: { age: "< 1 min", probe: { n: 40, unit: " s" } },
      changes: ["+ Test post every minute", "+ Seen after 40 s", "+ Sampled inboxes reconciled", "~ Fanout thresholds from activity"],
      events: [
        { type: "state", node: "reader", label: "Test follower", light: "on" },
        { type: "state", node: "queue", light: "on", tone: "", opts: { items: 1, count: 1 }, with: true },
        { type: "state", node: "fanout", light: "on", tone: "", readout: "", with: true },
        { type: "state", nodes: ["inbox", "feed", "monitor", "api"], light: "on", with: true },
        { type: "note", node: "api", text: "test post every min", with: true },
        { type: "packet", path: ["api", "queue", "fanout", "inbox"], label: "test post" },
        { type: "state", node: "inbox", light: "work" },
        { type: "note", node: "inbox", text: "sample vs canonical", with: true },
        // notes rather than a report from the Test follower: under reduced motion it would rest over Monitoring's note
        { type: "state", node: "reader", light: "work", gap: 500 },
        { type: "note", node: "reader", text: "seen after 40 s", tone: "work", with: true },
        { type: "state", node: "monitor", light: "work", gap: 500 },
        { type: "note", node: "monitor", text: "probe: 40 s", tone: "work", with: true },
      ],
    },
  ],
};
