import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Keep media off the post row": a 15-minute presigned URL for uploads/v91, a 5 MB PUT straight to Object storage, 3 variants such as 720p, post 4417 as a 1 KB row with key v91 (a page of 20 = 20 KB, not 100 MB), URLs on the page and bytes from the CDN, 5-minute signed links, then orphan uploads/v92 (expires after 1 day), a pending video and a deleted post's old link.
export const feedMediaStage: StageScene = {
  id: "feed-media",
  intro: "Watch a 5 MB video take its own path to storage and a CDN while the post row keeps only its key.",
  metrics: [
    { id: "row", label: "Post row" },
    { id: "page", label: "Page query" },
    { id: "link", label: "Link valid" },
  ],
  // Post rows along lane −0.75 (Author → Post API → Post store), bytes along lane +0.75 (Object storage → Media
  // processor), each target one tier right of its sender. From step 5 the read side takes over: the Author, Post API
  // and Media processor leave, Object storage moves into the processor's place, the Feed service stands in the Post
  // API's and the CDN in Object storage's, and the Reader stands between the lanes, so its two cables fork up and down
  // to them (a CDN in the Reader's own tier wraps its cable round the Reader's tag to the stage's edge, and one in the
  // Reader's lane runs its replies over the Feed service's tag). Lanes 1.5 apart keep a phone's two columns at full
  // size. On a wide screen a note over the bytes row would cover the tags above it, so those parts speak through pills,
  // kept short so a phone's columns stay narrow.
  // Phone rows, steps 1–4: Author | –; Post API | Object storage; Post store | Media processor.
  // Phone rows, steps 5–7: Reader (centred); Feed service | CDN; Post store | Object storage.
  nodes: [
    { id: "author", role: "client", label: "Author", detail: "publishes posts", at: [0, -0.75] },
    { id: "api", role: "web", label: "Post API", detail: "presigns uploads", at: [1, -0.75] },
    { id: "posts", role: "database", label: "Post store", detail: "canonical posts", at: [2, -0.75] },
    { id: "storage", role: "storage", label: "Object storage", detail: "originals, variants", at: [1, 0.75] },
    { id: "processor", role: "transcoder", label: "Media processor", detail: "scan, resize, encode", at: [2, 0.75], appear: 2, opts: { count: 3 } },
    { id: "reader", role: "phone", label: "Reader", detail: "home timeline", at: [0, 0], appear: 4, opts: { items: 0 } },
    { id: "feed", role: "web", label: "Feed service", detail: "builds pages", at: [1, -0.75], appear: 4 },
    { id: "cdn", role: "cdn", label: "CDN", detail: "caches near readers", at: [1, 0.75], appear: 4 },
  ],
  links: [
    { from: "author", to: "api" },
    { from: "author", to: "storage" },
    { from: "api", to: "posts" },
    { from: "storage", to: "processor" },
    { from: "reader", to: "feed" },
    { from: "feed", to: "posts" },
    { from: "reader", to: "cdn" },
    { from: "cdn", to: "storage" },
  ],
  steps: [
    {
      title: "The API grants a one-object upload URL",
      short: "Upload URL",
      text: "The Author asks the Post API where to upload a 5 MB video. The API answers with a presigned URL: permission to write one object, uploads/v91, for 15 minutes. The bytes themselves take another path.",
      focus: ["author", "api"],
      frame: ["author", "api", "posts", "storage", "processor"],
      facts: [["Object", "uploads/v91"], ["Valid for", "15 minutes"]],
      changes: ["+ Presigned URL for uploads/v91", "~ Valid for 15 minutes"],
      events: [
        // the reply alone: a request on the same short cable would rest over it with reduced motion
        { type: "state", node: "author", light: "on" },
        { type: "state", node: "api", light: "on" },
        { type: "note", node: "api", text: "1 object · 15 min", with: true },
        { type: "packet", path: ["api", "author"], label: "uploads/v91", kind: "response" },
        { type: "state", node: "api", light: "work" },
        { type: "note", node: "author", text: "presigned URL", tone: "work", with: true },
      ],
    },
    {
      title: "Bytes go straight to object storage",
      short: "Direct upload",
      text: "The Author sends the 5 MB video straight to Object storage, a service such as S3 that stores large files by key, with a PUT to uploads/v91. The bytes never pass through the Post API.",
      focus: ["author", "api", "storage"],
      frame: ["author", "api", "posts", "storage", "processor"],
      facts: [["Key", "uploads/v91"], ["Size", "5 MB"]],
      changes: ["+ 5 MB original at uploads/v91", "~ No bytes through the Post API"],
      events: [
        { type: "state", node: "api", light: "idle" },
        { type: "note", node: "api", text: "no video bytes", with: true },
        // the readout before the PUT, so with reduced motion the message rests clear of it
        { type: "state", node: "storage", readout: "5 MB original" },
        { type: "packet", path: ["author", "storage"], label: "PUT · 5 MB" },
        { type: "state", node: "storage", light: "work" },
      ],
    },
    {
      title: "Variants are ready before a post uses them",
      short: "Make variants",
      text: "The Media processor reads uploads/v91, scans it, resizes it and transcodes it into 3 variants, such as 720p, which it writes back to Object storage. Normally a post references the video only once its variants are ready.",
      focus: ["storage", "processor"],
      frame: ["author", "api", "posts", "storage", "processor"],
      facts: [["Source", "uploads/v91"], ["Variants", "3, such as 720p"]],
      changes: ["+ Media processor", "+ 3 variants of v91", "~ Ready before any post"],
      events: [
        // the pill on the processor, whose right is free: on Object storage it would run into the processor
        { type: "state", node: "author", light: "idle" },
        { type: "state", node: "storage", light: "on", readout: "", with: true },
        { type: "state", node: "processor", light: "on", readout: "reads uploads/v91", with: true },
        { type: "pause", ms: 700 },
        { type: "state", node: "processor", light: "work", readout: "3 variants ready" },
        { type: "packet", path: ["processor", "storage"], label: "3 variants", kind: "work" },
        { type: "state", node: "storage", light: "work" },
      ],
    },
    {
      title: "The post row keeps a key, not the bytes",
      short: "Key, not bytes",
      text: "The Author publishes post 4417, and the Post API commits 1 KB of metadata to the Post store: owner, text and the key v91. A page of 20 posts reads 20 KB; with the 5 MB video in every row, it would move 100 MB.",
      focus: ["author", "api", "posts"],
      frame: ["author", "api", "posts", "storage", "processor"],
      facts: [["Page of 20", "20 KB"], ["Video in rows", "100 MB"]],
      metrics: { row: { n: 1, unit: " KB" }, page: { n: 20, unit: " KB" } },
      changes: ["+ Post 4417: 1 KB with key v91", "~ No video bytes in the row", "+ A page of 20: 20 KB"],
      events: [
        { type: "state", nodes: ["storage", "processor"], light: "idle", readout: "" },
        { type: "state", node: "author", light: "on", with: true },
        { type: "packet", path: ["author", "api", "posts"], label: "post 4417" },
        // the note on the Post API: with reduced motion the post rests just over the Post store on a phone, where it
        // would cover a note or a pill
        { type: "state", node: "posts", light: "work" },
        { type: "note", node: "api", text: "key v91 only", tone: "work", with: true },
      ],
    },
    {
      title: "The page carries URLs; the CDN sends bytes",
      short: "Deliver bytes",
      text: "A Reader opens the feed. The Feed service returns posts with media URLs, never the bytes, and the phone fetches v91 in 720p from the CDN, a set of caches near readers. Object storage keeps the durable original and variants.",
      focus: ["reader", "feed", "cdn"],
      frame: ["reader", "feed", "posts", "storage", "cdn"],
      facts: [["Page", "posts + media URLs"], ["Bytes", "from the CDN"]],
      changes: ["− Author, Post API, Media processor", "+ Reader, Feed service, CDN", "+ Page with media URLs", "+ 720p bytes from the CDN"],
      events: [
        // the swap: hide, then Object storage moves into the processor's place before the read side arrives
        { type: "hide", nodes: ["author", "api", "processor"] },
        { type: "show", nodes: ["reader", "feed", "cdn"], at: { storage: [2, 0.75] } },
        { type: "state", node: "posts", light: "idle", readout: "" },
        { type: "packet", path: ["feed", "reader"], label: "posts + URLs", kind: "response" },
        { type: "state", node: "reader", light: "on", opts: { items: 3 } },
        { type: "note", node: "feed", text: "URLs, not bytes", with: true },
        { type: "state", node: "cdn", light: "work", readout: "serves 720p" },
        { type: "packet", path: ["cdn", "reader"], label: "v91 · 720p bytes", kind: "response" },
        { type: "state", node: "reader", light: "work" },
      ],
    },
    {
      title: "Private media needs short-lived signed links",
      short: "Signed links",
      text: "For private media, the Feed service checks who may see v91, then signs a CDN URL valid for 5 minutes, as CloudFront signed URLs do. The CDN serves v91 only with a valid signature. Every page needs fresh links, and a leaked link works until it expires.",
      focus: ["reader", "feed", "cdn"],
      frame: ["reader", "feed", "posts", "storage", "cdn"],
      facts: [["Signed for", "5 minutes"], ["Leaked link", "works until expiry"]],
      metrics: { link: { n: 5, unit: " min" } },
      changes: ["+ Signed URL for 5 minutes", "~ The CDN checks the signature", "~ Fresh links on every page"],
      events: [
        { type: "state", nodes: ["reader", "cdn"], light: "idle", readout: "" },
        { type: "state", node: "feed", light: "on", with: true },
        { type: "note", node: "feed", text: "check, then sign", with: true },
        { type: "packet", path: ["feed", "reader"], label: "signed URL · 5 min", kind: "response" },
        { type: "state", node: "reader", light: "on" },
        { type: "state", node: "cdn", light: "work", readout: "signature valid" },
        { type: "packet", path: ["cdn", "reader"], label: "v91 · 720p bytes", kind: "response" },
        { type: "state", node: "reader", light: "work" },
      ],
    },
    {
      title: "Leftovers and deletes need rules",
      short: "Cleanup rules",
      text: "Pick a case. Publish fails: uploads/v92 has no post, so a lifecycle rule expires it after 1 day. Still processing: the Reader sees an explicit pending state. Post deleted: the CDN must refuse v91’s old link within the revocation window.",
      frame: ["reader", "feed", "posts", "storage", "cdn"],
      facts: [["Orphan upload", "expires after 1 day"], ["Slow processing", "shown as pending"], ["Deleted post", "revoked in a window"]],
      changes: ["+ Orphans expire after 1 day", "+ Pending state while processing", "+ Revocation window for deletes"],
      events: [
        { type: "state", nodes: ["reader", "feed", "cdn"], light: "idle", readout: "" },
      ],
      control: {
        label: "Case",
        options: [
          {
            label: "Publish fails",
            events: [
              { type: "state", node: "posts", light: "on", readout: "no post uses v92" },
              { type: "state", node: "storage", light: "on", detail: "orphan uploads/v92", readout: "1-day expiry", with: true },
            ],
          },
          {
            label: "Still processing",
            events: [
              { type: "state", node: "storage", light: "on", readout: "720p not ready" },
              { type: "state", node: "reader", light: "on", opts: { items: 2 }, with: true },
              { type: "note", node: "reader", text: "video pending", with: true },
            ],
          },
          {
            label: "Post deleted",
            events: [
              { type: "state", node: "posts", light: "on", readout: "4417 deleted" },
              { type: "packet", path: ["reader", "cdn"], label: "old link", lost: true },
              { type: "state", node: "cdn", light: "on", readout: "v91 revoked" },
            ],
          },
        ],
      },
    },
  ],
};
