import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArtistAvatar, Button, Glow, Icon, Message, PressableScale, RollingNumber, SearchField, text, footer } from '../../../components/ui.tsx';
import { planArtistRemoval } from '../../../core/remove.ts';
import { artistsIn } from '../../../core/sort.ts';
import { BeamBorder, flyIn, gradient } from '../../../components/vfx.tsx';
import { CSS_EASE_OUT, enterFade, exitFade, reflow } from '../../../motion.ts';
import { useSession } from '../../../session.ts';
import { colors, radius, space, type } from '../../../theme.ts';

export default function RemoveByArtist() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const entries = useSession((s) => (s.playlist?.id === id ? s.entries : null));
  const all = useMemo(() => artistsIn(entries ?? []), [entries]);
  const [selected, setSelected] = useState<string[]>([]);
  const [query, setQuery] = useState('');
  const insets = useSafeAreaInsets();

  const plan = useMemo(() => planArtistRemoval(entries ?? [], selected), [entries, selected]);
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return q ? all.filter((a) => a.name.toLowerCase().includes(q)) : all;
  }, [all, query]);
  const nameOf = useMemo(() => new Map(all.map((a) => [a.key, a.name])), [all]);

  if (!entries) return <Message icon="queue-music" title="Playlist not loaded" body="Go back and open the playlist again." />;

  const toggle = (key: string) => {
    Haptics.selectionAsync();
    setSelected((cur) => (cur.includes(key) ? cur.filter((k) => k !== key) : [...cur, key]));
  };
  const n = plan.remove.length;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={visible}
        keyExtractor={(a) => a.key}
        keyboardShouldPersistTaps="handled"
        initialNumToRender={14}
        contentContainerStyle={{ paddingBottom: 130 + insets.bottom }}
        ListHeaderComponent={
          <View style={{ padding: space.lg, gap: space.lg }}>
            <Animated.View entering={flyIn()}>
            <BeamBorder color={colors.danger}>
            <View style={s.hero}>
              <Glow color="rgba(252,165,165,0.18)" at="top right" height={220} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <Icon name="person-remove" size={18} color={colors.danger} />
                <Text style={[type.status, { color: colors.danger }]}>CLEAR OUT ARTISTS</Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: space.sm }}>
                <RollingNumber
                  value={n}
                  style={[type.display, { fontSize: 48, lineHeight: 54, color: n ? colors.danger : colors.text, fontVariant: ['tabular-nums'] }, n ? { textShadowColor: 'rgba(252,165,165,0.6)', textShadowRadius: 22, textShadowOffset: { width: 0, height: 0 } } : null]}
                />
                <Text style={[type.body, { paddingBottom: 8 }]}>{n === 1 ? 'track' : 'tracks'} to remove</Text>
              </View>
              {selected.length ? (
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {selected.map((k) => (
                    <Animated.View key={k} entering={enterFade} exiting={exitFade} layout={reflow}>
                      <Pressable accessibilityRole="button" accessibilityLabel={`Unselect ${nameOf.get(k)}`} onPress={() => toggle(k)} hitSlop={6} style={s.chip}>
                        <Text style={s.chipText} numberOfLines={1}>
                          {nameOf.get(k)}
                        </Text>
                        <Icon name="close" size={14} color={colors.danger} />
                      </Pressable>
                    </Animated.View>
                  ))}
                </View>
              ) : (
                <Text style={text.small}>Tap artists below. Every track that credits any of them is removed from this playlist (not from Spotify).</Text>
              )}
              {plan.skippedLocal.length ? (
                <Text style={text.small}>
                  {plan.skippedLocal.length} matching local file{plan.skippedLocal.length === 1 ? '' : 's'} will stay: the API can’t remove local files.
                </Text>
              ) : null}
            </View>
            </BeamBorder>
            </Animated.View>
            <SearchField value={query} onChangeText={setQuery} placeholder="Search artists in this playlist" />
          </View>
        }
        ListEmptyComponent={<Message icon={query ? 'search-off' : 'person-off'} title={query ? 'No matching artists' : 'No artist information in this playlist'} />}
        renderItem={({ item, index }) => {
          const on = selected.includes(item.key);
          return (
            <Animated.View entering={index < 10 ? flyIn(index * 35) : undefined}>
              <PressableScale
                scale={0.98}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${item.name}, ${item.count} ${item.count === 1 ? 'track' : 'tracks'}${on ? ', will be removed' : ''}`}
                onPress={() => toggle(item.key)}
                style={[s.row, on && s.rowOn]}
              >
                <ArtistAvatar name={item.name} />
                <View style={{ flex: 1 }}>
                  <Text style={[type.rowTitle, on && { color: colors.danger }]} numberOfLines={1}>
                    {item.name}
                  </Text>
                  <Text style={type.meta}>
                    {item.count} {item.count === 1 ? 'track' : 'tracks'}
                  </Text>
                </View>
                {/* Ring fills red and turns into a minus: selected for removal, not merely "checked". */}
                <Animated.View
                  style={[
                    s.check,
                    { transitionProperty: ['backgroundColor', 'borderColor', 'transform'], transitionDuration: '160ms', transitionTimingFunction: CSS_EASE_OUT },
                    on && s.checkOn,
                  ]}
                >
                  <Icon name={on ? 'remove' : 'add'} size={16} color={on ? colors.dangerText : colors.textFaint} />
                </Animated.View>
              </PressableScale>
            </Animated.View>
          );
        }}
      />
      <View style={[footer, { paddingBottom: space.lg + insets.bottom }]}>
        <Button
          icon="fact-check"
          kind="danger"
          label={n ? `Review ${n} ${n === 1 ? 'track' : 'tracks'}` : 'Select an artist'}
          disabled={!n}
          onPress={() => router.push({ pathname: '/playlist/[id]/remove-review', params: { id, keys: JSON.stringify(selected) } })}
        />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  hero: { gap: space.md, padding: space.lg, overflow: 'hidden' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: 220, paddingLeft: 10, paddingRight: 8, paddingVertical: 6, borderRadius: 999, backgroundColor: colors.dangerSoft, borderColor: 'rgba(252,165,165,0.4)', borderWidth: 1, boxShadow: '0 0 14px rgba(252,165,165,0.22)' },
  chipText: { color: colors.danger, fontSize: 13, fontWeight: '600', flexShrink: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 64, marginHorizontal: space.sm, paddingHorizontal: space.sm, borderRadius: radius.md, borderCurve: 'continuous' },
  rowOn: { backgroundColor: colors.dangerSoft, ...gradient('linear-gradient(90deg, rgba(252,165,165,0.2) 0%, rgba(252,165,165,0.04) 100%)'), boxShadow: 'inset 0 0 0 1px rgba(252,165,165,0.25)' },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.danger, borderColor: colors.danger, transform: [{ scale: 1.12 }], boxShadow: '0 0 14px 2px rgba(252,165,165,0.6)' },
});
