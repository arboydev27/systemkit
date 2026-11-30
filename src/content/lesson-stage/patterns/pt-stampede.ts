import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Survive a popular key expiring": Readers ask for product:42 5,000 times a second through 50 App servers, and a
// rebuild takes 200 ms. When the key expires, about 1,000 readers miss before the first rebuild finishes (5,000 × 0.2)
// and all query the Database, which slows it and feeds the spike. Single-flight in each server cuts that to at most 50
// queries; a Redis lock (SET NX + expiry, which frees itself if the holder crashes) cuts it to 1 for the fleet. A TTL
// of 300 s ± 10% spreads many keys over 270–330 s but leaves one hot key a single expiry. Serving stale after a soft
// expiry, while one Refresher rebuilds, means readers don’t wait and the Database sees one query, at the cost of a
// bounded period of old data: fine for a product description, not for a permission check.
export const ptStampedeStage: StageScene = {
  id: "pt-stampede",
  intro: "Watch one hot cache key expire under 5,000 reads a second, then cut the rebuilds from 1,000 to one.",
  metrics: [
    { id: "reads", label: "Reads" },
    { id: "queries", label: "DB queries" },
    { id: "wait", label: "Readers wait" },
  ],
  // The read path fans out as in scaling’s cache stage: Readers, App servers, then the Cache up a lane (hits) and the
  // Database down a lane (misses), so every miss visibly leaves the cache path. Tier 2.2 rather than 2 keeps the App
  // servers’ note clear of the Cache. The Redis lock (lock step) stands up and to the left of the App servers that
  // share it: every slot to the right of the fan makes its link cross app→db or run behind the Cache, and this one
  // keeps the same clean route at every zoom. On a phone it sits beside the App servers. The Refresher (stale step)
  // stands behind the fan, between the two parts it talks to. Phone rows: Readers; Redis lock | App servers; Cache |
  // Database; the Refresher, never more than five parts. Step 6 leaves “1 query” to the DB queries chip: a load pill
  // makes every phone row taller and that step already has four, and a note there meets the Refresher’s tag. The
  // lock’s pill and note stay short because the lock stands at the phone’s left edge and the camera doesn’t count
  // their width.
  nodes: [
    { id: "readers", role: "crowd", label: "Readers", detail: "5,000 reads/s", at: [0, 0] },
    { id: "app", role: "web", label: "App servers", detail: "50 servers", at: [1, 0], opts: { many: true } },
    { id: "cache", role: "cache", label: "Cache", detail: "product:42", at: [2.2, -1] },
    { id: "db", role: "database", label: "Database", detail: "rebuild: 200 ms", at: [2.2, 1] },
    { id: "lock", role: "lock", label: "Redis lock", detail: "SET NX + expiry", at: [0.9, -1.4], appear: 3, opts: { open: true } },
    { id: "refresher", role: "worker", label: "Refresher", detail: "one background job", at: [3.2, -0.5], appear: 5 },
  ],
  links: [
    { from: "readers", to: "app" },
    { from: "app", to: "cache" },
    { from: "app", to: "lock" },
    { from: "app", to: "db" },
    { from: "refresher", to: "db" },
    { from: "refresher", to: "cache" },
  ],
  steps: [
    {
      title: "A hot key expires",
      short: "Hot key expires",
      text: "Readers ask for product:42 at 5,000 reads a second. The App servers find it in the Cache, so the Database sees none of them. Then the key expires, and every read after that misses.",
      facts: [["Reads", "5,000/s"], ["Rebuild", "200 ms"]],
      metrics: { reads: { n: 5000, unit: "/s" }, queries: 0, wait: "no" },
      changes: ["+ 5,000 reads/s of product:42", "~ product:42 expires"],
      events: [
        { type: "state", nodes: ["readers", "app"], light: "on" },
        { type: "state", node: "cache", light: "work", with: true },
        { type: "stream", every: 200, routes: [{ path: ["readers", "app", "cache"], kind: "work" }] },
        { type: "state", node: "cache", light: "on", gap: 1600 },
        { type: "note", node: "cache", text: "product:42 expired", with: true },
        { type: "stream", every: 200, with: true, routes: [{ path: ["readers", "app"] }, { path: ["app", "cache"], kind: "quiet" }] },
      ],
    },
    {
      title: "1,000 readers miss at once",
      short: "Readers stampede",
      text: "Until the first rebuild finishes, every read misses: 5,000 a second for 0.2 s is about 1,000 readers, and all of them query the Database. Those queries slow it, so rebuilds take longer, more readers miss, and the spike feeds itself.",
      facts: [["Misses", "5,000/s × 0.2 s = 1,000"], ["Each miss", "queries the Database"]],
      metrics: { queries: { n: 1000, tone: "hot" }, wait: "for the DB" },
      changes: ["+ About 1,000 misses", "~ 1,000 database queries", "~ Slower DB, more misses"],
      events: [
        {
          type: "stream", every: 140, routes: [
            { path: ["readers", "app"], w: 2 },
            { path: ["app", "cache"], w: 1, kind: "quiet" },
            { path: ["app", "db"], w: 3, kind: "hot" },
          ],
        },
        { type: "note", node: "cache", text: "miss", with: true },
        { type: "state", node: "db", light: "hot", tone: "hot", readout: "1,000 queries", meter: 1, gap: 900 },
        { type: "note", node: "db", text: "spike feeds itself", tone: "hot", gap: 500 },
      ],
    },
    {
      title: "Single-flight: one rebuild per server",
      short: "One per server",
      text: "Single-flight lets one caller rebuild a key while the others wait for that result. Go’s singleflight does this within a process, so each of the 50 App servers sends one rebuild: at most 50 queries, not 1,000.",
      facts: [["Per server", "1 rebuild"], ["50 servers", "at most 50 queries"]],
      metrics: { queries: { n: 50, unit: " max" }, wait: "for one rebuild" },
      changes: ["+ Single-flight in each App server", "~ At most 50 queries, not 1,000"],
      events: [
        { type: "stream", every: 220, routes: [{ path: ["readers", "app"], w: 5 }, { path: ["app", "db"], w: 1 }] },
        { type: "note", node: "app", text: "1 rebuild per server", tone: "work", with: true },
        { type: "packet", path: ["app", "db"], label: "rebuild" },
        { type: "state", node: "db", light: "on", tone: "", readout: "≤ 50 queries", meter: 0.05 },
      ],
    },
    {
      title: "A Redis lock: one rebuild for the fleet",
      short: "Redis lock",
      text: "For one rebuild across the fleet, an App server takes a short-lived lock in Redis with SET NX and an expiry. The holder rebuilds product:42 with one query while the others wait. If the holder crashes, the expiry frees the lock.",
      frame: ["readers", "app", "cache", "lock", "db"],
      facts: [["Lock", "SET NX + expiry"], ["Holder crashes", "the lock frees itself"]],
      metrics: { queries: 1 },
      changes: ["+ Redis lock, held by one server", "~ 1 query for the whole fleet"],
      events: [
        { type: "show", nodes: ["lock"] },
        { type: "state", node: "lock", light: "on", with: true },
        { type: "stream", every: 260, with: true, routes: [{ path: ["readers", "app"] }] },
        { type: "packet", path: ["app", "lock"], label: "SET NX" },
        { type: "state", node: "lock", opts: { open: false }, readout: "1 holder" },
        { type: "note", node: "lock", text: "frees on crash", with: true },
        { type: "packet", path: ["app", "db"], label: "rebuild", gap: 200 },
        { type: "state", node: "db", light: "on", readout: "1 query", meter: null },
      ],
    },
    {
      title: "Jitter spreads many keys, not one",
      short: "Jittered TTL",
      text: "Jittered expiry gives each key a TTL of 300 s plus or minus 10%, so keys loaded together expire between 270 and 330 s and their rebuilds spread out. It helps many keys but not one hot key: product:42 still has a single expiry moment.",
      focus: ["app", "cache", "db"],
      frame: ["readers", "app", "cache", "lock", "db"],
      facts: [["TTL", "300 s ± 10%"], ["Many keys", "expire over 270–330 s"], ["One hot key", "still one expiry"]],
      changes: ["+ Jitter: TTL 300 s ± 10%", "~ Many keys expire over 270–330 s", "~ product:42 still has one expiry"],
      events: [
        { type: "state", node: "lock", opts: { open: true }, readout: "" },
        // The range rides on the Cache’s detail, not a load pill, so only the note floats over the Cache.
        { type: "state", node: "cache", light: "on", detail: "TTL 270–330 s", with: true },
        { type: "state", node: "db", readout: "", with: true },
        // A slow trickle: other keys’ rebuilds, spread over the jitter window instead of arriving together.
        { type: "stream", every: 700, with: true, routes: [{ path: ["app", "db"] }] },
        { type: "note", node: "db", text: "other keys", with: true },
        { type: "note", node: "cache", text: "one hot key: one expiry", gap: 900 },
      ],
    },
    {
      title: "Serve stale while one worker refreshes",
      short: "Serve stale",
      text: "After the soft expiry, readers get the old product:42 at once while one Refresher rebuilds it, so nobody waits and the Database sees one query. The cost is a bounded period of old data: fine for a product description, not for a permission check.",
      focus: ["readers", "app", "cache", "db", "refresher"],
      facts: [["Soft expiry", "serve the old value"], ["Hard expiry", "longer"], ["Not for", "a permission check"]],
      metrics: { queries: 1, wait: "no" },
      changes: ["− Redis lock", "+ Refresher: one background job", "+ Soft expiry: serve the old value", "~ Readers don’t wait"],
      events: [
        { type: "hide", nodes: ["lock"] },
        { type: "show", nodes: ["refresher"], with: true },
        { type: "state", node: "cache", light: "work", detail: "product:42", with: true },
        { type: "state", node: "refresher", light: "on", with: true },
        { type: "stream", every: 200, with: true, routes: [{ path: ["readers", "app", "cache"], kind: "work" }] },
        { type: "note", node: "cache", text: "soft expiry: serve old", tone: "work" },
        { type: "packet", path: ["refresher", "db"], label: "rebuild" },
        { type: "state", node: "db", light: "on" },
        { type: "packet", path: ["refresher", "cache"], label: "SET product:42", kind: "work" },
        { type: "state", node: "refresher", light: "work", with: true },
      ],
    },
  ],
};
