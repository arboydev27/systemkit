// Pure helpers for how a phone frames a step (engine.ts uses them; tests check them without a DOM).

type Framed = { nodes: Record<string, { visible: boolean; at: readonly number[] }> };
type Pt = { x: number; y: number };
type Box = { x0: number; y0: number; x1: number; y1: number };

/** The parts on each phone row (a tier, keyed by its `at[0]` × 10) that are visible in any of these models, each part
 * once: a step is framed against its start and its end, and a part on stage in both is still one part, so a row of one
 * doesn't need the spacing of a row of two. */
export function phoneRows(list: readonly string[], models: readonly Framed[]): Map<number, string[]> {
  const rows = new Map<number, Set<string>>();
  for (const m of models) for (const id of list) {
    const n = m.nodes[id];
    if (!n?.visible) continue;
    const row = Math.round(n.at[0] * 10);
    if (!rows.has(row)) rows.set(row, new Set());
    rows.get(row)!.add(id);
  }
  return new Map([...rows].map(([row, set]) => [row, [...set]]));
}

/** Whether a link's route leaves the frame: past its sides, up under the chips or down behind the controls. */
export function leavesFrame(pts: readonly Pt[], frame: Box): boolean {
  return pts.some((p) => p.x < frame.x0 || p.x > frame.x1 || p.y < frame.y0 || p.y > frame.y1);
}
