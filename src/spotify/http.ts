// Spotify Web API request helper: auth header, one token refresh on 401, Retry-After on 429, backoff on 5xx/network.

export const API = 'https://api.spotify.com/v1';

export type ErrorKind = 'auth' | 'forbidden' | 'notFound' | 'rateLimited' | 'network' | 'server' | 'badRequest';

export class SpotifyError extends Error {
  status: number;
  kind: ErrorKind;
  constructor(status: number, kind: ErrorKind, message: string) {
    super(message);
    this.status = status;
    this.kind = kind;
  }
}

export type ClientDeps = {
  getToken: () => Promise<string | null>;
  /** Forces a token refresh; returns null when the session can't be renewed (signed out). */
  refresh: () => Promise<string | null>;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
  maxRetries?: number;
};

export type Request = <T>(pathOrUrl: string, init?: { method?: string; body?: unknown }) => Promise<T>;

const kindOf = (status: number): ErrorKind =>
  status === 401 ? 'auth' : status === 403 ? 'forbidden' : status === 404 ? 'notFound' : status === 429 ? 'rateLimited' : status >= 500 ? 'server' : 'badRequest';

export function createClient(deps: ClientDeps): Request {
  const doFetch = deps.fetch ?? fetch;
  const sleep = deps.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const maxRetries = deps.maxRetries ?? 4;

  return async function request<T>(pathOrUrl: string, init: { method?: string; body?: unknown } = {}): Promise<T> {
    const url = pathOrUrl.startsWith('http') ? pathOrUrl : API + pathOrUrl;
    let token = await deps.getToken();
    if (!token) throw new SpotifyError(401, 'auth', 'Not connected to Spotify.');
    let refreshed = false;

    for (let attempt = 0; ; attempt++) {
      let res: Response;
      try {
        res = await doFetch(url, {
          method: init.method ?? 'GET',
          headers: { Authorization: `Bearer ${token}`, ...(init.body ? { 'Content-Type': 'application/json' } : {}) },
          body: init.body ? JSON.stringify(init.body) : undefined,
        });
      } catch {
        if (attempt < maxRetries) {
          await sleep(500 * 2 ** attempt);
          continue;
        }
        throw new SpotifyError(0, 'network', 'Network error. Check your connection and try again.');
      }

      if (res.ok) {
        const text = await res.text();
        return (text ? JSON.parse(text) : {}) as T;
      }
      if (res.status === 401 && !refreshed) {
        refreshed = true;
        token = await deps.refresh();
        if (!token) throw new SpotifyError(401, 'auth', 'Your Spotify session expired. Please connect again.');
        continue;
      }
      if ((res.status === 429 || res.status >= 500) && attempt < maxRetries) {
        const retryAfter = Number(res.headers.get('Retry-After'));
        await sleep(retryAfter > 0 ? Math.min(retryAfter, 60) * 1000 : 1000 * 2 ** attempt);
        continue;
      }
      let message = `Spotify returned ${res.status}.`;
      try {
        const body = await res.json();
        if (body?.error?.message) message = `${body.error.message} (${res.status})`;
      } catch {}
      throw new SpotifyError(res.status, kindOf(res.status), message);
    }
  };
}

/** Message suitable for the UI. Never includes tokens. */
export function describeError(e: unknown): string {
  if (e instanceof SpotifyError) {
    if (e.kind === 'forbidden')
      return `Spotify refused this request (403). The app may be in development mode without your account on its allowlist, or you lack permission for this playlist. ${e.message}`;
    if (e.kind === 'rateLimited') return `Spotify is rate-limiting requests. Wait a minute and try again. ${e.message}`;
    return e.message;
  }
  return e instanceof Error ? e.message : 'Something went wrong.';
}
