import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Message, SearchField, text } from '../../../components/ui.tsx';
import { artistsIn } from '../../../core/sort.ts';
import { CSS_EASE_OUT, enterFade, exitFade, reflow } from '../../../motion.ts';
import { setState, useSession } from '../../../session.ts';
import { colors, radius, space } from '../../../theme.ts';

type Artist = { key: string; name: string; count: number };

export default function ArtistSelection() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entries = useSession((s) => (s.playlist?.id === id ? s.entries : null));
  const all = useMemo(() => artistsIn(entries ?? []), [entries]);
  const [selected, setSelected] = useState<Artist[]>([]);
  const [query, setQuery] = useState('');
  const insets = useSafeAreaInsets();

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? all.filter((a) => a.name.toLowerCase().includes(q)) : all;
  }, [all, query]);

  if (!entries) return <Message title="Playlist not loaded" body="Go back and open the playlist again." />;

  const toggle = (a: Artist) => {
    Haptics.selectionAsync();
    setSelected((cur) => (cur.some((x) => x.key === a.key) ? cur.filter((x) => x.key !== a.key) : [...cur, a]));
  };
  const move = (i: number, d: -1 | 1) => {
    Haptics.selectionAsync();
    setSelected((cur) => {
      const next = cur.slice();
      [next[i], next[i + d]] = [next[i + d], next[i]];
      return next;
    });
  };

  const preview = () => {
    setState({
      plan: { mode: 'artist', priorities: selected.map(({ key, name }) => ({ key, name })), label: `${selected.map((a) => a.name).join(', ')} first` },
    });
    router.push({ pathname: '/playlist/[id]/preview', params: { id } });
  };

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={visible}
        keyExtractor={(a) => a.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingBottom: 120 }}
        ListHeaderComponent={
          <View style={{ padding: space.lg, gap: space.md }}>
            {selected.length ? (
              <Card style={{ padding: space.sm }}>
                <Text style={[text.label, { margin: space.sm }]}>Priority order</Text>
                {selected.map((a, i) => (
                  <Animated.View key={a.key} entering={enterFade} exiting={exitFade} layout={reflow} style={s.prioRow}>
                    <Text style={s.prioNum}>{i + 1}</Text>
                    <Text style={s.prioName} numberOfLines={1}>
                      {a.name}
                    </Text>
                    <IconButton label="▲" a11y={`Move ${a.name} up`} disabled={i === 0} onPress={() => move(i, -1)} />
                    <IconButton label="▼" a11y={`Move ${a.name} down`} disabled={i === selected.length - 1} onPress={() => move(i, 1)} />
                    <IconButton label="✕" a11y={`Remove ${a.name}`} onPress={() => toggle(a)} />
                  </Animated.View>
                ))}
                <Animated.View layout={reflow} style={s.prioRow}>
                  <Text style={s.prioNum}>{selected.length + 1}</Text>
                  <Text style={[s.prioName, { color: colors.textFaint }]}>Everything else, original order</Text>
                </Animated.View>
              </Card>
            ) : (
              <Text style={text.body}>Tap artists to move their tracks to the top. Add several to set a priority order.</Text>
            )}
            <SearchField value={query} onChangeText={setQuery} placeholder="Search artists in this playlist" />
          </View>
        }
        ListEmptyComponent={<Message title={query ? 'No matching artists' : 'No artist information in this playlist'} />}
        renderItem={({ item }) => {
          const rank = selected.findIndex((x) => x.key === item.key);
          return (
            <Pressable
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rank >= 0 }}
              accessibilityLabel={`${item.name}, ${item.count} tracks${rank >= 0 ? `, priority ${rank + 1}` : ''}`}
              onPress={() => toggle(item)}
              style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.surface }]}
            >
              {/* Fill fades in 160ms: a small state change touched often, so short and no scale. */}
              <Animated.View
                style={[
                  s.check,
                  { transitionProperty: ['backgroundColor', 'borderColor'], transitionDuration: '160ms', transitionTimingFunction: CSS_EASE_OUT },
                  rank >= 0 && s.checkOn,
                ]}
              >
                {rank >= 0 ? <Text style={s.checkText}>{rank + 1}</Text> : null}
              </Animated.View>
              <Text style={s.name} numberOfLines={1}>
                {item.name}
              </Text>
              <Text style={text.small}>{item.count}</Text>
            </Pressable>
          );
        }}
      />
      <View style={[s.footer, { paddingBottom: space.lg + insets.bottom }]}>
        <Button label={selected.length ? `Preview (${selected.length} selected)` : 'Select an artist'} onPress={preview} disabled={!selected.length} />
      </View>
    </View>
  );
}

function IconButton({ label, a11y, onPress, disabled }: { label: string; a11y: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress} hitSlop={4} style={[s.icon, disabled && { opacity: 0.25 }]}>
      <Text style={{ color: colors.text, fontSize: 14 }}>{label}</Text>
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space.lg, gap: space.md },
  name: { flex: 1, color: colors.text, fontSize: 16 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.textFaint, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent },
  checkText: { color: colors.accentText, fontWeight: '700', fontSize: 13 },
  prioRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: space.sm },
  prioNum: { width: 24, color: colors.textFaint, fontVariant: ['tabular-nums'] },
  prioName: { flex: 1, color: colors.text, fontSize: 15 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, padding: space.lg, backgroundColor: 'rgba(10,10,11,0.94)', borderTopColor: colors.border, borderTopWidth: StyleSheet.hairlineWidth },
});
