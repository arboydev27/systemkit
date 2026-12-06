import assert from "node:assert/strict";
import test from "node:test";
import { leavesFrame, phoneRows } from "../src/lib/lesson-stage/phone-frame.ts";

const part = (at, visible = true) => ({ visible, at });

test("a phone row counts each part once, though the step is framed against its start and its end", () => {
  const start = { nodes: { a: part([0, 0]), b: part([1, -1]), c: part([1, 1], false) } };
  const end = { nodes: { a: part([0, 0]), b: part([1, -1]), c: part([1, 1]) } };
  const rows = phoneRows(["a", "b", "c"], [start, end]);
  // before the fix, a and b each counted twice here, so every row looked like it had two parts side by side
  assert.deepEqual(rows.get(0), ["a"]);
  assert.deepEqual(rows.get(10), ["b", "c"]);
  // the same step framed against its end alone gives the same rows, so nothing re-spaces when it settles
  assert.deepEqual([...phoneRows(["a", "b", "c"], [end])], [...rows]);
});

test("a phone row leaves out parts that are hidden in every model or not framed", () => {
  const m = { nodes: { a: part([0, 0]), b: part([0, 1], false), c: part([0.25, 0]) } };
  const rows = phoneRows(["a", "b"], [m, m]);
  assert.deepEqual([...rows], [[0, ["a"]]]);
});

test("a route leaves the frame when any point is past a side, above the chips or below the controls", () => {
  const frame = { x0: 0, x1: 100, y0: 20, y1: 200 };
  assert.equal(leavesFrame([{ x: 10, y: 30 }, { x: 90, y: 190 }], frame), false);
  assert.equal(leavesFrame([{ x: 10, y: 30 }, { x: 50, y: 5 }, { x: 90, y: 30 }], frame), true, "over the top, under the chips");
  assert.equal(leavesFrame([{ x: 10, y: 30 }, { x: 10, y: 230 }], frame), true, "behind the controls");
  assert.equal(leavesFrame([{ x: -4, y: 30 }, { x: 10, y: 30 }], frame), true, "past the left side");
});
