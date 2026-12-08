import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { Extrapolation, interpolate, useAnimatedReaction, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Icon, Message, PressableScale, SearchField, text, type IconName, footer } from '../../../components/ui.tsx';
import { artistsIn } from '../../../core/sort.ts';
import { CSS_EASE_OUT, EASE_OUT, enterFade, exitFade, reflow } from '../../../motion.ts';
import { flyIn, gradient, Halo } from '../../../components/vfx.tsx';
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

  if (!entries) return <Message icon="queue-music" title="Playlist not loaded" body="Go back and open the playlist again." />;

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
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', margin: space.sm }}>
                  <Text style={text.label}>Priority order</Text>
                  <Text style={[text.small, { fontSize: 12 }]}>Swipe left to remove</Text>
                </View>
                {selected.map((a, i) => (
                  <Animated.View key={a.key} entering={enterFade} exiting={exitFade} layout={reflow}>
                  <SwipeToRemove onRemove={() => toggle(a)}>
                    <View style={s.prioBadge}>
                      <Text style={s.prioBadgeText}>{i + 1}</Text>
                    </View>
                    <Text style={s.prioName} numberOfLines={1}>
                      {a.name}
                    </Text>
                    <IconButton icon="keyboard-arrow-up" a11y={`Move ${a.name} up`} disabled={i === 0} onPress={() => move(i, -1)} />
                    <IconButton icon="keyboard-arrow-down" a11y={`Move ${a.name} down`} disabled={i === selected.length - 1} onPress={() => move(i, 1)} />
                    <IconButton icon="close" a11y={`Remove ${a.name}`} onPress={() => toggle(a)} />
                  </SwipeToRemove>
                  </Animated.View>
                ))}
                <Animated.View layout={reflow} style={s.prioRow}>
                  <View style={[s.prioBadge, { backgroundColor: colors.surfaceStrong }]}>
                    <Icon name="more-horiz" size={16} color={colors.textDim} />
                  </View>
                  <Text style={[s.prioName, { color: colors.textFaint }]}>Everything else, original order</Text>
                </Animated.View>
              </Card>
            ) : (
              <Animated.View entering={flyIn()} style={s.hint}>
                <View style={s.hintIcon}>
                  <Halo radius={20} />
                  <Icon name="touch-app" size={22} color={colors.accent} />
                </View>
                <Text style={[text.body, { flex: 1 }]}>Tap artists to move their tracks to the top. Add several to set a priority order.</Text>
              </Animated.View>
            )}
            <SearchField value={query} onChangeText={setQuery} placeholder="Search artists in this playlist" />
          </View>
        }
        ListEmptyComponent={<Message icon={query ? "search-off" : "person-off"} title={query ? "No matching artists" : "No artist information in this playlist"} />}
        renderItem={({ item, index }) => {
          const rank = selected.findIndex((x) => x.key === item.key);
          return (
            <Animated.View entering={index < 10 ? flyIn(index * 35) : undefined}>
            <PressableScale
              scale={0.98}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: rank >= 0 }}
              accessibilityLabel={`${item.name}, ${item.count} tracks${rank >= 0 ? `, priority ${rank + 1}` : ''}`}
              onPress={() => toggle(item)}
              style={[s.row, rank >= 0 && s.rowOn]}
            >
              {/* Fill fades in 160ms: a small state change touched often, so short and no scale. */}
              <Animated.View
                style={[
                  s.check,
                  { transitionProperty: ['backgroundColor', 'borderColor', 'transform'], transitionDuration: '160ms', transitionTimingFunction: CSS_EASE_OUT },
                  rank >= 0 && s.checkOn,
                ]}
              >
                {rank >= 0 ? <Text style={s.checkText}>{rank + 1}</Text> : <Icon name="add" size={16} color={colors.textFaint} />}
              </Animated.View>
              <Text style={s.name} numberOfLines={1}>
                {item.name}
              </Text>
              <View style={s.count}>
                <Text style={s.countText}>{item.count}</Text>
              </View>
            </PressableScale>
            </Animated.View>
          );
        }}
      />
      <View style={[footer, { paddingBottom: space.lg + insets.bottom }]}>
        <Button icon={selected.length ? 'visibility' : undefined} label={selected.length ? `Preview (${selected.length} selected)` : 'Select an artist'} onPress={preview} disabled={!selected.length} />
      </View>
    </View>
  );
}

