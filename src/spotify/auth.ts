// Spotify sign-in: Authorization Code with PKCE. No client secret exists anywhere in this app.
import * as AuthSession from 'expo-auth-session';
import Constants from 'expo-constants';
import * as WebBrowser from 'expo-web-browser';
import { clearTokens, loadTokens, saveTokens, type StoredTokens } from '../storage.ts';

WebBrowser.maybeCompleteAuthSession();

export const discovery = {
  authorizationEndpoint: 'https://accounts.spotify.com/authorize',
  tokenEndpoint: 'https://accounts.spotify.com/api/token',
};

/** Only what the features need: read own/collaborative playlists and reorder them. */
export const SCOPES = ['playlist-read-private', 'playlist-read-collaborative', 'playlist-modify-public', 'playlist-modify-private'];

export const clientId: string = (Constants.expoConfig?.extra?.spotifyClientId as string | undefined)?.trim() ?? '';
export const REDIRECT_URI = 'zplyls://callback';

export type SignInResult = { ok: true } | { ok: false; message: string };

export async function signIn(): Promise<SignInResult> {
  if (!clientId) return { ok: false, message: 'Spotify Client ID is not configured in app.json (expo.extra.spotifyClientId).' };
  const redirectUri = AuthSession.makeRedirectUri({ native: REDIRECT_URI });
  const request = new AuthSession.AuthRequest({
    clientId,
    scopes: SCOPES,
    redirectUri,
    usePKCE: true,
    responseType: AuthSession.ResponseType.Code,
  });

  let result: AuthSession.AuthSessionResult;
  try {
    result = await request.promptAsync(discovery);
  } catch (e) {
    return { ok: false, message: `Could not open the Spotify sign-in page. ${e instanceof Error ? e.message : ''}` };
  }
  if (result.type === 'cancel' || result.type === 'dismiss') return { ok: false, message: 'Sign-in was cancelled.' };
  if (result.type !== 'success' && result.type !== 'error') return { ok: false, message: 'Sign-in did not complete.' };
  if (result.type === 'error') {
    // AuthRequest also lands here when `state` doesn't match (an invalid or forged redirect).
    const code = result.error?.code ?? result.params.error;
    if (code === 'access_denied') return { ok: false, message: 'You declined the permissions Zplyls needs. Nothing was changed.' };
    return { ok: false, message: `Spotify sign-in failed: ${result.error?.description ?? code ?? 'unknown error'}.` };
  }
  if (!result.params.code || !request.codeVerifier) return { ok: false, message: 'Spotify did not return an authorization code.' };

  try {
    const token = await AuthSession.exchangeCodeAsync(
      { clientId, code: result.params.code, redirectUri, extraParams: { code_verifier: request.codeVerifier } },
      discovery,
    );
    await saveTokens(toStored(token));
    return { ok: true };
  } catch (e) {
    return { ok: false, message: `Could not finish sign-in with Spotify. ${e instanceof Error ? e.message : ''}` };
  }
}

const toStored = (t: AuthSession.TokenResponse, previousRefresh?: string): StoredTokens => ({
  accessToken: t.accessToken,
  // Spotify may omit a new refresh token on refresh; keep using the old one then.
  refreshToken: t.refreshToken ?? previousRefresh ?? '',
  expiresAt: (t.issuedAt + (t.expiresIn ?? 3600)) * 1000,
  scope: t.scope ?? SCOPES.join(' '),
});

let refreshing: Promise<string | null> | null = null;

/** Refreshes the access token. Returns null (and signs out) when Spotify rejects the refresh token. */
export function refreshToken(): Promise<string | null> {
  refreshing ??= (async () => {
    try {
      const stored = await loadTokens();
      if (!stored?.refreshToken) return null;
      try {
        const t = await AuthSession.refreshAsync({ clientId, refreshToken: stored.refreshToken }, discovery);
        const next = toStored(t, stored.refreshToken);
        await saveTokens(next);
        return next.accessToken;
      } catch (e) {
        // invalid_grant = revoked or expired refresh token. Other errors (e.g. offline) keep the session.
        if ((e as { code?: string })?.code === 'invalid_grant') {
          await clearTokens();
          notifySignedOut();
          return null;
        }
        throw e;
      }
    } finally {
      refreshing = null;
    }
  })();
  return refreshing;
}

export async function getAccessToken(): Promise<string | null> {
  const stored = await loadTokens();
  if (!stored) return null;
  if (stored.expiresAt - 60_000 > Date.now()) return stored.accessToken;
  return refreshToken();
}

export async function grantedScopes(): Promise<string[]> {
  if (process.env.EXPO_PUBLIC_FIXTURES === '1') return SCOPES;
  return (await loadTokens())?.scope.split(' ') ?? [];
}

let onSignedOut: (() => void) | null = null;
export const setSignedOutListener = (fn: () => void) => void (onSignedOut = fn);
const notifySignedOut = () => onSignedOut?.();
