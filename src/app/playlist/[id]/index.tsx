import { router, Stack, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { Extrapolation, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useDerivedValue, useSharedValue } from 'react-native-reanimated';
import { Artwork, Button, Icon, Message, PressableScale, ProgressBar, SearchField, Segmented, SkeletonRows, Stat, TRACK_ROW_HEIGHT, TrackRow, text, type IconName } from '../../../components/ui.tsx';
import { Record, Reveal, SortStrip } from '../../../components/vfx.tsx';
import { planDedupe } from '../../../core/dedupe.ts';
import { artistsIn } from '../../../core/sort.ts';
import { CSS_EASE_OUT, enterUp } from '../../../motion.ts';
import { request, setState, useSession, type Plan } from '../../../session.ts';
import { describeError } from '../../../spotify/http.ts';
import { getEntries, getPlaylist } from '../../../spotify/playlists.ts';
import { loadSnapshots, type Snapshot } from '../../../storage.ts';
import { colors, fonts, space, tint, type } from '../../../theme.ts';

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
      opacity: interpolate(y, [0, 260], [1, 0], Extrapolation.CLAMP),
      transform: [{ translateY: y > 0 ? y * 0.35 : 0 }],
    };
  });
  const turn = useDerivedValue(() => scrollY.get() * 0.8);
  const titleStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.get(), [200, 260], [0, 1], Extrapolation.CLAMP),
    transform: [{ translateY: interpolate(scrollY.get(), [200, 260], [6, 0], Extrapolation.CLAMP) }],
  }));

  const extraCopies = useMemo(() => planDedupe(entries ?? []).extras.length, [entries]);
  const artistCount = useMemo(() => artistsIn(entries ?? []).length, [entries]);
  const stripColors = useMemo(() => (entries ?? []).map((e) => tint(e.artists[0]?.name ?? e.name).ink), [entries]);

  const preview = (plan: Plan) => {
    setState({ plan });
    router.push({ pathname: '/playlist/[id]/preview', params: { id } });
  };

  if (error) return <Message icon="cloud-off" title="Couldn't load this playlist" body={error} action={<Button label="Try again" kind="secondary" onPress={() => (setError(null), load())} />} />;
  if (!playlist || !entries)
    return (
      <View style={{ paddingVertical: space.lg, gap: space.md }}>
        <View style={{ paddingHorizontal: space.lg, gap: space.sm }}>
          <Text style={text.label} accessibilityLiveRegion="polite">
            {progress?.total ? `Loading tracks · ${progress.loaded} of ${progress.total}` : 'Loading playlist…'}
          </Text>
          <ProgressBar value={progress?.total ? progress.loaded / progress.total : 0} />
        </View>
        <SkeletonRows count={9} art={40} />
      </View>
    );

  const go = (path: '/playlist/[id]/artists' | '/playlist/[id]/duplicates' | '/playlist/[id]/remove') => router.push({ pathname: path, params: { id } });
  const empty = !entries.length;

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
          <Animated.View entering={enterUp(200 + index * 30)}>
            <TrackRow entry={item} index={item.pos} />
          </Animated.View>
        ) : (
          <TrackRow entry={item} index={item.pos} />
        )
      }
      ListHeaderComponent={
        <View style={{ padding: space.lg, gap: space.lg }}>
          <Stack.Screen
            options={{
              headerTitle: () => (
                <Animated.Text style={[s.headerTitle, titleStyle]} numberOfLines={1}>
                  {playlist.name}
                </Animated.Text>
              ),
            }}
          />
          <Animated.View style={[{ gap: space.lg }, heroStyle]}>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.lg }}>
              {/* The record slides out of the sleeve, then turns; scrolling scratches it. */}
              <View style={{ width: 128 + RECORD_OUT, height: 128 }}>
                <Animated.View
                  style={{
                    position: 'absolute',
                    top: 6,
                    left: 6,
                    transform: [{ translateX: RECORD_OUT }],
                    animationName: { from: { transform: [{ translateX: 0 }] }, to: { transform: [{ translateX: RECORD_OUT }] } },
                    animationDuration: '1100ms',
                    animationDelay: '350ms',
                    animationFillMode: 'backwards',
                    animationTimingFunction: CSS_EASE_OUT,
                  }}
                >
                  <Record size={116} uri={playlist.image} seed={playlist.name} spinning turn={turn} />
                </Animated.View>
                <Animated.View entering={enterUp()} style={s.sleeve}>
                  <Artwork uri={playlist.image} size={128} seed={playlist.name} />
                </Animated.View>
              </View>
              <View style={{ flex: 1, gap: 4 }}>
                <Text style={text.label}>{playlist.collaborative ? 'Collaborative playlist' : 'Playlist'}</Text>
                <Text style={text.body} numberOfLines={2}>
                  by {playlist.ownerName}
                </Text>
              </View>
            </View>
            <Reveal style={[type.display, playlist.name.length > 40 ? { fontSize: 32, lineHeight: 34 } : { fontSize: 44, lineHeight: 46 }]} delay={80}>
              {playlist.name}
            </Reveal>
            <View style={s.stats}>
              <Stat value={entries.length} label={entries.length === 1 ? 'track' : 'tracks'} />
              <Stat value={artistCount} label={artistCount === 1 ? 'artist' : 'artists'} />
              <Stat value={extraCopies} label={extraCopies === 1 ? 'extra copy' : 'extra copies'} color={extraCopies ? colors.warn : colors.text} />
            </View>
            {!empty ? (
              <View style={{ gap: space.sm }}>
                <SortStrip colors={stripColors} height={30} />
                <Text style={text.small}>Current order: one bar per track, coloured by artist.</Text>
              </View>
            ) : null}
          </Animated.View>

          <Animated.View entering={enterUp(120)} style={{ gap: space.md }}>
            <Button icon="person-search" label="Sort by artist" onPress={() => go('/playlist/[id]/artists')} disabled={empty} />
            <View>
              <Action delay={200} icon="album" title="By album" detail="Keep each album’s tracks together" disabled={empty} onPress={() => preview({ mode: 'album', priorities: [], label: 'Sorted by album' })} />
              <Action delay={260} icon="groups" title="Group artists" detail="Put each artist’s tracks side by side" disabled={empty} onPress={() => preview({ mode: 'groupArtist', priorities: [], label: 'Grouped by artist' })} />
              <Action
                delay={300}
                icon="shuffle"
                title="Shuffle"
                detail="Random order. Undo puts the old one back"
                disabled={empty}
                onPress={() => preview({ mode: 'shuffle', priorities: [], label: 'Shuffled' })}
              />
              <Action
                delay={320}
                icon="content-copy"
                title="Duplicates"
                detail={extraCopies ? `${extraCopies} extra ${extraCopies === 1 ? 'copy' : 'copies'} found` : 'None found'}
                tone={extraCopies ? 'warn' : undefined}
                disabled={empty}
                onPress={() => go('/playlist/[id]/duplicates')}
              />
              <Action delay={380} icon="person-remove" title="Remove by artist" detail="Clear out every track by chosen artists" tone="danger" disabled={empty} onPress={() => go('/playlist/[id]/remove')} />
            </View>
          </Animated.View>

          {snapshots.length ? (
            <View>
              <Text style={[text.label, { marginBottom: space.xs }]}>Saved orders</Text>
              {snapshots.map((snap) => (
                <Action
                  key={snap.savedAt}
                  icon="history"
                  title={snap.label}
                  detail={`${new Date(snap.savedAt).toLocaleString()} · ${snap.uris.length} items`}
                  a11y={`Restore order from ${new Date(snap.savedAt).toLocaleString()}`}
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
          <Text style={text.label}>{query ? `${visible.length} matching` : 'Tracks'}</Text>
        </View>
      }
      ListEmptyComponent={<Message icon={query ? 'search-off' : 'playlist-remove'} title={query ? 'No matching tracks' : 'This playlist is empty'} />}
      contentContainerStyle={{ paddingBottom: space.xl }}
      style={{ flex: 1 }}
    />
  );
}

/** One menu line: icon, title in the display face, a line of detail. Tone colours the title only. Rows stagger in by `delay`. */
function Action({
  icon,
  title,
  detail,
  onPress,
  disabled,
  tone,
  a11y,
  delay = 0,
}: {
  icon: IconName;
  title: string;
  detail: string;
  onPress: () => void;
  disabled?: boolean;
  tone?: 'warn' | 'danger';
  a11y?: string;
  delay?: number;
}) {
  const color = tone === 'warn' ? colors.warn : tone === 'danger' ? colors.danger : colors.text;
  return (
    <Animated.View entering={enterUp(delay)}>
      <PressableScale
        scale={0.98}
        accessibilityRole="button"
        accessibilityLabel={a11y ?? `${title}. ${detail}`}
        accessibilityState={{ disabled: !!disabled }}
        disabled={disabled}
        onPress={onPress}
        style={s.action}
      >
        <Icon name={icon} size={22} color={tone ? color : colors.textDim} />
        <View style={{ flex: 1 }}>
          <Text style={[s.actionTitle, { color }]} numberOfLines={1}>
            {title}
          </Text>
          <Text style={text.small} numberOfLines={1}>
            {detail}
          </Text>
        </View>
        <Icon name="chevron-right" size={22} color={colors.textFaint} />
      </PressableScale>
    </Animated.View>
  );
}

/** How far the record slides out of the hero sleeve. */
const RECORD_OUT = 52;

const s = StyleSheet.create({
  headerTitle: { color: colors.text, fontFamily: fonts.displayBold, fontSize: 22, textTransform: 'uppercase', maxWidth: 240 },
  sleeve: { borderRadius: 4, boxShadow: '0 14px 34px rgba(0,0,0,0.55)' },
  stats: { flexDirection: 'row', gap: space.md, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong },
  action: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  actionTitle: { fontFamily: fonts.displayBold, fontSize: 21, lineHeight: 25, textTransform: 'uppercase' },
});
