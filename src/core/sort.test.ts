/// <reference types="node" />
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { normalizeItem } from './normalize.ts';
import { applyMove, planMoves } from './plan.ts';
import { artistsIn, groupByArtist, restoreOrder, shuffle, sortByAlbum, sortByArtistPriority } from './sort.ts';
import type { Entry } from './types.ts';

// Fixture builder: "Artist - Title", featured artists joined with " & ".
const e = (pos: number, artists: string, title: string, album = title, uri = `spotify:track:${title}`): Entry => ({
  pos,
  uri,
  name: title,
  artists: artists ? artists.split(' & ').map((n) => ({ key: n, name: n })) : [],
  album: { key: album, name: album },
  image: null,
  kind: 'track',
});
const names = (list: Entry[]) => list.map((x) => x.name);
const sameItems = (a: Entry[], b: Entry[]) => assert.deepEqual([...a].map((x) => x.pos).sort((x, y) => x - y), [...b].map((x) => x.pos).sort((x, y) => x - y));

const spec = [
  e(0, 'Bruno Mars', 'A'),
  e(1, 'Laufey', 'B'),
  e(2, 'Arctic Monkeys', 'C'),
  e(3, 'Laufey', 'D'),
  e(4, 'Bruno Mars', 'E'),
  e(5, 'Laufey', 'F'),
];

test('one artist: the example from the spec', () => {
  const out = sortByArtistPriority(spec, ['Laufey']);
  assert.deepEqual(names(out), ['B', 'D', 'F', 'A', 'C', 'E']);
  sameItems(out, spec);
});

test('multiple priorities, order within each group kept', () => {
  const out = sortByArtistPriority(spec, ['Laufey', 'Arctic Monkeys', 'Bruno Mars']);
  assert.deepEqual(names(out), ['B', 'D', 'F', 'C', 'A', 'E']);
});

test('no matching tracks leaves order untouched', () => {
  assert.deepEqual(names(sortByArtistPriority(spec, ['Nobody'])), names(spec));
});

test('every track matches', () => {
  const all = [e(0, 'Laufey', 'X'), e(1, 'Laufey', 'Y'), e(2, 'Laufey', 'Z')];
  assert.deepEqual(names(sortByArtistPriority(all, ['Laufey'])), ['X', 'Y', 'Z']);
  assert.deepEqual(planMoves(all, sortByArtistPriority(all, ['Laufey'])), []);
});

test('empty playlist', () => {
  assert.deepEqual(sortByArtistPriority([], ['Laufey']), []);
  assert.deepEqual(planMoves([], []), []);
});

test('duplicate songs are kept, each copy once', () => {
  const list = [e(0, 'Other', 'O1'), e(1, 'Laufey', 'Dup', 'Dup', 'spotify:track:dup'), e(2, 'Other', 'O2'), e(3, 'Laufey', 'Dup', 'Dup', 'spotify:track:dup')];
  const out = sortByArtistPriority(list, ['Laufey']);
  assert.deepEqual(out.map((x) => x.pos), [1, 3, 0, 2]);
  sameItems(out, list);
});

test('featured artists count, not title text', () => {
  const list = [e(0, 'Other', 'Laufey cover'), e(1, 'Philharmonia & Laufey', 'Feat')];
  assert.deepEqual(names(sortByArtistPriority(list, ['Laufey'])), ['Feat', 'Laufey cover']);
});

test('track with several selected artists goes to the highest priority, never duplicated', () => {
  const list = [e(0, 'Other', 'O'), e(1, 'Bruno Mars & Laufey', 'Both'), e(2, 'Bruno Mars', 'BM')];
  const out = sortByArtistPriority(list, ['Laufey', 'Bruno Mars']);
  assert.deepEqual(names(out), ['Both', 'BM', 'O']);
  const flipped = sortByArtistPriority(list, ['Bruno Mars', 'Laufey']);
  assert.deepEqual(names(flipped), ['Both', 'BM', 'O']);
  assert.equal(out.length, list.length);
});

test('missing artist metadata and missing items stay in "everything else"', () => {
  const list = [normalizeItem(null, 0), e(1, '', 'NoArtist'), e(2, 'Laufey', 'L'), normalizeItem({ item: { type: 'track', name: null, artists: null } }, 3)];
  const out = sortByArtistPriority(list, ['Laufey']);
  assert.deepEqual(out.map((x) => x.pos), [2, 0, 1, 3]);
});

