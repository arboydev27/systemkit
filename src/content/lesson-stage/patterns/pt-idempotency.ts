import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Make a retried payment safe": a timeline of four lifelines (Client, Payments API, Database, Payment provider;
// the API's calls to the provider cross the Database's rail). A POST /charges for $40 is charged but its 200 OK is lost,
// and a blind retry charges a second time. Replayed with key 7f3a (one value the Client makes for this checkout): the key
// row commits as in progress before the provider call, the call carries the key, and the API crashes before saving.
// Replayed from the restart, with the row still in progress: recovery repeats the call with the same key, so the provider
// dedupes and the row saves the 200. Replayed from the saved row: a retry with 7f3a gets the saved 200 (a 409 while still
// in progress); replayed again, the same key asking for $400 is rejected by the request hash. Charges counts provider
// charges: 1, 2 (hot), then 0 and 1 from the keyed replay on.
// The clock runs (no ticks). Runs of 8, 5.5, 3.5, 4.5 and 4.5 beats: provider marks and the closing mark take no time
// (`dur: 0`), and steps 5 and 7 replay on their own, because steps 3–5 as one run put eleven pills and marks on a 375
// phone. Steps 1–2 set the scale: at 8 beats the parts keep the size they had at 7.5. A `state` runs after the timeline
// item it belongs with, never `with: true` beside it, so the item's end doesn't undo it. Steps 5, 6 and 7 lead with a
// `state`, so their chips keep the step before's values until the step settles.
export const ptIdempotencyStage: StageScene = {
  id: "pt-idempotency",
  layout: "timeline",
  intro: "Watch a $40 charge lose its reply and get retried, first with no key, then with one key reused on every attempt.",
  metrics: [
    { id: "charges", label: "Charges" },
    { id: "row", label: "Key row" },
    { id: "sees", label: "Client sees" },
  ],
  nodes: [
    { id: "client", role: "client", label: "Client", detail: "checkout page", at: [0, 0] },
    { id: "api", role: "web", label: "Payments API", detail: "POST /charges", at: [1, 0] },
    { id: "db", role: "database", label: "Database", detail: "charges + keys", at: [2, 0] },
    { id: "provider", role: "external", label: "Payment provider", detail: "dedupes by key", at: [3, 0] },
  ],
  links: [],
  steps: [
    {
      title: "The reply is lost, not the charge",
      short: "Reply lost",
      text: "The Client sends POST /charges for $40. The Payments API charges it at the Payment provider, but the 200 OK never reaches the Client, which times out. From where the Client stands, the charge may have failed, or succeeded with the response lost.",
      focus: ["client", "api", "provider"],
      metrics: { charges: 1, row: "none", sees: "timeout" },
      changes: ["+ Provider charges $40", "+ 200 OK lost", "+ Client times out"],
      events: [
        { type: "packet", path: ["client", "api"], label: "POST $40" },
        { type: "packet", path: ["api", "provider"], label: "charge $40" },
        { type: "mark", node: "provider", text: "charged $40", tone: "work", dur: 0 },
        { type: "packet", path: ["provider", "api"], label: "200", kind: "response" },
        { type: "packet", path: ["api", "client"], label: "200 OK", kind: "hot", lost: true },
        { type: "mark", node: "client", text: "timeout", tone: "hot" },
      ],
    },
    {
      title: "A blind retry charges twice",
      short: "Blind retry",
      text: "Not retrying might leave the order unpaid, so the Client sends the same $40 again. Nothing marks it as a repeat, so the Payments API charges again and the Payment provider bills the customer twice.",
      focus: ["client", "api", "provider"],
      metrics: { charges: { n: 2, tone: "hot" } },
      facts: [["Don’t retry", "order may be unpaid"], ["Retry blindly", "billed twice"]],
      changes: ["+ Second $40 charge"],
      events: [
        // the retry leaves a beat and a half after the timeout, so on a 375 phone its pill rests clear of the lost reply’s ×
        { type: "packet", path: ["client", "api"], label: "retry · $40", t: 6 },
        { type: "packet", path: ["api", "provider"], label: "charge $40" },
        { type: "mark", node: "provider", text: "charged again", tone: "hot", dur: 0 },
      ],
    },
    {
      title: "Commit the key row before charging",
      short: "Key row first",
      text: "Replay it with a key the Client makes once for this checkout, 7f3a, and sends on every attempt. The Payments API inserts the key row as in progress and commits, in the Database that holds the charge: a separate cache can lose or evict it.",
      focus: ["client", "api", "db"],
      metrics: { charges: 0, row: "in progress", sees: "waiting" },
      facts: [["Unique on", "(account_id, key)"], ["Key", "one per checkout"]],
      changes: ["+ Key 7f3a", "+ Key row in progress"],
      events: [
        { type: "rewind" },
        // half a beat in, as the requests of steps 6 and 7 leave after their t-0 mark, and short like "charge $40 · 7f3a":
        // at t 0, or as "POST $40 · key 7f3a", the pill rests against the Client’s tag on a 375 phone
        { type: "packet", path: ["client", "api"], label: "POST $40 · 7f3a", t: 0.5 },
        { type: "packet", path: ["api", "db"], label: "INSERT 7f3a" },
        { type: "mark", node: "db", text: "commit", tone: "work" },
        { type: "span", id: "row", node: "db", label: "in progress", tone: "work" },
      ],
    },
    {
      title: "The charge carries the key, then a crash",
      short: "Charge with key",
      text: "The Payments API calls the Payment provider with key 7f3a, so the provider can deduplicate too. The provider charges $40 and answers, but the Payments API crashes before saving the response. The key row still says in progress, and the Client times out.",
      metrics: { charges: 1, sees: "timeout" },
      changes: ["+ Provider charges $40", "− Payments API crashes", "~ Key row still in progress"],
      events: [
        { type: "packet", path: ["api", "provider"], label: "charge $40 · 7f3a" },
        { type: "mark", node: "provider", text: "charged $40", tone: "work", dur: 0 },
        { type: "packet", path: ["provider", "api"], label: "200", kind: "response" },
        { type: "mark", node: "api", text: "crash before save", tone: "hot" },
        { type: "mark", node: "client", text: "timeout", tone: "hot", with: true },
        { type: "state", node: "api", light: "hot", tone: "hot", down: true, gap: 0 },
      ],
    },
    {
      title: "Recovery repeats the call, same key",
      short: "Recover by key",
      text: "On restart the row still says in progress. Recovery asks the provider what happened, or repeats the call with the same key, as here: the Payment provider sees 7f3a and returns the first result, with no second charge. The 200 is saved on the row.",
      focus: ["api", "db", "provider"],
      metrics: { row: "200 saved" },
      changes: ["~ Payments API back up","+ Provider dedupes 7f3a", "~ Key row: 200 saved"],
      events: [
        // replayed from the restart: the row is in progress from t 0, and the recovery call leaves half a beat after the
        // restart mark, so on a wide screen the span's label sits clear of the call's line
        { type: "state", node: "api", light: "on", tone: "", down: false },
        { type: "rewind" },
        { type: "span", id: "row", node: "db", label: "in progress", tone: "work", t: 0 },
        { type: "mark", node: "api", text: "restart", t: 0 },
        { type: "packet", path: ["api", "provider"], label: "charge $40 · 7f3a" },
        { type: "mark", node: "provider", text: "deduped by key", tone: "work", dur: 0 },
        { type: "packet", path: ["provider", "api"], label: "200", kind: "response" },
        { type: "packet", path: ["api", "db"], label: "save 200" },
        { type: "span", id: "row", end: true },
        { type: "mark", node: "db", text: "7f3a: 200 saved", tone: "work", dur: 0 },
      ],
    },
    {
      title: "A retry gets the saved response",
      short: "Saved reply",
      text: "Replay from the saved row. The Client sends key 7f3a again; the insert hits the unique constraint, so the Payments API returns the row’s saved 200 without calling the provider. Had the first attempt still been in progress, the retry would get a 409.",
      focus: ["client", "api", "db"],
      metrics: { sees: "200 · $40" },
      facts: [["Row saved", "replay its 200"], ["Still in progress", "409"]],
      changes: ["+ Retry with key 7f3a", "~ Client gets the saved 200"],
      events: [
        { type: "state", node: "api", light: "idle" },
        { type: "rewind" },
        { type: "mark", node: "db", text: "7f3a: 200 saved", tone: "work", t: 0 },
        { type: "packet", path: ["client", "api"], label: "retry · key 7f3a" },
        { type: "packet", path: ["api", "db"], label: "INSERT 7f3a" },
        { type: "packet", path: ["db", "api"], label: "row exists: 200", kind: "response" },
        { type: "packet", path: ["api", "client"], label: "200 · $40", kind: "response" },
      ],
    },
    {
      title: "A changed amount is rejected",
      short: "Mismatch rejected",
      text: "Key 7f3a now asks for $400. The row keeps the request’s hash, so the mismatch is rejected rather than replayed. The cost is a row per request and an in-progress state to recover. Setting a status to shipped is already idempotent: no key needed.",
      focus: ["client", "api", "db"],
      metrics: { sees: "rejected" },
      facts: [["Row holds", "key, hash, response"], ["Keep keys", "longer than retries"]],
      changes: ["+ Same key, $400", "+ Rejected: hash differs"],
      events: [
        // the API is already idle: the state only keeps "Client sees" at the saved 200 until the rejection lands
        { type: "state", node: "api", light: "idle" },
        { type: "rewind" },
        { type: "mark", node: "db", text: "7f3a: 200 saved", tone: "work", t: 0 },
        { type: "packet", path: ["client", "api"], label: "POST $400 · 7f3a" },
        { type: "packet", path: ["api", "db"], label: "INSERT 7f3a" },
        { type: "packet", path: ["db", "api"], label: "hash differs", kind: "response" },
        // the key check doing its job, so ink, as pt-backpressure’s queue-full error
        { type: "packet", path: ["api", "client"], label: "rejected: mismatch" },
      ],
    },
  ],
};
