/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planArtistRemoval, runRemoval, undoRemoval } from './remove.ts';
import type { Entry } from './types.ts';

const t = (pos: number, uri: string | null, artists: string[], kind: Entry['kind'] = 'track'): Entry => ({
  pos,
  uri,
  name: uri ?? 'missing',
  artists: artists.map((a) => ({ key: a, name: a })),
  album: null,
  image: null,
  kind,
});

const sample = [
  t(0, 'a', ['laufey']),
  t(1, 'b', ['sza']),
  t(2, 'c', ['bruno', 'anderson']),
  t(3, 'a', ['laufey']), // duplicate of a
  t(4, 'l', ['laufey'], 'local'),
  t(5, null, []),
  t(6, 'd', ['gaga', 'bruno']),
  t(7, 'e', ['sza']),
];

/** Fake playlist with Spotify's semantics: DELETE by URI removes every copy; POST inserts at position. */
function fake(initial: (string | null)[], failRemoveOn?: number) {
  const list = initial.slice();
  let removes = 0;
  return {
    list,
    remove: async (uris: string[]) => {
      if (++removes === failRemoveOn) throw new Error('remove failed');
      for (let i = list.length - 1; i >= 0; i--) if (uris.includes(list[i] as string)) list.splice(i, 1);
      return `snap${removes}`;
    },
    insert: async (position: number, uris: string[]) => void list.splice(position, 0, ...uris),
  };
}

test('matches any credited artist, every copy, skips local files and missing items', () => {
  const plan = planArtistRemoval(sample, ['laufey', 'bruno']);
  assert.deepEqual(plan.remove.map((e) => e.pos), [0, 2, 3, 6]);
  assert.deepEqual(plan.uris, ['a', 'c', 'd']);
  assert.deepEqual(plan.skippedLocal.map((e) => e.pos), [4]);
  assert.deepEqual(plan.final.map((e) => e.pos), [1, 4, 5, 7]);
});

test('no artists selected removes nothing', () => {
  const plan = planArtistRemoval(sample, []);
  assert.equal(plan.remove.length, 0);
  assert.equal(plan.final.length, sample.length);
});

test('removal leaves exactly the planned playlist, and undo restores the original order', async () => {
  const plan = planArtistRemoval(sample, ['laufey', 'bruno']);
  const s = fake(sample.map((e) => e.uri));
  const res = await runRemoval(plan.uris, 's0', s.remove);
  assert.equal(res.error, undefined);
  assert.deepEqual(s.list, plan.final.map((e) => e.uri));
  const undo = await undoRemoval(sample, res.removed, s.insert);
  assert.deepEqual(undo.pending, []);
  assert.deepEqual(s.list, sample.map((e) => e.uri));
});

test('batches of 100 with chained snapshots; a failed batch reports exactly what was removed', async () => {
  const many = Array.from({ length: 250 }, (_, i) => t(i, `u${i}`, ['x']));
  const s = fake(many.map((e) => e.uri), 2);
  const snaps: string[] = [];
  const res = await runRemoval(planArtistRemoval(many, ['x']).uris, 's0', async (uris, snap) => (snaps.push(snap), s.remove(uris)));
  assert.equal(res.removed.length, 100);
  assert.ok(res.error);
  assert.deepEqual(snaps, ['s0', 'snap1']);
  assert.equal(s.list.length, 150);
  // Undo of a partial removal puts back only what was removed.
  await undoRemoval(many, res.removed, s.insert);
  assert.deepEqual(s.list, many.map((e) => e.uri));
});
