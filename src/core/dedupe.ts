import type { Entry } from './types.ts';

export type Insert = { position: number; uris: string[] };

export type DedupePlan = {
  /** One entry per duplicated song: the copy that stays (first occurrence). */
  kept: Entry[];
  /** Extra copies that will disappear. */
  extras: Entry[];
  /** Duplicated local files: Spotify's API can't re-add them, so they're left untouched. */
  skippedLocal: number;
  /** URIs to DELETE. Spotify's remove endpoint takes URIs, not positions, so every copy goes. */
  removeUris: string[];
  /** Expected playlist once done. */
  final: Entry[];
};

const MAX_BATCH = 100;

/** Duplicates = same Spotify URI. Keeps the first copy where it was; later copies are dropped. */
export function planDedupe(entries: Entry[]): DedupePlan {
  const seen = new Set<string>();
  const dupUris = new Set<string>();
  let skippedLocal = 0;
  for (const e of entries) {
    if (!e.uri) continue;
    if (seen.has(e.uri)) {
      if (e.kind === 'local') skippedLocal++;
      else dupUris.add(e.uri);
    }
    seen.add(e.uri);
  }
  const { list: final, extras } = dropExtras(entries, dupUris);
  return { kept: final.filter((e) => e.uri && dupUris.has(e.uri)), extras, skippedLocal, removeUris: [...dupUris], final };
}

/** Removes every copy after the first, for the given URIs only. */
function dropExtras(entries: Entry[], uris: Set<string>) {
  const first = new Set<string>();
  const list: Entry[] = [];
  const extras: Entry[] = [];
  for (const e of entries) {
    if (e.uri && uris.has(e.uri)) {
      if (first.has(e.uri)) {
        extras.push(e);
        continue;
      }
      first.add(e.uri);
    }
    list.push(e);
  }
  return { list, extras };
}

/**
 * After every copy of `uris` was deleted, the POSTs that put one copy back where it sits in `target`.
 * Contiguous copies share a request. Ascending positions, so each insert lands with everything before it in place.
 */
export function insertsFor(target: Entry[], uris: Set<string>): Insert[] {
  const out: Insert[] = [];
  target.forEach((e, i) => {
    if (!e.uri || !uris.has(e.uri)) return;
    const last = out[out.length - 1];
    if (last && last.position + last.uris.length === i && last.uris.length < MAX_BATCH) last.uris.push(e.uri);
    else out.push({ position: i, uris: [e.uri] });
  });
  return out;
}

export type DedupeApi = {
  remove: (uris: string[], snapshotId: string) => Promise<string>;
  insert: (position: number, uris: string[]) => Promise<unknown>;
};

export type DedupeResult = {
  /** Inserts still owed: songs that were deleted and not yet put back. Empty on success. */
  pending: Insert[];
  error?: unknown;
};

/**
 * Deletes duplicated songs, then re-adds one copy of each at its original position.
 * Between the two steps those songs are briefly absent; on failure `pending` says exactly what to re-add.
 */
export async function runDedupe(
  entries: Entry[],
  plan: DedupePlan,
  snapshotId: string,
  api: DedupeApi,
  onProgress?: (done: number, total: number) => void,
): Promise<DedupeResult> {
  const batches: string[][] = [];
  for (let i = 0; i < plan.removeUris.length; i += MAX_BATCH) batches.push(plan.removeUris.slice(i, i + MAX_BATCH));
  const total = batches.length + insertsFor(plan.final, new Set(plan.removeUris)).length;
  let step = 0;
  const gone = new Set<string>();

  for (const batch of batches) {
    try {
      snapshotId = await api.remove(batch, snapshotId);
    } catch (error) {
      // Songs from earlier batches are already deleted: what's owed is putting them back.
      return { pending: insertsFor(dropExtras(entries, gone).list, gone), error };
    }
    batch.forEach((u) => gone.add(u));
    onProgress?.(++step, total);
  }
  return runInserts(insertsFor(plan.final, gone), api, () => onProgress?.(++step, total));
}

/** Sends inserts in order; stops at the first failure and returns what's left. */
export async function runInserts(inserts: Insert[], api: Pick<DedupeApi, 'insert'>, onStep?: () => void): Promise<DedupeResult> {
  for (let i = 0; i < inserts.length; i++) {
    try {
      await api.insert(inserts[i].position, inserts[i].uris);
    } catch (error) {
      return { pending: inserts.slice(i), error };
    }
    onStep?.();
  }
  return { pending: [] };
}
