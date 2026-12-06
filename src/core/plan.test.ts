/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { runMoves } from './apply.ts';
import { applyMove, planMoves } from './plan.ts';

test('moves one contiguous run per request', () => {
  const cur = ['a', 'L1', 'b', 'L2', 'c', 'L3'];
  const target = ['L1', 'L2', 'L3', 'a', 'b', 'c'];
  const moves = planMoves(cur, target);
  assert.equal(moves.length, 3);
  assert.deepEqual(moves.reduce(applyMove, cur), target);
});

test('applyMove matches Spotify semantics for forward moves too', () => {
  // Move "a" (index 0) to before index 3 → [b, c, a, d]
  assert.deepEqual(applyMove(['a', 'b', 'c', 'd'], { rangeStart: 0, insertBefore: 3, rangeLength: 1 }), ['b', 'c', 'a', 'd']);
});

test('random permutations are reproduced exactly', () => {
  for (let n = 0; n < 60; n++) {
    const cur = Array.from({ length: n }, (_, i) => i);
    const target = [...cur].sort(() => Math.random() - 0.5);
    assert.deepEqual(planMoves(cur, target).reduce(applyMove, cur), target);
  }
});

test('rejects a target that is not a permutation', () => {
  assert.throws(() => planMoves([1, 2], [1, 3]));
  assert.throws(() => planMoves([1, 2], [1]));
});

test('partial failure reports confirmed moves and the confirmed order', async () => {
  const cur = ['a', 'L1', 'b', 'L2', 'c', 'L3'];
  const moves = planMoves(cur, ['L1', 'L2', 'L3', 'a', 'b', 'c']);
  let calls = 0;
  const seen: string[] = [];
  const res = await runMoves(moves, { order: cur, snapshotId: 's0' }, async (_m, snap) => {
    seen.push(snap);
    if (++calls === 2) throw new Error('boom');
    return `s${calls}`;
  });
  assert.equal(res.done, 1);
  assert.equal(res.total, 3);
  assert.equal(res.snapshotId, 's1');
  assert.deepEqual(seen, ['s0', 's1']); // snapshot ids are chained
  assert.deepEqual(res.order, applyMove(cur, moves[0]));
  assert.ok(res.error);
  // Undo from the confirmed state restores the original.
  assert.deepEqual(planMoves(res.order, cur).reduce(applyMove, res.order), cur);
});
