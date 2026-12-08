// Remove every track by chosen artists. Spotify's DELETE takes URIs and drops every copy of each,
// which is exactly right here: all copies of a track credit the same artists.
import { insertsFor, runInserts, type DedupeApi, type DedupeResult } from './dedupe.ts';
import type { Entry } from './types.ts';

const MAX_BATCH = 100;

export type RemovalPlan = {
  /** Entries that will disappear, in playlist order (every copy). */
  remove: Entry[];
  /** Matching local files: the API can't remove them reliably, so they're left alone. */
  skippedLocal: Entry[];
  /** Unique URIs to DELETE. */
  uris: string[];
  /** Expected playlist afterwards. */
  final: Entry[];
};

/** A track matches when any of its credited artists (or an episode's show) is selected. */
export function planArtistRemoval(entries: Entry[], artistKeys: string[]): RemovalPlan {
  const keys = new Set(artistKeys);
  const remove: Entry[] = [];
  const skippedLocal: Entry[] = [];
  const uris = new Set<string>();
  for (const e of entries) {
    if (!e.uri || !e.artists.some((a) => keys.has(a.key))) continue;
    if (e.kind === 'local') skippedLocal.push(e);
    else {
      remove.push(e);
      uris.add(e.uri);
    }
  }
  return { remove, skippedLocal, uris: [...uris], final: entries.filter((e) => !e.uri || !uris.has(e.uri)), };
}

export type RemovalResult = { removed: string[]; snapshotId: string; error?: unknown };

/** Deletes in batches of 100, chaining snapshot IDs. On failure, `removed` says exactly which URIs are gone. */
export async function runRemoval(
  uris: string[],
  snapshotId: string,
  remove: DedupeApi['remove'],
  onProgress?: (done: number, total: number) => void,
): Promise<RemovalResult> {
  const removed: string[] = [];
  const total = Math.ceil(uris.length / MAX_BATCH);
  for (let i = 0; i < uris.length; i += MAX_BATCH) {
    const batch = uris.slice(i, i + MAX_BATCH);
    try {
      snapshotId = await remove(batch, snapshotId);
    } catch (error) {
      return { removed, snapshotId, error };
    }
    removed.push(...batch);
    onProgress?.(i / MAX_BATCH + 1, total);
  }
  return { removed, snapshotId };
}

/** Undo: re-adds every removed copy at its original position (ascending, so earlier inserts don't shift later ones). */
export function undoRemoval(original: Entry[], removed: string[], insert: DedupeApi['insert'], onStep?: () => void): Promise<DedupeResult> {
  return runInserts(insertsFor(original, new Set(removed)), { insert }, onStep);
}
