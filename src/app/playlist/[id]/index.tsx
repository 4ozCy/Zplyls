import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Artwork, Button, Message, ProgressBar, SearchField, Segmented, TRACK_ROW_HEIGHT, TrackRow, text } from '../../../components/ui.tsx';
import { planDedupe } from '../../../core/dedupe.ts';
import { enterUp } from '../../../motion.ts';
import { request, setState, useSession, type Plan } from '../../../session.ts';
import { describeError } from '../../../spotify/http.ts';
import { getEntries, getPlaylist } from '../../../spotify/playlists.ts';
import { loadSnapshots, type Snapshot } from '../../../storage.ts';
import { colors, space } from '../../../theme.ts';

export default function PlaylistDetails() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const playlist = useSession((s) => (s.playlist?.id === id ? s.playlist : null));
  const entries = useSession((s) => (s.playlist?.id === id ? s.entries : null));
  const [progress, setProgress] = useState<{ loaded: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [scope, setScope] = useState<'all' | 'artist'>('all');
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);

  const load = useCallback(async () => {
    try {
      const meta = await getPlaylist(request, id);
      setProgress({ loaded: 0, total: meta.total });
      const list = await getEntries(request, id, (loaded, total) => setProgress({ loaded, total }));
      setState({ playlist: meta, entries: list, plan: null });
    } catch (e) {
      setError(describeError(e));
    } finally {
      setProgress(null);
    }
  }, [id]);

  // Load when the session doesn't hold this playlist (first open, or cleared after a failed refresh).
  const missing = !playlist;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; state is only set after an await
    if (missing) load();
  }, [missing, load]);

  useFocusEffect(
    useCallback(() => {
      loadSnapshots(id).then(setSnapshots);
    }, [id]),
  );

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!entries || !q) return entries ?? [];
    return entries.filter(
      (e) =>
        e.artists.some((a) => a.name.toLowerCase().includes(q)) ||
        (scope === 'all' && (e.name.toLowerCase().includes(q) || e.album?.name.toLowerCase().includes(q))),
    );
  }, [entries, query, scope]);

  const extraCopies = useMemo(() => planDedupe(entries ?? []).extras.length, [entries]);

  const preview = (plan: Plan) => {
    setState({ plan });
    router.push({ pathname: '/playlist/[id]/preview', params: { id } });
  };

  if (error) return <Message title="Couldn't load this playlist" body={error} action={<Button label="Try again" kind="secondary" onPress={() => (setError(null), load())} />} />;
  if (!playlist || !entries)
    return (
      <View style={{ padding: space.xl, gap: space.md }}>
        <Message title="Loading tracks…" body={progress?.total ? `${progress.loaded} of ${progress.total}` : undefined} loading />
        {progress?.total ? <ProgressBar value={progress.loaded / progress.total} /> : null}
      </View>
    );

  return (
    <FlatList
      data={visible}
      keyExtractor={(e) => String(e.pos)}
      getItemLayout={(_, i) => ({ length: TRACK_ROW_HEIGHT, offset: TRACK_ROW_HEIGHT * i, index: i })}
      initialNumToRender={15}
      windowSize={7}
      removeClippedSubviews
      renderItem={({ item }) => <TrackRow entry={item} index={item.pos} />}
      ListHeaderComponent={
        <View style={{ padding: space.lg, gap: space.md }}>
          <Stack.Screen options={{ title: '' }} />
          <Animated.View entering={enterUp()} style={{ flexDirection: 'row', alignItems: 'center' }}>
            <Artwork uri={playlist.image} size={88} />
            <View style={{ flex: 1, marginLeft: space.lg }}>
              <Text style={text.h1} numberOfLines={2}>
                {playlist.name}
              </Text>
              <Text style={text.small}>
                {entries.length} items · by {playlist.ownerName}
              </Text>
            </View>
          </Animated.View>
          <Animated.View entering={enterUp(60)} style={{ gap: space.md }}>
          <Button label="Sort by artist" onPress={() => router.push({ pathname: '/playlist/[id]/artists', params: { id } })} disabled={!entries.length} />
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <View style={{ flex: 1 }}>
              <Button label="Sort by album" kind="secondary" disabled={!entries.length} onPress={() => preview({ mode: 'album', priorities: [], label: 'Sorted by album' })} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label="Group by artist" kind="secondary" disabled={!entries.length} onPress={() => preview({ mode: 'groupArtist', priorities: [], label: 'Grouped by artist' })} />
            </View>
          </View>
          <Button
            label={extraCopies ? `Check duplicates · ${extraCopies} extra ${extraCopies === 1 ? 'copy' : 'copies'}` : 'Check duplicates · none found'}
            kind="secondary"
            disabled={!entries.length}
            onPress={() => router.push({ pathname: '/playlist/[id]/duplicates', params: { id } })}
          />
          </Animated.View>
          {snapshots.length ? (
            <View style={{ gap: space.sm }}>
              <Text style={text.label}>Saved orders</Text>
              {snapshots.map((snap) => (
                <Button
                  key={snap.savedAt}
                  kind="secondary"
                  label={`Restore order from ${new Date(snap.savedAt).toLocaleString()}`}
                  onPress={() => preview({ mode: 'restore', priorities: [], savedUris: snap.uris, label: 'Restored saved order' })}
                />
              ))}
            </View>
          ) : null}
          <SearchField value={query} onChangeText={setQuery} placeholder={scope === 'all' ? 'Search title, artist, album' : 'Filter by artist'} />
          <Segmented
            value={scope}
            onChange={setScope}
            options={[
              { value: 'all', label: 'All fields' },
              { value: 'artist', label: 'Artist only' },
            ]}
          />
          {query ? <Text style={text.small}>{visible.length} matching</Text> : null}
        </View>
      }
      ListEmptyComponent={<Message title={query ? 'No matching tracks' : 'This playlist is empty'} />}
      contentContainerStyle={{ paddingBottom: space.xl }}
      style={s.list}
    />
  );
}

const s = StyleSheet.create({ list: { flex: 1, backgroundColor: colors.bg } });
