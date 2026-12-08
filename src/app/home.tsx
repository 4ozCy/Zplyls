import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import Animated from 'react-native-reanimated';
import { FlatList, Pressable, RefreshControl, StyleSheet, Text, View } from 'react-native';
import { Artwork, Button, Chip, Icon, Message, PressableScale, SearchField, SkeletonRows, Stat, text } from '../components/ui.tsx';
import { Reveal } from '../components/vfx.tsx';
import { request, setState, useSession } from '../session.ts';
import { describeError } from '../spotify/http.ts';
import { getEditablePlaylists, getMe, type PlaylistMeta } from '../spotify/playlists.ts';
import { enterUp } from '../motion.ts';
import { colors, fonts, space, type } from '../theme.ts';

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
          headerTitle: () => <Text style={s.wordmark}>Zplyls</Text>,
          headerRight: () => (
            <Pressable accessibilityRole="button" accessibilityLabel="Settings" hitSlop={12} onPress={() => router.push('/settings')} style={s.gear}>
              <Icon name="settings" size={22} color={colors.text} />
            </Pressable>
          ),
        }}
      />
      <FlatList
        data={visible}
        keyExtractor={(p) => p.id}
        keyboardShouldPersistTaps="handled"
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={colors.textDim} colors={[colors.accentText]} progressBackgroundColor={colors.accent} />}
        contentContainerStyle={{ paddingBottom: space.xl }}
        ListHeaderComponent={
          <View style={{ paddingHorizontal: space.lg, paddingTop: space.sm, paddingBottom: space.md, gap: space.lg }}>
            <Reveal style={type.display}>Your playlists</Reveal>
            {playlists ? (
              <Animated.View entering={enterUp(150)} style={s.stats}>
                <Stat value={playlists.length} label={playlists.length === 1 ? 'editable playlist' : 'editable playlists'} />
                <View style={s.vrule} />
                <Stat value={playlists.reduce((n, p) => n + p.total, 0)} label="items in them" />
              </Animated.View>
            ) : null}
            {me ? (
              <View style={{ flexDirection: 'row' }}>
                <Chip icon="check" color={colors.success} label={`Connected · ${me.display_name ?? me.id}`} />
              </View>
            ) : null}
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
          <Animated.View entering={enterUp(Math.min(index, 8) * 45)}>
            <PressableScale
              scale={0.98}
              accessibilityRole="button"
              accessibilityLabel={`${item.name}, ${item.total} tracks`}
              onPress={() => router.push({ pathname: '/playlist/[id]', params: { id: item.id } })}
              style={s.row}
            >
              <Text style={s.num} allowFontScaling={false}>
                {String(index + 1).padStart(2, '0')}
              </Text>
              <Artwork uri={item.image} size={56} seed={item.name} />
              <View style={{ flex: 1 }}>
                <Text style={s.name} numberOfLines={1}>
                  {item.name}
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  {item.collaborative ? <Icon name="group" size={14} color={colors.textFaint} /> : null}
                  <Text style={text.small} numberOfLines={1}>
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
  wordmark: { color: colors.text, fontFamily: fonts.display, fontSize: 24, letterSpacing: 2, textTransform: 'uppercase' },
  stats: { flexDirection: 'row', gap: space.lg, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.border },
  vrule: { width: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.sm + 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
  num: { width: 28, color: colors.textFaint, fontFamily: fonts.display, fontSize: 20 },
  name: { color: colors.text, fontSize: 16, fontWeight: '600', marginBottom: 2 },
  gear: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: space.xs },
});
