// Tokens go to the Android Keystore-backed SecureStore. Order snapshots (track URIs only) go to AsyncStorage.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';

export type StoredTokens = { accessToken: string; refreshToken: string; expiresAt: number; scope: string };

const TOKENS = 'spotify.tokens';

export async function loadTokens(): Promise<StoredTokens | null> {
  const raw = await SecureStore.getItemAsync(TOKENS);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as StoredTokens;
  } catch {
    await SecureStore.deleteItemAsync(TOKENS);
    return null;
  }
}
export const saveTokens = (t: StoredTokens) => SecureStore.setItemAsync(TOKENS, JSON.stringify(t));
export const clearTokens = () => SecureStore.deleteItemAsync(TOKENS);

export type Snapshot = { playlistId: string; playlistName: string; savedAt: number; label: string; uris: (string | null)[] };

const snapKey = (playlistId: string) => `snapshots:${playlistId}`;
const MAX_SNAPSHOTS = 5;

export async function loadSnapshots(playlistId: string): Promise<Snapshot[]> {
  try {
    return JSON.parse((await AsyncStorage.getItem(snapKey(playlistId))) ?? '[]');
  } catch {
    return [];
  }
}

/** Newest first, capped. Throws if storage fails so callers can refuse to modify without a backup. */
export async function saveSnapshot(s: Snapshot) {
  const list = [s, ...(await loadSnapshots(s.playlistId))].slice(0, MAX_SNAPSHOTS);
  await AsyncStorage.setItem(snapKey(s.playlistId), JSON.stringify(list));
}

export async function clearCachedData() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith('snapshots:'));
  await AsyncStorage.multiRemove(keys);
}
