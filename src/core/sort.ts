import type { Entry } from './types.ts';

/** Random order (Fisher–Yates). `rand` returns [0, 1); tests pass a seeded one. */
export function shuffle(entries: Entry[], rand: () => number = Math.random): Entry[] {
  const out = [...entries];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Stable sort by group number; ties keep their current relative order. */
function stableGroup(entries: Entry[], groupOf: (e: Entry) => number): Entry[] {
  return entries
    .map((e, i) => ({ e, g: groupOf(e), i }))
    .sort((a, b) => a.g - b.g || a.i - b.i)
    .map((x) => x.e);
}

/**
 * Artist-priority sort. Tracks by priorityKeys[0] first, then priorityKeys[1], …, then everything else.
 * Rule for a track featuring several selected artists: it goes to the group of its highest-priority
 * (earliest in the list) selected artist, regardless of artist order on the track. Never duplicated.
 * Relative order inside every group, including "everything else", is preserved.
 */
export function sortByArtistPriority(entries: Entry[], priorityKeys: string[]): Entry[] {
  return stableGroup(entries, (e) => priorityGroupOf(e, priorityKeys));
}

/** Group number of an entry under artist-priority sort (priorityKeys.length = "everything else"). */
export function priorityGroupOf(e: Entry, priorityKeys: string[]): number {
  const i = priorityKeys.findIndex((k) => e.artists.some((a) => a.key === k));
  return i < 0 ? priorityKeys.length : i;
}

/** Groups by a key, groups ordered by first appearance, order inside groups preserved. */
function groupByFirstAppearance(entries: Entry[], keyOf: (e: Entry) => string): Entry[] {
  const first = new Map<string, number>();
  entries.forEach((e, i) => {
    const k = keyOf(e);
    if (!first.has(k)) first.set(k, i);
  });
  return stableGroup(entries, (e) => first.get(keyOf(e))!);
}

/** Sort by album: albums in order of first appearance, track order within an album preserved. */
export const sortByAlbum = (entries: Entry[]) => groupByFirstAppearance(entries, (e) => e.album?.key ?? `none:${e.pos}`);

/** Group by primary (first-listed) artist, groups in order of first appearance. */
export const groupByArtist = (entries: Entry[]) => groupByFirstAppearance(entries, (e) => e.artists[0]?.key ?? `none:${e.pos}`);

/** Artists present in the playlist with how many entries credit them, most frequent first. */
export function artistsIn(entries: Entry[]): { key: string; name: string; count: number }[] {
  const map = new Map<string, { key: string; name: string; count: number }>();
  for (const e of entries) {
    // A track crediting the same artist twice still counts once.
    for (const a of new Map(e.artists.map((x) => [x.key, x])).values()) {
      const cur = map.get(a.key);
      if (cur) cur.count++;
      else map.set(a.key, { key: a.key, name: a.name, count: 1 });
    }
  }
  return [...map.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

/**
 * Target order that restores a saved URI sequence, matching duplicates by occurrence (2nd copy → 2nd copy).
 * Returns null plus a reason when the current playlist no longer holds exactly the same items.
 */
export function restoreOrder(current: Entry[], savedUris: (string | null)[]): { target: Entry[] } | { error: string } {
  if (current.length !== savedUris.length) {
    return { error: `The playlist now has ${current.length} items; the saved order has ${savedUris.length}.` };
  }
  const pools = new Map<string, Entry[]>();
  for (const e of current) {
    const k = e.uri ?? '∅';
    pools.set(k, [...(pools.get(k) ?? []), e]);
  }
  const target: Entry[] = [];
  for (const uri of savedUris) {
    const next = pools.get(uri ?? '∅')?.shift();
    if (!next) return { error: 'Items were added or removed since this order was saved.' };
    target.push(next);
  }
  return { target };
}
