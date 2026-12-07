// Pure helpers for the stage's camera (engine.ts uses them; tests check them without a DOM).

type Box = { x0: number; y0: number; x1: number; y1: number };
type View = { k: number; x: number; y: number; boost?: number };

/** Whether box `outer` holds box `inner`, give or take `slack`. */
export function holds(outer: Box, inner: Box, slack = 0): boolean {
  return inner.x0 >= outer.x0 - slack && inner.x1 <= outer.x1 + slack && inner.y0 >= outer.y0 - slack && inner.y1 <= outer.y1 + slack;
}

/** Whether two views show the same picture: the same zoom, the same place to a hundredth of a pixel on screen, and a
 * growing figure's words drawn the same size. */
export function sameView(a: View, b: View): boolean {
  return Math.abs(a.k / b.k - 1) < 1e-6 && Math.abs(a.x - b.x) * b.k < 0.01 && Math.abs(a.y - b.y) * b.k < 0.01 && Math.abs((a.boost ?? 1) - (b.boost ?? 1)) < 0.005;
}
