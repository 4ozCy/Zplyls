import { applyMove } from './plan.ts';
import type { Move } from './types.ts';

export type ApplyResult<T> = {
  done: number;
  total: number;
  /** Order Spotify confirmed after the last successful request. */
  order: T[];
  snapshotId: string;
  error?: unknown;
};

/**
 * Sends reorder requests one by one, chaining snapshot ids so each applies to the state the previous one produced.
 * Stops at the first failure and reports exactly how many requests Spotify confirmed.
 */
export async function runMoves<T>(
  moves: Move[],
  start: { order: T[]; snapshotId: string },
  send: (move: Move, snapshotId: string) => Promise<string>,
  onProgress?: (done: number, total: number) => void,
): Promise<ApplyResult<T>> {
  let { order, snapshotId } = start;
  for (let i = 0; i < moves.length; i++) {
    try {
      snapshotId = await send(moves[i], snapshotId);
    } catch (error) {
      return { done: i, total: moves.length, order, snapshotId, error };
    }
    order = applyMove(order, moves[i]);
    onProgress?.(i + 1, moves.length);
  }
  return { done: moves.length, total: moves.length, order, snapshotId };
}