const SWIPE_COMMIT = 96;

// Where a flick would come to rest if it kept decelerating (decides commit by intent, not distance).
function project(velocity: number) {
  'worklet';
  return ((velocity / 1000) * 0.998) / (1 - 0.998);
}

/** Swipe left to remove. The ✕ button stays as the accessible / discoverable path. */
function SwipeToRemove({ onRemove, children }: { onRemove: () => void; children: ReactNode }) {
  const { width } = useWindowDimensions();
  const x = useSharedValue(0);
  const start = useSharedValue(0);

  const pan = usePanGesture({
    activeOffsetX: [-12, 12], // declare the axis so vertical scrolling still wins
    failOffsetY: [-10, 10],
    onActivate: () => {
      start.set(x.get()); // grabbing mid-spring continues from where the row is
    },
    onUpdate: (e) => {
      const next = start.get() + e.translationX;
      x.set(next > 0 ? next * 0.15 : next); // rightward resists: nothing there
    },
    onDeactivate: (e) => {
      if (x.get() + project(e.velocityX) < -SWIPE_COMMIT) {
        x.set(withTiming(-width, { duration: 200, easing: EASE_OUT }, (done) => done && scheduleOnRN(onRemove)));
      } else {
        x.set(withSpring(0, { duration: 300, dampingRatio: 1, velocity: e.velocityX }));
      }
    },
  });

  // One tick when the swipe crosses the commit line, either way.
  useAnimatedReaction(
    () => x.get() < -SWIPE_COMMIT,
    (armed, prev) => {
      if (prev !== null && armed !== prev) scheduleOnRN(Haptics.selectionAsync);
    },
  );

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.get() }] }));
  const behindStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.get(), [-SWIPE_COMMIT, -16], [1, 0], Extrapolation.CLAMP),
    transform: [{ scale: interpolate(x.get(), [-SWIPE_COMMIT, -24], [1, 0.6], Extrapolation.CLAMP) }],
  }));

  return (
    <View style={{ borderRadius: radius.sm, overflow: 'hidden' }}>
      <View style={s.behind}>
        <Animated.View style={behindStyle}>
          <Icon name="delete-outline" size={22} color={colors.danger} />
        </Animated.View>
      </View>
      <GestureDetector gesture={pan}>
        <Animated.View style={[s.prioRow, { backgroundColor: colors.bgRaised }, rowStyle]}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

function IconButton({ icon, a11y, onPress, disabled }: { icon: IconName; a11y: string; onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress} hitSlop={4} style={[s.icon, disabled && { opacity: 0.25 }]}>
      <Icon name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

const s = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 56, paddingHorizontal: space.lg, gap: space.md },
  rowOn: { ...gradient('linear-gradient(90deg, rgba(167,243,208,0.14) 0%, rgba(167,243,208,0) 85%)') },
  name: { flex: 1, color: colors.text, fontSize: 16 },
  check: { width: 28, height: 28, borderRadius: 14, borderWidth: 1.5, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' },
  checkOn: { backgroundColor: colors.accent, borderColor: colors.accent, boxShadow: '0 0 14px 2px rgba(167,243,208,0.55)', transform: [{ scale: 1.1 }] },
  checkText: { color: colors.accentText, fontWeight: '700', fontSize: 13 },
  prioRow: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: space.sm },
  prioBadge: { width: 26, height: 26, borderRadius: 13, marginRight: space.md, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', boxShadow: '0 0 12px rgba(167,243,208,0.5)' },
  prioBadgeText: { color: colors.accentText, fontWeight: '700', fontSize: 13, fontVariant: ['tabular-nums'] },
  hint: { flexDirection: 'row', gap: space.md, alignItems: 'center', padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous', backgroundColor: 'rgba(22,22,26,0.6)', borderWidth: 1, borderColor: 'rgba(167,243,208,0.22)', ...gradient('radial-gradient(circle at 0% 50%, rgba(167,243,208,0.18) 0%, rgba(167,243,208,0) 60%)') },
  hintIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(167,243,208,0.08)' },
  count: { minWidth: 28, paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' },
  countText: { color: colors.textDim, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  prioName: { flex: 1, color: colors.text, fontSize: 15 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: radius.sm },
  behind: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(252,165,165,0.12)', alignItems: 'flex-end', justifyContent: 'center', paddingRight: space.lg },
});
