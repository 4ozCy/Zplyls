/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { planDedupe, runDedupe, runInserts, type DedupeApi } from './dedupe.ts';
import type { Entry } from './types.ts';

const e = (pos: number, uri: string | null, kind: Entry['kind'] = 'track'): Entry => ({
  pos,
  uri,
  name: uri ?? 'missing',
  artists: [],
  album: null,
  image: null,
  kind,
});

/** Fake playlist with Spotify's documented semantics: DELETE by URI removes every copy; POST inserts at position. */
function fakeSpotify(initial: (string | null)[], failOn?: { remove?: number; insert?: number }) {
  const list = initial.slice();
  let removes = 0;
  let inserts = 0;
  const api: DedupeApi = {
    async remove(uris) {
      if (++removes === failOn?.remove) throw new Error('remove failed');
      for (let i = list.length - 1; i >= 0; i--) if (uris.includes(list[i] as string)) list.splice(i, 1);
      return `snap${removes}`;
    },
    async insert(position, uris) {
      if (++inserts === failOn?.insert) throw new Error('insert failed');
      list.splice(position, 0, ...uris);
    },
  };
  return { list, api };
}

const sample = [e(0, 'a'), e(1, 'b'), e(2, 'a'), e(3, 'c'), e(4, 'b'), e(5, 'b'), e(6, 'd'), e(7, null), e(8, null)];

test('finds duplicates by URI, keeps the first copy, ignores missing items', () => {
  const plan = planDedupe(sample);
  assert.deepEqual(plan.removeUris.sort(), ['a', 'b']);
  assert.deepEqual(plan.kept.map((x) => x.pos), [0, 1]);
  assert.deepEqual(plan.extras.map((x) => x.pos), [2, 4, 5]);
  assert.deepEqual(plan.final.map((x) => x.uri), ['a', 'b', 'c', 'd', null, null]);
});

test('no duplicates: nothing to do', () => {
  const plan = planDedupe([e(0, 'a'), e(1, 'b')]);
  assert.equal(plan.removeUris.length, 0);
  assert.equal(plan.extras.length, 0);
});

test('duplicated local files are left alone', () => {
  const plan = planDedupe([e(0, 'spotify:local:x', 'local'), e(1, 'spotify:local:x', 'local'), e(2, 'a')]);
  assert.equal(plan.skippedLocal, 1);
  assert.equal(plan.removeUris.length, 0);
});

test('delete + re-add produces exactly the planned playlist', async () => {
  const plan = planDedupe(sample);
  const fake = fakeSpotify(sample.map((x) => x.uri));
  const res = await runDedupe(sample, plan, 's0', fake.api);
  assert.deepEqual(res.pending, []);
  assert.deepEqual(fake.list, plan.final.map((x) => x.uri));
});

test('a re-add failure reports exactly what is missing, and retrying completes it', async () => {
  const list = [e(0, 'a'), e(1, 'x'), e(2, 'b'), e(3, 'a'), e(4, 'b')];
  const plan = planDedupe(list);
  const fake = fakeSpotify(list.map((x) => x.uri), { insert: 2 });
  const res = await runDedupe(list, plan, 's0', fake.api);
  assert.ok(res.error);
  assert.deepEqual(res.pending.flatMap((p) => p.uris), ['b']);
  await runInserts(res.pending, fake.api);
  assert.deepEqual(fake.list, ['a', 'x', 'b']);
});

test('a failed second delete batch puts the first batch back', async () => {
  // 101 duplicated songs → two delete batches.
  const uris = Array.from({ length: 101 }, (_, i) => `u${i}`);
  const list = [...uris, ...uris].map((u, i) => e(i, u));
  const plan = planDedupe(list);
  const fake = fakeSpotify(list.map((x) => x.uri), { remove: 2 });
  const res = await runDedupe(list, plan, 's0', fake.api);
  assert.ok(res.error);
  await runInserts(res.pending, fake.api);
  // First 100 songs now appear once; the 101st still has both copies; nothing lost.
  assert.equal(new Set(fake.list).size, 101);
  assert.equal(fake.list.length, 102);
});
