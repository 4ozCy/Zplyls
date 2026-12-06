// Normalized playlist data. Independent of the Spotify API shape so sorting can be tested alone.

export type Artist = { key: string; name: string };

export type Entry = {
  /** Position in the playlist when it was loaded. Stable identity for one load. */
  pos: number;
  /** spotify:track:…, spotify:episode:…, spotify:local:…, or null when Spotify returned no item. */
  uri: string | null;
  name: string;
  artists: Artist[];
  album: { key: string; name: string } | null;
  image: string | null;
  kind: 'track' | 'episode' | 'local' | 'missing';
};

/** One Spotify reorder request: move `rangeLength` items starting at `rangeStart` to before `insertBefore`. */
export type Move = { rangeStart: number; insertBefore: number; rangeLength: number };
