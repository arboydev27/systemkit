// Reliability Patterns: lessons that play as an animated stage, by diagram id. To add one, write <id>.ts beside this file,
// add its id here and add its line to player.tsx.
export const staged: readonly string[] = [
  "pt-idempotency", "pt-outbox", "pt-retries", "pt-protect", "pt-backpressure", "pt-stampede",
];
