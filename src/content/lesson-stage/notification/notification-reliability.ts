import type { StageScene } from "../../../lib/lesson-stage/types";

// PLACEHOLDER: replaced by the lesson's scene.
export const notificationReliabilityStage: StageScene = {
  id: "notification-reliability",
  intro: "Placeholder.",
  nodes: [
    { id: "a", role: "client", label: "Client", at: [0, 0] },
    { id: "b", role: "web", label: "Server", at: [1, 0] },
  ],
  links: [{ from: "a", to: "b" }],
  steps: [
    { title: "Placeholder 1", short: "Step 1", text: "Placeholder step.", events: [{ type: "packet", path: ["a", "b"], label: "request" }] },
    { title: "Placeholder 2", short: "Step 2", text: "Placeholder step.", events: [{ type: "packet", path: ["a", "b"], label: "request" }] },
    { title: "Placeholder 3", short: "Step 3", text: "Placeholder step.", events: [{ type: "packet", path: ["a", "b"], label: "request" }] },
  ],
};
