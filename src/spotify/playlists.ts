import { normalizeItem, type RawPlaylistItem } from '../core/normalize.ts';
import type { Entry, Move } from '../core/types.ts';
import type { Request } from './http.ts';

type Paging<T> = { items: (T | null)[]; next: string | null; total: number };
type Image = { url: string; width?: number | null };

export type Me = { id: string; display_name: string | null; images?: Image[] };
export type PlaylistMeta = {
  id: string;
  name: string;
  snapshotId: string;
  image: string | null;
  total: number;
  ownerId: string;
  ownerName: string;
  collaborative: boolean;
};

type RawPlaylist = {
  id: string;
  name: string;
  snapshot_id: string;
  images?: Image[] | null;
  owner?: { id: string; display_name?: string | null } | null;
  collaborative?: boolean;
  items?: { total?: number } | null;
  tracks?: { total?: number } | null; // deprecated name for `items`
};

const toMeta = (p: RawPlaylist): PlaylistMeta => ({
  id: p.id,
  name: p.name ?? 'Untitled playlist',
  snapshotId: p.snapshot_id,
  image: p.images?.[0]?.url ?? null,
  total: p.items?.total ?? p.tracks?.total ?? 0,
  ownerId: p.owner?.id ?? '',
  ownerName: p.owner?.display_name ?? p.owner?.id ?? '',
  collaborative: Boolean(p.collaborative),
});

/** Follows `next` links until done. Throws on the first failed page (after the client's own retries). */
export async function getAllPages<T>(request: Request, firstPath: string, onPage?: (loaded: number, total: number) => void) {
  const all: (T | null)[] = [];
  let next: string | null = firstPath;
  while (next) {
    const page: Paging<T> = await request<Paging<T>>(next);
    all.push(...(page.items ?? []));
    onPage?.(all.length, page.total ?? all.length);
    next = page.next;
  }
  return all;
}

export const getMe = (request: Request) => request<Me>('/me');

/** Playlists the user owns or collaborates on: the only ones whose items Spotify lets this app read and reorder. */
export async function getEditablePlaylists(request: Request, me: Me): Promise<PlaylistMeta[]> {
  const raw = await getAllPages<RawPlaylist>(request, '/me/playlists?limit=50');
  return raw.filter((p): p is RawPlaylist => Boolean(p)).map(toMeta).filter((p) => p.ownerId === me.id || p.collaborative);
}

export async function getPlaylist(request: Request, id: string): Promise<PlaylistMeta> {
  // shortcut: requests the whole object (incl. first page of items) to avoid relying on `fields` syntax after the API rename; add `fields` if payload size matters.
  return toMeta(await request<RawPlaylist>(`/playlists/${encodeURIComponent(id)}`));
}

export async function getSnapshotId(request: Request, id: string): Promise<string> {
  return (await request<{ snapshot_id: string }>(`/playlists/${encodeURIComponent(id)}?fields=snapshot_id`)).snapshot_id;
}

export async function getEntries(request: Request, id: string, onPage?: (loaded: number, total: number) => void): Promise<Entry[]> {
  const raw = await getAllPages<RawPlaylistItem>(
    request,
    `/playlists/${encodeURIComponent(id)}/items?limit=50&additional_types=track,episode`,
    onPage,
  );
  return raw.map((item, pos) => normalizeItem(item, pos));
}

/** One reorder request. Returns the playlist's new snapshot id. */
export async function reorder(request: Request, id: string, move: Move, snapshotId: string): Promise<string> {
  const res = await request<{ snapshot_id: string }>(`/playlists/${encodeURIComponent(id)}/items`, {
    method: 'PUT',
    body: { range_start: move.rangeStart, insert_before: move.insertBefore, range_length: move.rangeLength, snapshot_id: snapshotId },
  });
  return res.snapshot_id;
}

/** Removes every occurrence of each URI (Spotify's remove endpoint has no positions). Max 100. */
export async function removeItems(request: Request, id: string, uris: string[], snapshotId: string): Promise<string> {
  const res = await request<{ snapshot_id: string }>(`/playlists/${encodeURIComponent(id)}/items`, {
    method: 'DELETE',
    body: { items: uris.map((uri) => ({ uri })), snapshot_id: snapshotId },
  });
  return res.snapshot_id;
}

/** Inserts URIs at a zero-based position. Max 100. */
export async function insertItems(request: Request, id: string, position: number, uris: string[]): Promise<string> {
  const res = await request<{ snapshot_id: string }>(`/playlists/${encodeURIComponent(id)}/items`, {
    method: 'POST',
    body: { uris, position },
  });
  return res.snapshot_id;
}
