import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { SectionList, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Message, Segmented, TrackRow, text } from '../../../components/ui.tsx';
import { planMoves } from '../../../core/plan.ts';
import { groupByArtist, priorityGroupOf, restoreOrder, sortByAlbum, sortByArtistPriority } from '../../../core/sort.ts';
import type { Entry } from '../../../core/types.ts';
import { setState, useSession, type Plan } from '../../../session.ts';
import { grantedScopes } from '../../../spotify/auth.ts';
import { colors, space } from '../../../theme.ts';

function targetFor(plan: Plan, entries: Entry[]): { target: Entry[] } | { error: string } {
  switch (plan.mode) {
    case 'artist':
      return { target: sortByArtistPriority(entries, plan.priorities.map((p) => p.key)) };
    case 'album':
      return { target: sortByAlbum(entries) };
    case 'groupArtist':
      return { target: groupByArtist(entries) };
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

  if (!plan || !playlist || playlist.id !== id || !result) return <Message title="Nothing to preview" body="Go back and choose a sort." />;
  if ('error' in result) return <Message title="This order can't be restored" body={result.error} action={<Button label="Back" kind="secondary" onPress={() => router.back()} />} />;

  const { target } = result;
  const moves = planMoves(entries, target);
  const movedCount = target.filter((e, i) => e.pos !== i).length;
  const keys = plan.priorities.map((p) => p.key);
  const matching = plan.mode === 'artist' ? entries.filter((e) => priorityGroupOf(e, keys) < keys.length).length : null;
  const unusual = entries.filter((e) => e.kind !== 'track').length;

  const canEdit = playlist.ownerId === me?.id || playlist.collaborative;
  const hasScopes = scopes ? ['playlist-modify-public', 'playlist-modify-private'].every((s) => scopes.includes(s)) : false;
  const blocked = !canEdit
    ? 'You don’t own this playlist and it isn’t collaborative, so Spotify won’t let Zplyls reorder it.'
    : scopes && !hasScopes
      ? 'Your Spotify authorization doesn’t include playlist editing. Disconnect in Settings and connect again to grant it.'
      : null;

  const sections =
    view === 'before'
      ? [{ title: 'Original order', data: entries }]
      : plan.mode === 'artist'
        ? [...plan.priorities.map((p) => p.name), 'Everything else']
            .map((title, g) => ({ title, data: target.filter((e) => priorityGroupOf(e, keys) === g) }))
            .filter((sec) => sec.data.length)
        : [{ title: plan.label, data: target }];
  const indexOf = new Map((view === 'before' ? entries : target).map((e, i) => [e.pos, i]));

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
            <Text style={text.h2}>{plan.label}</Text>
            <Card style={{ flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md }}>
              {matching !== null && <Stat label="Matching tracks" value={matching} />}
              <Stat label="Tracks changing position" value={movedCount} />
              <Stat label="Reorder requests" value={moves.length} />
              <Stat label="Total items" value={entries.length} />
            </Card>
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
          return <TrackRow entry={item} index={i} highlight={view === 'after' && item.pos !== i} />;
        }}
      />
      <View style={[s.footer, { paddingBottom: space.lg + insets.bottom }]}>
        {!moves.length ? <Text style={[text.small, { textAlign: 'center' }]}>Already in this order. Nothing to change.</Text> : null}
        <Button
          label="Apply changes"
          disabled={!moves.length || !!blocked || scopes === null}
          onPress={() => {
            setState({ target });
            router.replace({ pathname: '/playlist/[id]/apply', params: { id } });
          }}
        />
        <Button label="Cancel" kind="secondary" onPress={() => router.back()} />
      </View>
    </View>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ width: '50%' }}>
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={text.small}>{label}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  header: { backgroundColor: colors.bg, paddingHorizontal: space.lg, paddingVertical: space.sm },
  warn: { color: colors.warn, fontSize: 14, lineHeight: 20 },
  footer: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    padding: space.lg,
    gap: space.sm,
    backgroundColor: 'rgba(10,10,11,0.94)',
    borderTopColor: colors.border,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