test('stable on a large playlist: nothing lost, remaining order kept', () => {
  const artists = ['Laufey', 'Bruno Mars', 'Arctic Monkeys', 'SZA', 'Other'];
  const big = Array.from({ length: 1000 }, (_, i) => e(i, artists[(i * 7) % 5], `T${i}`));
  const out = sortByArtistPriority(big, ['SZA', 'Laufey']);
  sameItems(out, big);
  const rest = out.filter((x) => !['SZA', 'Laufey'].includes(x.artists[0].key)).map((x) => x.pos);
  assert.deepEqual(rest, [...rest].sort((a, b) => a - b));
  // The reorder plan reproduces the sorted order exactly.
  const moves = planMoves(big, out);
  assert.deepEqual(moves.reduce(applyMove, big), out);
});

test('restoring the original sequence after a sort', () => {
  const sorted = sortByArtistPriority(spec, ['Laufey']);
  const res = restoreOrder(sorted, spec.map((x) => x.uri));
  assert.ok('target' in res);
  assert.deepEqual(names(planMoves(sorted, res.target).reduce(applyMove, sorted)), names(spec));
});

test('restore matches duplicates by occurrence and refuses when items changed', () => {
  const list = [e(0, 'A', 'x', 'x', 'u:1'), e(1, 'A', 'x', 'x', 'u:1'), e(2, 'B', 'y', 'y', 'u:2')];
  const res = restoreOrder(list, ['u:2', 'u:1', 'u:1']);
  assert.ok('target' in res);
  assert.deepEqual(res.target.map((x) => x.pos), [2, 0, 1]);
  assert.ok('error' in restoreOrder(list, ['u:1', 'u:2']));
  assert.ok('error' in restoreOrder(list, ['u:1', 'u:2', 'u:3']));
});

test('sort by album keeps track order within albums', () => {
  const list = [e(0, 'A', '1', 'Alb1'), e(1, 'B', '2', 'Alb2'), e(2, 'A', '3', 'Alb1'), e(3, 'B', '4', 'Alb2')];
  assert.deepEqual(names(sortByAlbum(list)), ['1', '3', '2', '4']);
});

test('group by artist uses the primary artist, first appearance order', () => {
  const list = [e(0, 'B', '1'), e(1, 'A & B', '2'), e(2, 'B', '3'), e(3, 'A', '4')];
  assert.deepEqual(names(groupByArtist(list)), ['1', '3', '2', '4']);
});

test('artistsIn counts featured artists once per track', () => {
  const list = [e(0, 'Laufey & Laufey', '1'), e(1, 'Laufey & SZA', '2')];
  assert.deepEqual(artistsIn(list).map((a) => [a.key, a.count]), [['Laufey', 2], ['SZA', 1]]);
});

test('normalize: local files group by artist name, episodes by show', () => {
  const local = normalizeItem({ is_local: true, item: { type: 'track', uri: 'spotify:local:x', name: 'L', artists: [{ id: null, name: 'Laufey ' }] } }, 0);
  assert.equal(local.kind, 'local');
  assert.equal(local.artists[0].key, 'name:laufey');
  const old = normalizeItem({ track: { type: 'track', uri: 'spotify:track:1', name: 'Old', artists: [{ id: '1', name: 'X' }] } }, 1);
  assert.equal(old.artists[0].key, 'id:1');
  const ep = normalizeItem({ item: { type: 'episode', uri: 'spotify:episode:1', name: 'Ep', show: { id: 's', name: 'Pod' } } }, 2);
  assert.equal(ep.kind, 'episode');
  assert.equal(ep.artists[0].name, 'Pod');
});

test('shuffle keeps every track exactly once', () => {
  const list = [e(0, 'A', '1'), e(1, 'B', '2'), e(2, 'C', '3'), e(3, 'D', '4'), e(4, 'E', '5')];
  let seed = 7;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const out = shuffle(list, rand);
  assert.deepEqual(names(out).slice().sort(), names(list).slice().sort());
  assert.notDeepEqual(names(out), names(list));
  assert.deepEqual(names(list), ['1', '2', '3', '4', '5'], 'input is not mutated');
});
