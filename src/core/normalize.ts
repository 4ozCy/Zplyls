import type { Entry } from './types.ts';

type RawArtist = { id?: string | null; name?: string | null } | null;
type RawObject = {
  type?: string;
  uri?: string | null;
  name?: string | null;
  is_local?: boolean;
  artists?: RawArtist[] | null;
  album?: { id?: string | null; name?: string | null; images?: { url: string; width?: number | null }[] | null } | null;
  show?: { id?: string | null; name?: string | null; images?: { url: string; width?: number | null }[] | null } | null;
  images?: { url: string; width?: number | null }[] | null;
};
/** A playlist item as returned by GET /playlists/{id}/items. `item` is current; `track` is the deprecated name. */
export type RawPlaylistItem = { is_local?: boolean; item?: RawObject | null; track?: RawObject | null } | null;

const smallest = (images?: { url: string; width?: number | null }[] | null) =>
  images?.length ? [...images].sort((a, b) => (a.width ?? 0) - (b.width ?? 0))[0].url : null;

export function normalizeItem(raw: RawPlaylistItem, pos: number): Entry {
  const obj = raw?.item ?? raw?.track ?? null;
  if (!obj) return { pos, uri: null, name: 'Unavailable item', artists: [], album: null, image: null, kind: 'missing' };

  const isLocal = Boolean(raw?.is_local || obj.is_local);
  const artists = (obj.artists ?? [])
    .filter((a): a is NonNullable<RawArtist> => Boolean(a?.name || a?.id))
    // Local files have no artist id; fall back to the lowercased name so they can still be grouped.
    .map((a) => ({ key: a.id ? `id:${a.id}` : `name:${(a.name ?? '').trim().toLowerCase()}`, name: a.name ?? 'Unknown artist' }));

  if (obj.type === 'episode') {
    const show = obj.show;
    return {
      pos,
      uri: obj.uri ?? null,
      name: obj.name ?? 'Untitled episode',
      artists: show?.name ? [{ key: show.id ? `show:${show.id}` : `name:${show.name.toLowerCase()}`, name: show.name }] : [],
      album: show?.name ? { key: `show:${show.id ?? show.name}`, name: show.name } : null,
      image: smallest(obj.images ?? show?.images),
      kind: 'episode',
    };
  }

  const album = obj.album?.name ? { key: obj.album.id ? `id:${obj.album.id}` : `name:${obj.album.name.toLowerCase()}`, name: obj.album.name } : null;
  return {
    pos,
    uri: obj.uri ?? null,
    name: obj.name ?? 'Untitled track',
    artists,
    album,
    image: smallest(obj.album?.images),
    kind: isLocal ? 'local' : 'track',
  };
}
