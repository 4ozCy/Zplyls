// App-wide state shared between screens: auth status, the loaded playlist and the pending sort plan.
import { useSyncExternalStore } from 'react';
import type { Entry } from './core/types.ts';
import { getAccessToken, refreshToken, setSignedOutListener } from './spotify/auth.ts';
import { createClient, type Request } from './spotify/http.ts';
import type { Me, PlaylistMeta } from './spotify/playlists.ts';
import { clearTokens, loadTokens } from './storage.ts';

/** Development preview with fake data: only when built with EXPO_PUBLIC_FIXTURES=1. */
export const FIXTURES = process.env.EXPO_PUBLIC_FIXTURES === '1';

export const request: Request = FIXTURES
  ? // eslint-disable-next-line @typescript-eslint/no-require-imports -- dev-only module, kept out of normal builds' code path
    require('./dev/fixtures.ts').fixtureRequest
  : createClient({ getToken: getAccessToken, refresh: refreshToken });

export type SortMode = 'artist' | 'album' | 'groupArtist' | 'shuffle' | 'restore';
export type Plan = { mode: SortMode; priorities: { key: string; name: string }[]; savedUris?: (string | null)[]; label: string };

type State = {
  auth: 'loading' | 'signedOut' | 'signedIn';
  me: Me | null;
  // shortcut: playlist + plan live in memory only; if Android kills the app mid-flow the user reloads the playlist.
  playlist: PlaylistMeta | null;
  entries: Entry[];
  plan: Plan | null;
  /** Order approved on the preview screen, handed to the apply screen. */
  target: Entry[] | null;
};

let state: State = { auth: 'loading', me: null, playlist: null, entries: [], plan: null, target: null };
const listeners = new Set<() => void>();

export function setState(patch: Partial<State>) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
export const getState = () => state;
const subscribe = (l: () => void) => (listeners.add(l), () => void listeners.delete(l));
export const useSession = <T>(select: (s: State) => T) => useSyncExternalStore(subscribe, () => select(state));

export async function initAuth() {
  if (FIXTURES) return setState({ auth: 'signedIn' });
  const tokens = await loadTokens().catch(() => null);
  setState({ auth: tokens ? 'signedIn' : 'signedOut' });
}

/** Clears stored credentials and everything loaded with them. */
export async function signOut() {
  await clearTokens();
  setState({ auth: 'signedOut', me: null, playlist: null, entries: [], plan: null });
}

setSignedOutListener(() => setState({ auth: 'signedOut', me: null, playlist: null, entries: [], plan: null }));

/** Why the app can't modify this playlist, or null when it can. */
export function editBlockReason(playlist: PlaylistMeta, me: Me | null, scopes: string[] | null): string | null {
  if (playlist.ownerId !== me?.id && !playlist.collaborative)
    return 'You don’t own this playlist and it isn’t collaborative, so Spotify won’t let Zplyls change it.';
  if (scopes && !['playlist-modify-public', 'playlist-modify-private'].every((s) => scopes.includes(s)))
    return 'Your Spotify authorization doesn’t include playlist editing. Disconnect in Settings and connect again to grant it.';
  return null;
}
