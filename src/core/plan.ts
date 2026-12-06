import type { Move } from './types.ts';

/**
 * Reorder requests that turn `current` into `target` (both are lists of the same unique ids).
 * Each request moves one contiguous run, so the playlist stays complete after every step:
 * a failure part-way leaves every item in place, just partly sorted.
 */
export function planMoves<T>(current: T[], target: T[]): Move[] {
  if (current.length !== target.length) throw new Error('planMoves: lists differ in length');
  const cur = current.slice();
  const moves: Move[] = [];
  for (let i = 0; i < cur.length; i++) {
    if (cur[i] === target[i]) continue;
    const j = cur.indexOf(target[i], i + 1);
    if (j < 0) throw new Error('planMoves: target is not a permutation of current');
    let len = 1;
    while (j + len < cur.length && cur[j + len] === target[i + len]) len++;
    moves.push({ rangeStart: j, insertBefore: i, rangeLength: len });
    cur.splice(i, 0, ...cur.splice(j, len));
    i += len - 1;
  }
  return moves;
}

/** Applies Spotify reorder semantics locally (insert_before refers to positions before the move). */
export function applyMove<T>(list: T[], m: Move): T[] {
  const out = list.slice();
  const run = out.splice(m.rangeStart, m.rangeLength);
  const at = m.insertBefore > m.rangeStart ? m.insertBefore - m.rangeLength : m.insertBefore;
  out.splice(at, 0, ...run);
  return out;
}
