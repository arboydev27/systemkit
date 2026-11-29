import type { StageScene } from "../../../lib/lesson-stage/types";

// Lesson "Define the promise and estimate demand": link x7Kp2Qa made and opened, the contract, then 30M links a day as 350 writes/s against 8,700 redirects/s (26,000 at peak), 55 billion mappings and 6.6 TB in 5 years, and 500 a day under 2 million in 10.
export const urlScopeStage: StageScene = {
  id: "url-scope",
  intro: "Watch one link get created and opened, then scale both actions to 30 million links a day.",
  metrics: [{ id: "writes", label: "Writes" }, { id: "redirects", label: "Redirects" }, { id: "mappings", label: "Mappings" }],
  nodes: [
    { id: "creator", role: "client", label: "Creator", detail: "submits a long URL", at: [0, -1] },
    { id: "create", role: "web", label: "Create service", detail: "POST /links", at: [1, -1] },
    { id: "db", role: "database", label: "Mapping database", detail: "key → destination", at: [2.6, -0.55] },
    { id: "visitor", role: "client", label: "Visitor", detail: "opens a short link", at: [0, 1], appear: 1 },
    { id: "redirect", role: "web", label: "Redirect service", detail: "GET /{key}", at: [1, 1], appear: 1 },
  ],
  links: [
    { from: "creator", to: "create" },
    { from: "create", to: "db" },
    { from: "visitor", to: "redirect" },
    { from: "redirect", to: "db" },
  ],
  steps: [
    {
      title: "Creating a link stores one mapping",
      short: "Create a link",
      text: "A creator posts a long URL to the Create service. It stores one mapping, a record pairing short key x7Kp2Qa with that URL, in the Mapping database and answers 201 with the short link.",
      metrics: { writes: 1, redirects: 0, mappings: 1 },
      changes: ["+ Mapping x7Kp2Qa", "~ Creator has the short link"],
      events: [
        { type: "packet", path: ["creator", "create"], label: "POST /links" },
        { type: "state", node: "create", light: "on" },
        { type: "packet", path: ["create", "db"], label: "INSERT x7Kp2Qa" },
        { type: "state", node: "db", light: "work" },
        { type: "note", node: "db", text: "x7Kp2Qa → long URL", tone: "work", with: true },
        { type: "packet", path: ["create", "creator"], label: "201 · short link", kind: "response" },
        { type: "state", node: "create", light: "work", with: true },
        { type: "state", node: "creator", detail: "has the short link" },
      ],
    },
    {
      title: "Opening the link reads that mapping",
      short: "Open the link",
      text: "A visitor opens the short link. The Redirect service reads mapping x7Kp2Qa from the same Mapping database and sends the visitor on to the long URL. One stored mapping serves every later open.",
      focus: ["visitor", "redirect", "db"],
      frame: ["creator", "create", "db", "visitor", "redirect"],
      metrics: { redirects: 1 },
      changes: ["+ Visitor and Redirect service", "+ GET /x7Kp2Qa", "~ Sent to the long URL"],
      events: [
        { type: "show", nodes: ["visitor", "redirect"] },
        { type: "state", nodes: ["create", "db"], light: "idle", with: true },
        { type: "packet", path: ["visitor", "redirect"], label: "GET /x7Kp2Qa" },
        { type: "packet", path: ["redirect", "db"], label: "SELECT x7Kp2Qa", gap: 160 },
        { type: "state", node: "redirect", light: "on", with: true },
        { type: "packet", path: ["db", "redirect"], label: "row", kind: "response", gap: 160 },
        { type: "note", node: "db", text: "read: x7Kp2Qa → long URL", tone: "work", with: true },
        { type: "packet", path: ["redirect", "visitor"], label: "302 · Location", kind: "response", gap: 160 },
        { type: "state", node: "redirect", light: "work", with: true },
        { type: "state", node: "visitor", detail: "sent to the long URL" },
      ],
    },
    {
      title: "Agree the link contract before sizing it",
      short: "Link contract",
      text: "The link contract shapes storage, redirects and abuse controls. Each open question sits on its part: allowed schemes such as https and custom aliases on the Create service, lifetime and edits on the Mapping database, click counting on the Redirect service.",
      facts: [["X’s t.co", "screens, counts clicks"], ["Bookmark tool", "needs neither"]],
      changes: ["+ Link contract questions", "~ Shapes storage and redirects"],
      events: [
        { type: "state", nodes: ["create", "redirect"], light: "idle" },
        { type: "note", node: "create", text: "schemes? aliases?", with: true },
        { type: "note", node: "db", text: "lifetime? editable?", with: true },
        { type: "note", node: "redirect", text: "count clicks?", with: true },
      ],
    },
    {
      title: "Creation runs about 350 writes a second",
      short: "Write rate",
      text: "Now suppose, as an example, 30 million links a day. Spread over the 86,400 seconds in a day, that is about 350 writes a second into the Create service, each adding one mapping to the Mapping database.",
      focus: ["creator", "create", "db"],
      frame: ["creator", "create", "db", "visitor", "redirect"],
      metrics: { writes: { n: 350, unit: "/s" }, mappings: "+30M a day" },
      changes: ["~ 30 million links a day", "+ About 350 writes/s"],
      events: [
        { type: "state", node: "creator", label: "Creators", detail: "30M links a day", opts: { many: true } },
        { type: "state", node: "create", light: "on", readout: "350 writes/s", with: true },
        { type: "stream", every: 520, routes: [{ path: ["creator", "create", "db"] }] },
      ],
    },
    {
      title: "Redirects run about 8,700 a second",
      short: "Read rate",
      text: "Each link is opened 25 times, so 750 million opens a day make about 8,700 redirects a second. In the traffic shown, one creation passes for every 25 redirects. The system is read-heavy.",
      metrics: { redirects: { n: 8700, unit: "/s" } },
      changes: ["~ 25 opens per link", "+ About 8,700 redirects/s"],
      events: [
        { type: "state", node: "visitor", label: "Visitors", detail: "25 opens per link", opts: { many: true } },
        { type: "state", node: "redirect", light: "on", readout: "8,700 reads/s", with: true },
        {
          type: "stream", every: 200, routes: [
            { path: ["visitor", "redirect", "db"], w: 25 },
            { path: ["creator", "create", "db"], w: 1 },
          ],
        },
      ],
    },
    {
      title: "Plan for a peak three times the average",
      short: "Peak hour",
      text: "Traffic isn’t flat across the day. If the busiest hour runs at three times the average, the Redirect service must handle about 26,000 redirects a second. Plan capacity for that peak, not the 8,700 average.",
      focus: ["visitor", "redirect", "db"],
      frame: ["creator", "create", "db", "visitor", "redirect"],
      facts: [["Average", "8,700/s"], ["Busiest hour, 3×", "26,000/s"]],
      metrics: { redirects: { n: 26000, unit: "/s" } },
      changes: ["~ Busiest hour: 3× average", "+ About 26,000 redirects/s"],
      events: [
        { type: "state", node: "visitor", detail: "busiest hour" },
        { type: "state", node: "redirect", readout: "26,000/s at peak", with: true },
        {
          type: "stream", every: 80, routes: [
            { path: ["visitor", "redirect", "db"], w: 25 },
            { path: ["creator", "create", "db"], w: 1 },
          ],
        },
      ],
    },
    {
      title: "Five years leaves 55 billion mappings",
      short: "Storage size",
      text: "Thirty million links a day for five years makes about 55 billion mappings. At 120 bytes of destination text each, that is about 6.6 TB of raw text, before keys, indexes, metadata, replicas and overhead. These figures are an example, not a measurement.",
      focus: ["db"],
      frame: ["creator", "create", "db", "visitor", "redirect"],
      facts: [["Per URL", "120 bytes"], ["Kept", "5 years"]],
      metrics: { mappings: "55 billion" },
      changes: ["+ About 55 billion mappings", "+ About 6.6 TB of raw text", "~ Overhead comes on top"],
      events: [
        { type: "state", node: "db", light: "on", detail: "55 billion mappings", opts: { level: 0.85 } },
        { type: "note", node: "db", text: "6.6 TB before overhead" },
      ],
    },
    {
      title: "Small demand fits one database",
      short: "Small demand",
      text: "The same sums can rule complexity out. At 500 links a day, an internal tool’s load, mappings stay under 2 million in ten years and fit one Postgres instance. Sharding and a dedicated key service would only add cost. Switch to 30 million to compare.",
      facts: [["500 a day", "< 2 million, 10 years"], ["30M a day", "about 55 billion, 5 years"]],
      events: [],
      control: {
        label: "Links a day",
        // The small case plays first, so the step opens on its point: the tank drains from step 7's 55 billion.
        options: [
          {
            label: "500",
            metrics: { writes: "500 a day", redirects: "low", mappings: "< 2 million" },
            events: [
              { type: "state", node: "creator", detail: "500 links a day" },
              { type: "state", node: "visitor", detail: "opens a short link", with: true },
              { type: "state", node: "create", light: "idle", readout: "500 a day", with: true },
              { type: "state", node: "redirect", light: "idle", readout: "", with: true },
              { type: "state", node: "db", light: "on", detail: "one Postgres", opts: { level: 0.05 }, with: true },
              { type: "note", node: "db", text: "sharding only adds cost" },
            ],
          },
          {
            label: "30 million",
            metrics: { writes: { n: 350, unit: "/s" }, redirects: { n: 26000, unit: "/s" }, mappings: "55 billion" },
            events: [
              { type: "state", node: "creator", detail: "30M links a day" },
              { type: "state", node: "visitor", detail: "busiest hour", with: true },
              { type: "state", node: "create", light: "on", readout: "350 writes/s", with: true },
              { type: "state", node: "redirect", light: "on", readout: "26,000/s at peak", with: true },
              { type: "state", node: "db", light: "on", detail: "55 billion mappings", opts: { level: 0.85 }, with: true },
              // The peak rate of step 6, under the same readout.
              {
                type: "stream", every: 80, routes: [
                  { path: ["visitor", "redirect", "db"], w: 25 },
                  { path: ["creator", "create", "db"], w: 1 },
                ],
              },
            ],
          },
        ],
      },
    },
  ],
};
