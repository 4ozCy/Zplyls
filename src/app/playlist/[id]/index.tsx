import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { Artwork, Button, Chip, glass, Icon, Message, PressableScale, ProgressBar, SearchField, Segmented, SkeletonRows, TRACK_ROW_HEIGHT, TrackRow, text, type IconName } from '../../../components/ui.tsx';
import { BeamBorder, flyIn, gradient, Halo, TiltCard } from '../../../components/vfx.tsx';
import { planDedupe } from '../../../core/dedupe.ts';
import { artistsIn } from '../../../core/sort.ts';
import { request, setState, useSession, type Plan } from '../../../session.ts';
import { describeError } from '../../../spotify/http.ts';
import { getEntries, getPlaylist } from '../../../spotify/playlists.ts';
import { loadSnapshots, type Snapshot } from '../../../storage.ts';
import { colors, radius, space, tint } from '../../../theme.ts';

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

  // Scroll drives the hero (parallax + fade) and fades the header title in once the hero's name is gone.
  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => scrollY.set(e.contentOffset.y));
  const heroStyle = useAnimatedStyle(() => {
    const y = scrollY.get();
    return {
      opacity: interpolate(y, [0, 150], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: y > 0 ? y * 0.35 : 0 }, { scale: interpolate(y, [-120, 0, 150], [1.06, 1, 0.96], Extrapolation.CLAMP) }],
    };
  });
  const titleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [100, 150], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.get(), [100, 150], [6, 0], Extrapolation.CLAMP) }],
  }));

  const extraCopies = useMemo(() => planDedupe(entries ?? []).extras.length, [entries]);
  const artistCount = useMemo(() => artistsIn(entries ?? []).length, [entries]);

  const t = tint(playlist?.name ?? '');

  const preview = (plan: Plan) => {
    setState({ plan });
    router.push({ pathname: '/playlist/[id]/preview', params: { id } });
  };

  if (error) return <Message icon="cloud-off" title="Couldn't load this playlist" body={error} action={<Button label="Try again" kind="secondary" onPress={() => (setError(null), load())} />} />;
  if (!playlist || !entries)
    return (
      <View style={{ paddingVertical: space.lg, gap: space.md }}>
        <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
          <Text style={text.small} accessibilityLiveRegion="polite">
            {progress?.total ? `Loading tracks · ${progress.loaded} of ${progress.total}` : 'Loading playlist…'}
          </Text>
          <ProgressBar value={progress?.total ? progress.loaded / progress.total : 0} />
        </View>
        <SkeletonRows count={9} art={40} />
      </View>
    );

  return (
    <Animated.FlatList
      data={visible}
      onScroll={onScroll}
      scrollEventThrottle={16}
      keyboardShouldPersistTaps="handled"
      keyExtractor={(e) => String(e.pos)}
      getItemLayout={(_, i) => ({ length: TRACK_ROW_HEIGHT, offset: TRACK_ROW_HEIGHT * i, index: i })}
      initialNumToRender={15}
      windowSize={7}
      removeClippedSubviews
      renderItem={({ item, index }) =>
        index < 12 ? (
          <Animated.View entering={flyIn(index * 35)}>
            <TrackRow entry={item} index={item.pos} />
          </Animated.View>
        ) : (
          <TrackRow entry={item} index={item.pos} />
        )
      }
      ListHeaderComponent={
        <View style={{ padding: space.lg, gap: space.md }}>
          <Stack.Screen
            options={{
              headerTitle: () => (
                <Animated.Text style={[{ color: colors.text, fontSize: 17, fontWeight: '600', maxWidth: 240 }, titleStyle]} numberOfLines={1}>
                  {playlist.name}
                </Animated.Text>
              ),
            }}
          />
          <Animated.View entering={flyIn()} style={heroStyle}>
            <TiltCard>
              <BeamBorder color={t.fg} radius={radius.lg + 2}>
                <View style={[s.hero, { backgroundColor: t.soft }, gradient(`radial-gradient(circle at 18% 50%, ${t.glow} 0%, rgba(0,0,0,0) 62%)`)]}>
                  <Artwork uri={playlist.image} size={96} seed={playlist.name} icon="queue-music" />
                  <View style={{ flex: 1, gap: space.sm }}>
                    <Text style={[text.h1, { textShadowColor: t.glow, textShadowRadius: 20, textShadowOffset: { width: 0, height: 0 } }]} numberOfLines={2} selectable>
                      {playlist.name}
                    </Text>
                    <Text style={[text.small, { color: colors.textDim }]} numberOfLines={1}>
                      by {playlist.ownerName}
                      {playlist.collaborative ? ' · Collaborative' : ''}
                    </Text>
                    <View style={{ flexDirection: 'row', gap: 6, flexWrap: 'wrap' }}>
                      <Chip icon="music-note" label={`${entries.length}`} />
                      <Chip icon="person" label={`${artistCount}`} />
                      {extraCopies ? <Chip icon="content-copy" color={colors.warn} label={`${extraCopies}`} /> : null}
                    </View>
                  </View>
                </View>
              </BeamBorder>
            </TiltCard>
          </Animated.View>
          <Animated.View entering={flyIn(120)} style={{ gap: space.sm }}>
            <Button icon="person-search" label="Sort by artist" onPress={() => router.push({ pathname: '/playlist/[id]/artists', params: { id } })} disabled={!entries.length} />
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Tile icon="album" label="By album" disabled={!entries.length} onPress={() => preview({ mode: 'album', priorities: [], label: 'Sorted by album' })} />
              <Tile icon="groups" label="Group artists" disabled={!entries.length} onPress={() => preview({ mode: 'groupArtist', priorities: [], label: 'Grouped by artist' })} />
            </View>
            <View style={{ flexDirection: 'row', gap: space.sm }}>
              <Tile
                icon="content-copy"
                label={extraCopies ? `${extraCopies} duplicate${extraCopies === 1 ? '' : 's'}` : 'No duplicates'}
                tone={extraCopies > 0 ? 'warn' : undefined}
                disabled={!entries.length}
                onPress={() => router.push({ pathname: '/playlist/[id]/duplicates', params: { id } })}
              />
              <Tile icon="person-remove" label="Remove by artist" tone="danger" disabled={!entries.length} onPress={() => router.push({ pathname: '/playlist/[id]/remove', params: { id } })} />
            </View>
          </Animated.View>
          {snapshots.length ? (
            <View style={{ gap: space.sm }}>
              <Text style={text.label}>Saved orders</Text>
              {snapshots.map((snap) => (
                <PressableScale
                  key={snap.savedAt}
                  scale={0.98}
                  accessibilityRole="button"
                  accessibilityLabel={`Restore order from ${new Date(snap.savedAt).toLocaleString()}`}
                  onPress={() => preview({ mode: 'restore', priorities: [], savedUris: snap.uris, label: 'Restored saved order' })}
                  style={s.snap}
                >
                  <Icon name="history" size={20} color={colors.textDim} />
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: colors.text, fontSize: 15, fontWeight: '500' }}>{new Date(snap.savedAt).toLocaleString()}</Text>
                    <Text style={text.small}>{snap.uris.length} items · tap to preview restore</Text>
                  </View>
                  <Icon name="chevron-right" size={20} color={colors.textFaint} />
                </PressableScale>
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
          <Text style={[text.label, { marginTop: space.sm }]}>{query ? `${visible.length} matching` : 'Tracks'}</Text>
        </View>
      }
      ListEmptyComponent={<Message icon={query ? "search-off" : "playlist-remove"} title={query ? "No matching tracks" : "This playlist is empty"} />}
      contentContainerStyle={{ paddingBottom: space.xl }}
      style={s.list}
    />
  );
}

function Tile({ icon, label, onPress, disabled, tone }: { icon: IconName; label: string; onPress: () => void; disabled?: boolean; tone?: 'warn' | 'danger' }) {
  const rgb = tone === 'warn' ? '253,230,138' : tone === 'danger' ? '252,165,165' : '167,243,208';
  const color = tone === 'warn' ? colors.warn : tone === 'danger' ? colors.danger : colors.accent;
  return (
    <View style={{ flex: 1 }}>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        style={[s.tile, gradient(`radial-gradient(circle at 0% 0%, rgba(${rgb},0.22) 0%, rgba(${rgb},0) 70%)`)]}
      >
        <View style={[s.tileIcon, { backgroundColor: `rgba(${rgb},0.1)`, borderColor: `rgba(${rgb},0.32)` }]}>
          {/* Duplicates waiting: the icon breathes to draw the eye. */}
          {tone === 'warn' && !disabled ? <Halo rgb={rgb} radius={18} /> : null}
          <Icon name={icon} size={20} color={color} />
        </View>
        <Text style={s.tileText} numberOfLines={2}>
          {label}
        </Text>
      </PressableScale>
    </View>
  );
}

const s = StyleSheet.create({
  list: { flex: 1 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: space.lg, padding: space.lg, borderRadius: radius.lg, borderCurve: 'continuous' },
  tile: { ...glass, minHeight: 100, padding: space.md, gap: space.sm, justifyContent: 'space-between', borderRadius: radius.lg, borderCurve: 'continuous' },
  tileIcon: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  tileText: { color: colors.text, fontSize: 13, fontWeight: '600' },
  snap: { ...glass, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md, borderCurve: 'continuous' },
});
