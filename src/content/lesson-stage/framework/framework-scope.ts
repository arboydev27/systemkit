import type { FlowScene } from "../../../lib/lesson-stage/method";

// Turn a broad request into a problem: "build a news feed" becomes an agreed first version, with what can wait and
// what is still a guess written down.
export const frameworkScopeStage: FlowScene = {
  id: "framework-scope",
  kind: "flow",
  intro: "“Build a news feed” can describe many products. Each move narrows it to one problem the first version must solve.",
  rail: { moves: ["Scope", "Requirements", "Estimates", "Blueprint", "Flows", "Iterate", "Deep dive", "Review"], current: 0 },
  lanes: [
    { id: "who", label: "Users" },
    { id: "core", label: "First version" },
    { id: "later", label: "Can wait" },
    { id: "ask", label: "Open questions" },
  ],
  steps: [
    {
      title: "Hear the request, then ask",
      short: "The request",
      text: "A broad name can hide very different systems. Before choosing technology, ask who uses it, which actions matter most and what the first release must support.",
      ask: "“Build a news feed.” Which product is that?",
      options: [{ label: "Ask before drawing anything", settles: "Nothing yet: the name hides many products", costs: "A few minutes of questions" }],
      cards: [
        { lane: "ask", text: "Who posts, who reads?" },
        { lane: "ask", text: "Friends or strangers?" },
        { lane: "ask", text: "How is it ordered?" },
      ],
      changes: ["+ three questions before any boxes"],
    },
    {
      title: "Find out whose feed it is",
      short: "Whose feed",
      text: "Two readings of one request. Recent posts from people you follow is a query: find 200 follows, fetch their latest posts, sort by time, return 20. Ranked videos from strangers needs a recommendation pipeline.",
      ask: "Whose posts fill the feed?",
      options: [
        { label: "Posts from people you follow", settles: "A feed of friends’ recent posts", costs: "A query: 200 follows, sort by time, 20",
          cards: [{ lane: "who", text: "People following friends" }, { lane: "core", text: "Recent posts from follows" }] },
        { label: "Videos ranked from strangers", settles: "A recommendation feed", costs: "Pick from millions and score on every open",
          cards: [{ lane: "who", text: "Viewers of any creator" }, { lane: "core", text: "Ranked videos, any creator" }] },
      ],
      facts: [["Chronological", "A query"], ["Ranked “For You”", "A scoring pipeline"]],
    },
    {
      title: "Name what ships first",
      short: "First release",
      text: "Name the core use cases and list what can wait. A boundary keeps the first version small enough to build and test before it grows.",
      ask: "What must the first release support?",
      options: [
        { label: "Post and read text and photos", settles: "A small first version", costs: "Video and ranking wait for later",
          cards: [{ lane: "core", text: "Post text and photos" }, { lane: "later", text: "Video posts" }, { lane: "later", text: "Ranking" }] },
        { label: "Everything at launch", settles: "No boundary at all", costs: "Build time grows; the wrong thing may ship", trouble: true,
          cards: [{ lane: "core", text: "Everything, at once" }] },
      ],
    },
    {
      title: "Guess, write it down, move on",
      short: "Best guess",
      text: "Questions can become a way to avoid deciding. When nobody can answer, write down your best guess, mark it for confirmation and move on.",
      ask: "Nobody knows how many people will use it. Now what?",
      options: [
        { label: "Write a best guess and move on", settles: "A stated assumption to confirm", costs: "It may change after review",
          cards: [{ lane: "ask", text: "Guess: 1M daily users", open: true }] },
        { label: "Keep asking until sure", settles: "Nothing: the questions never end", costs: "Time spent, and still no design", trouble: true },
      ],
      changes: ["+ one guess, marked to confirm"],
    },
    {
      title: "Skip it when the job is clear",
      short: "When to skip",
      text: "Scoping is for broad requests. A small, well-specified change, such as adding a field to an existing API, already has its boundary, so most of this can be skipped.",
      ask: "Adding one field to an existing API?",
      options: [{ label: "Skip most of the scoping", settles: "A small, well-specified change", costs: "None: the boundary is already set" }],
      changes: ["~ match the questions to the size of the request"],
    },
  ],
};
