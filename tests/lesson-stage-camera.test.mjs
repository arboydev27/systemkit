import assert from "node:assert/strict";
import test from "node:test";
import { holds, sameView } from "../src/lib/lesson-stage/camera.ts";

test("a box holds another only if every side is inside it, give or take the slack", () => {
  const frame = { x0: 0, y0: 0, x1: 100, y1: 60 };
  assert.equal(holds(frame, { x0: 10, y0: 10, x1: 90, y1: 50 }), true);
  assert.equal(holds(frame, frame), true);
  assert.equal(holds(frame, { x0: -0.3, y0: 10, x1: 90, y1: 50 }), false);
  assert.equal(holds(frame, { x0: -0.3, y0: 10, x1: 90, y1: 60.4 }, 0.5), true);
  assert.equal(holds(frame, { x0: 10, y0: 10, x1: 90, y1: 61 }, 0.5), false);
});

test("two views are the same picture only at the same zoom, place and growth", () => {
  const v = { k: 0.8, x: -320, y: -180, boost: 1 };
  assert.equal(sameView(v, { ...v }), true);
  assert.equal(sameView(v, { k: 0.8, x: -320, y: -180 }), true);
  // a step played to its end and the same step opened directly differ by a camera that stayed put: a few percent of zoom
  assert.equal(sameView(v, { ...v, k: 0.82 }), false);
  assert.equal(sameView(v, { ...v, x: -319.9 }), false);
  assert.equal(sameView(v, { ...v, y: -180.001 }), true);
  assert.equal(sameView(v, { ...v, boost: 1.2 }), false);
});
