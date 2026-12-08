import { router, Stack } from 'expo-router';
import { useHeaderHeight } from 'expo-router/react-navigation';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Animated from 'react-native-reanimated';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Artwork, Button, Chip, Glow, Icon, Message, PressableScale, SearchField, SkeletonRows, Stat, text } from '../components/ui.tsx';
import { request, setState, useSession } from '../session.ts';
import { describeError } from '../spotify/http.ts';
import { getEditablePlaylists, getMe, type PlaylistMeta } from '../spotify/playlists.ts';
import { enterUp } from '../motion.ts';
import { colors, radius, space, type } from '../theme.ts';

export default function Home() {
  const headerHeight = useHeaderHeight();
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
          headerTransparent: true,
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12} onPress={() => router.push('/settings')} style={{ padding: 4 }}>
              <Icon name="settings" size={22} color={colors.textDim} />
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
          <View>
            <Glow height={360} />
            <Animated.View entering={enterUp()} style={{ paddingHorizontal: space.lg, paddingTop: headerHeight + space.sm, paddingBottom: space.lg, gap: space.lg }}>
              <View style={{ gap: space.sm }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <View style={{ width: 22, height: 22, borderRadius: 6, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center' }}>
                    <Icon name="queue-music" size={15} color={colors.accentText} />
                  </View>
                  <Text style={[type.status, { color: colors.textDim, letterSpacing: 2 }]}>ZPLYLS</Text>
                </View>
                <Text style={type.display} accessibilityRole="header">
                  Your playlists
                </Text>
                <Text style={text.body}>Pick one to sort it, restore a saved order or clear out duplicate songs.</Text>
              </View>
              {playlists ? (
                <View style={{ flexDirection: 'row', gap: space.lg, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
                  <Stat value={playlists.length} label={playlists.length === 1 ? 'editable playlist' : 'editable playlists'} />
                  <Stat value={playlists.reduce((n, p) => n + p.total, 0).toLocaleString()} label="items in them" />
                </View>
              ) : null}
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm, flexWrap: 'wrap' }}>
                {me ? <Chip icon="check-circle" color={colors.accent} label={`Connected · ${me.display_name ?? me.id}`} /> : null}
              </View>
              <SearchField value={query} onChangeText={setQuery} placeholder="Search playlists" />
            </Animated.View>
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
          <Animated.View entering={enterUp(Math.min(index, 8) * 30)}>
          <PressableScale
            scale={0.98}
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
            <Icon name="chevron-right" size={22} color={colors.textFaint} />
          </PressableScale>
          </Animated.View>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', marginHorizontal: space.sm, paddingHorizontal: space.sm, paddingVertical: space.sm, borderRadius: radius.md, borderCurve: 'continuous', minHeight: 72 },
  name: { color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 2 },
});
