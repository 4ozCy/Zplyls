import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Animated from 'react-native-reanimated';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Artwork, Button, Chip, glass, Icon, Message, PressableScale, SearchField, SkeletonRows, Stat, text } from '../components/ui.tsx';
import { BeamBorder, flyIn, LogoMark, SplitText } from '../components/vfx.tsx';
import { request, setState, useSession } from '../session.ts';
import { describeError } from '../spotify/http.ts';
import { getEditablePlaylists, getMe, type PlaylistMeta } from '../spotify/playlists.ts';
import { enterUp } from '../motion.ts';
import { colors, radius, space, type } from '../theme.ts';

export default function Home() {
  const me = useSession((s) => s.me);
  const [playlists, setPlaylists] = useState<PlaylistMeta[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [query, setQuery] = useState('');

  const load = useCallback(async () => {
    try {
      const user = await getMe(request);
      setState({ me: user });
      setPlaylists(await getEditablePlaylists(request, user));
      setError(null);
    } catch (e) {
      setError(describeError(e));
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- fetch on mount; state is only set after an await
    load();
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    await load();
    setRefreshing(false);
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return (playlists ?? []).filter((p) => !q || p.name.toLowerCase().includes(q));
  }, [playlists, query]);

  return (
    <View style={{ flex: 1 }}>
      <Stack.Screen
        options={{
          title: '',
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12} onPress={() => router.push('/settings')} style={s.gear}>
              <Icon name="settings" size={20} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={visible}
        keyExtractor={(p) => p.id}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.textDim} colors={[colors.accent]} progressBackgroundColor={colors.bg} />}
        contentContainerStyle={{ paddingBottom: space.xl }}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.lg, gap: space.lg }}>
            <View style={{ gap: space.sm }}>
              <Animated.View entering={enterUp()} style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <LogoMark size={26} />
                <Text style={[type.status, { color: colors.text, letterSpacing: 3 }]}>ZPLYLS</Text>
              </Animated.View>
              <SplitText text="Your playlists" style={[type.display, { fontSize: 38, lineHeight: 44 }]} />
              <Animated.Text entering={enterUp(420)} style={text.body}>
                Pick one to sort it, restore a saved order or clear out duplicate songs.
              </Animated.Text>
            </View>
            {playlists ? (
              <Animated.View entering={flyIn(200)}>
                <BeamBorder>
                  <View style={{ flexDirection: 'row', gap: space.lg, padding: space.lg }}>
                    <Stat value={playlists.length} label={playlists.length === 1 ? 'editable playlist' : 'editable playlists'} color={colors.accent} />
                    <Stat value={playlists.reduce((n, p) => n + p.total, 0)} label="items in them" />
                  </View>
                </BeamBorder>
              </Animated.View>
            ) : null}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
              {me ? <Chip icon="check-circle" color={colors.accent} label={`Connected · ${me.display_name ?? me.id}`} /> : null}
            </View>
            <SearchField value={query} onChangeText={setQuery} placeholder="Search playlists" />
          </View>
        }
        ListEmptyComponent={
          error ? (
            <Message icon="cloud-off" title="Couldn't load playlists" body={error} action={<Button label="Try again" kind="secondary" onPress={() => (setError(null), load())} />} />
          ) : playlists === null ? (
            <SkeletonRows />
          ) : (
            <Message
              icon={query ? 'search-off' : 'library-music'}
              title={query ? 'No matching playlists' : 'No editable playlists'}
              body={query ? undefined : 'Zplyls lists playlists you own or collaborate on. Spotify does not allow reordering anyone else’s.'}
            />
          )
        }
        renderItem={({ item, index }) => (
          <Animated.View entering={flyIn(Math.min(index, 8) * 45)}>
            <PressableScale
              scale={0.97}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${item.total} tracks`}
              onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: item.id } })}
              style={s.row}
            >
              <Artwork uri={item.image} size={56} seed={item.name} icon="queue-music" />
              <View style={{ flex: 1, marginLeft: space.md }}>
                <Text style={s.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {item.collaborative ? <Icon name="group" size={14} color={colors.textFaint} /> : null}
                  <Text style={text.small}>
                    {item.total} {item.total === 1 ? 'track' : 'tracks'}
                    {item.collaborative ? ` · with ${item.ownerName}` : ''}
                  </Text>
                </View>
              </View>
              <View style={s.chevron}>
                <Icon name="chevron-right" size={20} color={colors.accent} />
              </View>
            </PressableScale>
          </Animated.View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  row: { ...glass, flexDirection: 'row', alignItems: 'center', marginHorizontal: space.lg, marginBottom: space.sm, padding: space.sm, paddingRight: space.md, borderRadius: radius.lg, borderCurve: 'continuous', minHeight: 76 },
  name: { color: colors.text, fontSize: 16, fontWeight: '700', marginBottom: 2 },
  chevron: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(167,243,208,0.08)', borderWidth: 1, borderColor: 'rgba(167,243,208,0.2)' },
  gear: { width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(255,255,255,0.08)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.12)' },
});
