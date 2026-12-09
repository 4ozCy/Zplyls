import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Message, Segmented, Stat, TrackRow, text, footer } from '../../../components/ui.tsx';
import { planMoves } from '../../../core/plan.ts';
import { groupByArtist, priorityGroupOf, restoreOrder, shuffle, sortByAlbum, sortByArtistPriority } from '../../../core/sort.ts';
import type { Entry } from '../../../core/types.ts';
import { SortStrip } from '../../../components/vfx.tsx';
import { enterUp } from '../../../motion.ts';
import { editBlockReason, setState, useSession, type Plan } from '../../../session.ts';
import { grantedScopes } from '../../../spotify/auth.ts';
import { colors, space, tint, type } from '../../../theme.ts';

function targetFor(plan: Plan, entries: Entry[]): { target: Entry[] } | { error: string } {
  switch (plan.mode) {
    case 'artist':
      return { target: sortByArtistPriority(entries, plan.priorities.map((p) => p.key)) };
    case 'album':
      return { target: sortByAlbum(entries) };
    case 'groupArtist':
      return { target: groupByArtist(entries) };
    case 'shuffle':
      return { target: shuffle(entries) };
    case 'restore':
      return restoreOrder(entries, plan.savedUris ?? []);
  }
}

export default function Preview() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { playlist, entries, plan, me } = useSession((s) => s);
  const [view, setView] = useState<'after' | 'before'>('after');
  const [scopes, setScopes] = useState<string[] | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    grantedScopes().then(setScopes);
  }, []);

  const result = useMemo(() => (plan && playlist?.id === id ? targetFor(plan, entries) : null), [plan, playlist, entries, id]);

  if (!plan || !playlist || playlist.id !== id || !result) return <Message icon="visibility-off" title="Nothing to preview" body="Go back and choose a sort." />;
  if ('error' in result) return <Message icon="history" title="This order can't be restored" body={result.error} action={<Button label="Back" kind="secondary" onPress={() => router.back()} />} />;

  const { target } = result;
  const moves = planMoves(entries, target);
  const movedCount = target.filter((e, i) => e.pos !== i).length;
  const keys = plan.priorities.map((p) => p.key);
  const matching = plan.mode === 'artist' ? entries.filter((e) => priorityGroupOf(e, keys) < keys.length).length : null;
  const unusual = entries.filter((e) => e.kind !== 'track').length;

  const blocked = editBlockReason(playlist, me, scopes);

  const sections =
    view === 'before'
      ? [{ title: 'Original order', data: entries }]
      : plan.mode === 'artist'
        ? [...plan.priorities.map((p) => p.name), 'Everything else']
            .map((title, g) => ({ title, data: target.filter((e) => priorityGroupOf(e, keys) === g) }))
            .filter((sec) => sec.data.length)
        : [{ title: plan.label, data: target }];
  const indexOf = new Map((view === 'before' ? entries : target).map((e, i) => [e.pos, i]));

  // Strip: bars in loaded order, coloured by what the sort groups on; they slide to their target slots.
  const targetSlot = new Map(target.map((e, i) => [e.pos, i]));
  const stripColors = entries.map((e) => tint(plan.mode === 'album' ? (e.album?.name ?? e.name) : (e.artists[0]?.name ?? e.name)).ink);
  const stripAt = entries.map((e, i) => (view === 'after' ? (targetSlot.get(e.pos) ?? i) : i));
  const stripDim = plan.mode === 'artist' ? entries.map((e) => priorityGroupOf(e, keys) >= keys.length) : undefined;

  return (
    <View style={{ flex: 1 }}>
      <SectionList
        sections={sections}
        keyExtractor={(e) => String(e.pos)}
        initialNumToRender={15}
        windowSize={7}
        stickySectionHeadersEnabled
        contentContainerStyle={{ paddingBottom: 170 + insets.bottom }}
        ListHeaderComponent={
          <View style={{ padding: space.lg, gap: space.md }}>
            <View style={{ gap: space.md }}>
              <Text style={[type.status, { color: colors.textDim }]}>PREVIEW · NOTHING CHANGED YET</Text>
              <Text style={[type.display, { fontSize: 38, lineHeight: 40 }]} numberOfLines={3}>
                {plan.label}
              </Text>
              <SortStrip colors={stripColors} at={stripAt} dim={stripDim} height={40} intro />
              <Text style={text.small}>
                {view === 'after' ? 'Proposed order' : 'Original order'}: one bar per track{plan.mode === 'album' ? ', coloured by album' : ', coloured by artist'}
                {stripDim ? '. Bright bars are your picked artists.' : '.'}
              </Text>
              <View style={s.stats}>
                <Stat label="tracks move" value={movedCount} />
                <Stat label="reorder requests" value={moves.length} />
              </View>
              <View style={[s.stats, { borderTopWidth: 0, paddingTop: 0 }]}>
                {matching !== null ? <Stat label="matching tracks" value={matching} /> : null}
                <Stat label="total items" value={entries.length} />
              </View>
            </View>
            {unusual ? (
              <Text style={text.small}>
                {unusual} local, episode or unavailable item{unusual === 1 ? '' : 's'}. Reordering moves them in place without re-adding anything, so they stay in the playlist.
              </Text>
            ) : null}
            {blocked ? <Text style={s.warn}>{blocked}</Text> : null}
            <Segmented
              value={view}
              onChange={setView}
              options={[
                { value: 'after', label: 'Proposed' },
                { value: 'before', label: 'Original' },
              ]}
            />
          </View>
        }
        renderSectionHeader={({ section }) => (
          <View style={s.header}>
            <Text style={text.label}>
              {section.title} · {section.data.length}
            </Text>
          </View>
        )}
        renderItem={({ item }) => {
          const i = indexOf.get(item.pos) ?? 0;
          const row = <TrackRow entry={item} index={i} highlight={view === 'after' && item.pos !== i} delta={view === 'after' ? item.pos - i : undefined} />;
          return i < 12 ? <Animated.View entering={enterUp(150 + i * 30)}>{row}</Animated.View> : row;
        }}
      />
      <Animated.View entering={enterUp(80)} style={[footer, { paddingBottom: space.lg + insets.bottom }]}>
        {!moves.length ? <Text style={[text.small, { textAlign: 'center' }]}>Already in this order. Nothing to change.</Text> : null}
        <Button
          icon="check"
          label="Apply changes"
          disabled={!moves.length || !!blocked || scopes === null}
          onPress={() => {
            setState({ target });
            router.replace({ pathname: '/playlist/[id]/apply', params: { id } });
          }}
        />
        <Button label="Cancel" kind="secondary" onPress={() => router.back()} />
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space.lg, paddingTop: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong },
  header: { backgroundColor: colors.bg, paddingHorizontal: space.lg, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.borderStrong },
  warn: { color: colors.warn, fontSize: 14, lineHeight: 20 },
});
