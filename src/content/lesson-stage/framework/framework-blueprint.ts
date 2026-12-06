import type { FlowScene } from "../../../lib/lesson-stage/method";

// Draw the smallest useful blueprint: a photo-sharing service's first boxes, each with a reason, and what waits.
export const frameworkBlueprintStage: FlowScene = {
  id: "framework-blueprint",
  kind: "flow",
  intro: "A first blueprint for a photo-sharing service. A box joins only when it has a stated reason; everything else waits.",
  rail: { moves: ["Scope", "Requirements", "Estimates", "Blueprint", "Flows", "Iterate", "Deep dive", "Review"], current: 3 },
  lanes: [
    { id: "box", label: "Boxes" },
    { id: "path", label: "Data paths" },
    { id: "why", label: "Why it’s there" },
    { id: "later", label: "Not yet" },
  ],
  steps: [
    {
      title: "Start at the service boundary",
      short: "The boundary",
      text: "A blueprint shows the major components and the data moving between them. Start with clients and the service boundary: who sends a request and who answers.",
      ask: "What goes on the page first?",
      options: [{ label: "Clients and the API service", settles: "Who calls whom", costs: "Nothing inside the service yet" }],
      cards: [
        { lane: "box", text: "Client" },
        { lane: "box", text: "API service" },
        { lane: "path", text: "Client → API" },
      ],
    },
    {
      title: "Keep records where they’re queried",
      short: "Records",
      text: "Post records are small and queried in many ways: by author, by time, by id. Postgres is good at exactly that.",
      ask: "Where do post records live?",
      options: [
        { label: "Postgres", settles: "Small records, queried many ways", costs: "One more box to run",
          cards: [{ lane: "box", text: "Postgres: post records" }, { lane: "path", text: "API → Postgres" }, { lane: "why", text: "Records queried many ways" }] },
        { label: "An object store, by key", settles: "One cheap store for everything", costs: "Records can only be fetched by key", trouble: true,
          cards: [{ lane: "box", text: "S3 for records too" }, { lane: "path", text: "API → S3" }] },
      ],
    },
    {
      title: "Put image bytes in an object store",
      short: "Image bytes",
      text: "Large files fetched by key belong in an object store such as S3, which is cheaper and simpler for them than a database.",
      ask: "Where do the image bytes go?",
      options: [
        { label: "S3, fetched by key", settles: "Cheap, simple storage for big files", costs: "A second store to keep in step",
          cards: [{ lane: "box", text: "S3: image bytes" }, { lane: "why", text: "Big files fetched by key" }] },
        { label: "Postgres, as blobs", settles: "One store for everything", costs: "Big files bloat the database", trouble: true,
          cards: [{ lane: "why", text: "Images inside Postgres" }] },
      ],
    },
    {
      title: "Add a CDN only if numbers say so",
      short: "A CDN?",
      text: "A CDN, a network of caches near users, joins the drawing only if estimates justify it, say 50 TB of image transfer a day.",
      ask: "Does a CDN join the drawing?",
      options: [
        { label: "Yes: 50 TB of images a day", settles: "Caches near users carry the transfer", costs: "Another layer and its cache rules",
          cards: [{ lane: "box", text: "CDN for images" }, { lane: "why", text: "50 TB/day of transfer" }] },
        { label: "Not yet: transfer is small", settles: "One box fewer", costs: "Revisit when transfer grows",
          cards: [{ lane: "later", text: "CDN, when transfer grows", open: true }] },
      ],
    },
    {
      title: "Make every box earn its place",
      short: "Earn its place",
      text: "If you cannot state what a box is for, remove it. A queue with no clear role makes the drawing look complete while explaining nothing.",
      ask: "A queue nobody can explain. Keep it?",
      options: [{ label: "Remove it until it has a role", settles: "Every box has a stated reason", costs: "Add it back when a flow needs it" }],
      cards: [{ lane: "later", text: "Queue: no role yet" }],
    },
    {
      title: "Treat it as a hypothesis",
      short: "A hypothesis",
      text: "A box called “database” is enough while the open question is the request path. The cost of staying high-level is that one box can hide the hardest problem, which is what the deep dive is for.",
      ask: "Is a box called “database” detailed enough?",
      options: [{ label: "Yes, while paths are the question", settles: "Schemas wait for the deep dive", costs: "One box may hide the hardest part" }],
      cards: [{ lane: "later", text: "Schemas, for the deep dive" }],
      changes: ["~ the blueprint goes to review as a proposal"],
    },
  ],
};
