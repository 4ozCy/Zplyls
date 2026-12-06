import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Animated from 'react-native-reanimated';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Artwork, Button, Message, SearchField, text } from '../components/ui.tsx';
import { request, setState, useSession } from '../session.ts';
import { describeError } from '../spotify/http.ts';
import { getEditablePlaylists, getMe, type PlaylistMeta } from '../spotify/playlists.ts';
import { enterUp } from '../motion.ts';
import { colors, radius, space } from '../theme.ts';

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
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12} onPress={() => router.push('/settings')}>
              <Text style={{ color: colors.textDim, fontSize: 15, fontWeight: '600' }}>Settings</Text>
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
          <Animated.View entering={enterUp()} style={{ padding: space.lg, gap: space.md }}>
            {me ? <Text style={text.small}>Connected as {me.display_name ?? me.id}</Text> : null}
            <SearchField value={query} onChangeText={setQuery} placeholder="Search playlists" />
          </Animated.View>
        }
        ListEmptyComponent={
          error ? (
            <Message title="Couldn't load playlists" body={error} action={<Button label="Try again" kind="secondary" onPress={() => (setError(null), load())} />} />
          ) : playlists === null ? (
            <Message title="Loading playlists…" loading />
          ) : (
            <Message
              title={query ? 'No matching playlists' : 'No editable playlists'}
              body={query ? undefined : 'Zplyls lists playlists you own or collaborate on. Spotify does not allow reordering anyone else’s.'}
            />
          )
        }
        renderItem={({ item }) => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`${item.name}, ${item.total} tracks`}
            onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: item.id } })}
            style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.surface }]}
          >
            <Artwork uri={item.image} size={56} />
            <View style={{ flex: 1, marginLeft: space.md }}>
              <Text style={s.name} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={text.small}>
                {item.total} {item.total === 1 ? 'track' : 'tracks'}
                {item.collaborative ? ' · Collaborative' : ''}
              </Text>
            </View>
          </Pressable>
        )}
      />
    </View>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.lg, paddingVertical: space.sm, borderRadius: radius.md, minHeight: 72 },
  name: { color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 2 },
});
