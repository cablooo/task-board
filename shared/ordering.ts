/**
 * Fractional ordering. Each row stores a `position` number; inserting between two
 * neighbours takes their midpoint, so a drag-and-drop move updates exactly one row.
 * When neighbours get too close (after many moves into the same gap) the list is
 * renumbered once and the move retried.
 */

export const POSITION_STEP = 1024;
const MIN_GAP = 1e-6;

export interface Positioned {
  id: number;
  position: number;
}

export interface MovePlan {
  /** New position for the moved item. */
  position: number;
  /** Other items whose positions must be rewritten first (empty unless a rebalance was needed). */
  rebalanced: Positioned[];
}

/**
 * Where should an item land so it ends up at `index` among `siblings`?
 * `siblings` must be the target list *without* the moving item, sorted by position.
 */
export function planMove(siblings: Positioned[], index: number): MovePlan {
  const i = Math.max(0, Math.min(index, siblings.length));
  const before = siblings[i - 1]?.position;
  const after = siblings[i]?.position;

  if (before === undefined && after === undefined) return { position: POSITION_STEP, rebalanced: [] };
  if (before === undefined) return { position: after! - POSITION_STEP, rebalanced: [] };
  if (after === undefined) return { position: before + POSITION_STEP, rebalanced: [] };
  if (after - before > MIN_GAP * 2) return { position: (before + after) / 2, rebalanced: [] };

  // Gap exhausted: renumber everyone, leaving a slot at `i`.
  const rebalanced = siblings.map((s, k) => ({ id: s.id, position: (k < i ? k + 1 : k + 2) * POSITION_STEP }));
  return { position: (i + 1) * POSITION_STEP, rebalanced };
}

export const byPosition = <T extends Positioned>(a: T, b: T) => a.position - b.position;

export function nextPosition(items: Positioned[]): number {
  return items.reduce((max, it) => Math.max(max, it.position), 0) + POSITION_STEP;
}
