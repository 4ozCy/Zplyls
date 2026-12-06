// Development-only fake Spotify API, enabled with EXPO_PUBLIC_FIXTURES=1 (UI preview without a Spotify account).
// Mutations are applied in memory so the apply/undo/duplicates flows can be exercised.
import type { Request } from '../spotify/http.ts';

type Track = { name: string; artists: string[]; album: string; local?: boolean };

const T = (name: string, artists: string, album: string, local = false): Track => ({ name, artists: artists.split(' & '), album, local });

const tracks: Track[] = [
  T('Treasure', 'Bruno Mars', 'Unorthodox Jukebox'),
  T('From The Start', 'Laufey', 'Bewitched'),
  T('Do I Wanna Know?', 'Arctic Monkeys', 'AM'),
  T('Valentine', 'Laufey', 'Everything I Know About Love'),
  T('Leave The Door Open', 'Bruno Mars & Anderson .Paak', 'An Evening With Silk Sonic'),
  T('Bewitched', 'Laufey', 'Bewitched'),
  T('505', 'Arctic Monkeys', 'Favourite Worst Nightmare'),
  T('Kill Bill', 'SZA', 'SOS'),
  T('Treasure', 'Bruno Mars', 'Unorthodox Jukebox'),
  T('Promise', 'Laufey', 'Bewitched'),
  T('Snooze', 'SZA', 'SOS'),
  T('Why’d You Only Call Me When You’re High?', 'Arctic Monkeys', 'AM'),
  T('Versace on the Floor', 'Bruno Mars', '24K Magic'),
  T('Let You Break My Heart Again', 'Laufey & Philharmonia Orchestra', 'Let You Break My Heart Again'),
  T('Voice memo 03', 'Unknown', 'Local files', true),
  T('Fluorescent Adolescent', 'Arctic Monkeys', 'Favourite Worst Nightmare'),
  T('From The Start', 'Laufey', 'Bewitched'),
  T('Saturn', 'SZA', 'Saturn'),
  T('Locked Out of Heaven', 'Bruno Mars', 'Unorthodox Jukebox'),
  T('Dreamer', 'Laufey', 'Everything I Know About Love'),
  T('R U Mine?', 'Arctic Monkeys', 'AM'),
  T('Good Days', 'SZA', 'Good Days'),
  T('Die With A Smile', 'Lady Gaga & Bruno Mars', 'Die With A Smile'),
  T('Falling Behind', 'Laufey', 'Typical of Me'),
];

const slug = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '');
const toItem = (t: Track) => ({
  is_local: !!t.local,
  item: {
    type: 'track',
    uri: t.local ? `spotify:local:${slug(t.name)}` : `spotify:track:${slug(t.name)}`,
    name: t.name,
    is_local: !!t.local,
    artists: t.artists.map((a) => ({ id: t.local ? null : slug(a), name: a })),
    album: { id: slug(t.album), name: t.album, images: [] },
  },
});

let items = tracks.map(toItem);
let snapshot = 1;

const playlists = [
  { id: 'mix', name: 'Late Night Mix', snapshot_id: '', images: [], owner: { id: 'me', display_name: 'You' }, collaborative: false },
  { id: 'road', name: 'Road Trip 2026', snapshot_id: 's', images: [], owner: { id: 'me', display_name: 'You' }, collaborative: false, items: { total: 112 } },
  { id: 'shared', name: 'Friday Office Queue', snapshot_id: 's', images: [], owner: { id: 'sam', display_name: 'Sam' }, collaborative: true, items: { total: 48 } },
];

const delay = <T,>(v: T) => new Promise<T>((r) => setTimeout(() => r(v), 350));

export const fixtureRequest: Request = async <T,>(path: string, init: { method?: string; body?: unknown } = {}): Promise<T> => {
  const method = init.method ?? 'GET';
  const body = init.body as Record<string, any> | undefined;
  const p = path.replace('https://api.spotify.com/v1', '');
  if (p === '/me') return delay({ id: 'me', display_name: 'Preview user' } as T);
  if (p.startsWith('/me/playlists'))
    return delay({ items: playlists.map((x) => (x.id === 'mix' ? { ...x, snapshot_id: `s${snapshot}`, items: { total: items.length } } : x)), next: null, total: 3 } as T);
  if (/^\/playlists\/mix\/items/.test(p)) {
    if (method === 'GET') return delay({ items, next: null, total: items.length } as T);
    if (method === 'PUT') {
      const run = items.splice(body!.range_start, body!.range_length);
      const at = body!.insert_before > body!.range_start ? body!.insert_before - body!.range_length : body!.insert_before;
      items.splice(at, 0, ...run);
    }
    if (method === 'DELETE') {
      const gone = new Set((body!.items as { uri: string }[]).map((x) => x.uri));
      items = items.filter((x) => !gone.has(x.item.uri));
    }
    if (method === 'POST') {
      const add = (body!.uris as string[]).map((uri) => tracks.map(toItem).find((x) => x.item.uri === uri)!);
      items.splice(body!.position ?? items.length, 0, ...add);
    }
    return delay({ snapshot_id: `s${++snapshot}` } as T);
  }
  if (p.startsWith('/playlists/mix')) return delay({ ...playlists[0], snapshot_id: `s${snapshot}`, items: { total: items.length } } as T);
  throw new Error(`Preview data has no response for ${method} ${p}`);
};
