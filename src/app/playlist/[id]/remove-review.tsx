import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmSheet } from '../../../components/confirm-sheet.tsx';
import { Button, Icon, Message, ProgressBar, Stat, StatusPanel, TRACK_ROW_HEIGHT, TrackRow, text, footer } from '../../../components/ui.tsx';
import { insertsFor, runInserts, type Insert } from '../../../core/dedupe.ts';
import { planArtistRemoval, runRemoval, undoRemoval } from '../../../core/remove.ts';
import type { Entry } from '../../../core/types.ts';
import { Stage } from '../../../components/vfx.tsx';
import { enterFade, enterUp } from '../../../motion.ts';
import { editBlockReason, getState, request, setState, useSession } from '../../../session.ts';
import { grantedScopes } from '../../../spotify/auth.ts';
import { describeError } from '../../../spotify/http.ts';
import { getEntries, getSnapshotId, insertItems, removeItems } from '../../../spotify/playlists.ts';
import { saveSnapshot } from '../../../storage.ts';
import { colors, radius, space, type } from '../../../theme.ts';

type Phase =
  | { kind: 'review' }
  | { kind: 'working'; done: number; total: number; undo: boolean }
  | { kind: 'done'; removed: string[]; count: number; verified: boolean }
  | { kind: 'partial'; removed: string[]; count: number; error: string }
  | { kind: 'failed'; error: string }
  | { kind: 'undone'; verified: boolean }
  | { kind: 'undoOwed'; pending: Insert[]; error: string };

const parseKeys = (raw: string | undefined): string[] => {
  try {
    const v: unknown = JSON.parse(raw ?? '[]');
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
};

export default function RemoveReview() {
  const params = useLocalSearchParams<{ id: string; keys?: string }>();
  const id = params.id;
  const { playlist, entries, me } = useSession((s) => s);
  const [scopes, setScopes] = useState<string[] | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'review' });
  const [asking, setAsking] = useState(false);
  const insets = useSafeAreaInsets();
  // The playlist as it was right before removing: what Undo restores.
  const original = useRef<Entry[]>([]);

  useEffect(() => {
    grantedScopes().then(setScopes);
  }, []);

  // One haptic per outcome, alongside the panel that says it in words.
  useEffect(() => {
    if (phase.kind === 'done' || phase.kind === 'undone') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (phase.kind === 'partial' || phase.kind === 'undoOwed') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    if (phase.kind === 'failed') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }, [phase.kind]);

  const keys = useMemo(() => parseKeys(params.keys), [params.keys]);
  const loaded = playlist?.id === id;
  const plan = useMemo(() => planArtistRemoval(loaded ? entries : [], keys), [loaded, entries, keys]);
  const names = useMemo(() => {
    const byKey = new Map(entries.flatMap((e) => e.artists).map((a) => [a.key, a.name]));
    return keys.map((k) => byKey.get(k)).filter((x): x is string => !!x);
  }, [entries, keys]);

  if (!playlist || !loaded) return <Message icon="queue-music" title="Playlist not loaded" body="Go back and open the playlist again." />;

  const blocked = editBlockReason(playlist, me, scopes);
  const n = plan.remove.length;

  /** Re-reads the playlist from Spotify and checks it equals `expected`. */
  async function verify(expected: (string | null)[]): Promise<boolean> {
    try {
      const [fresh, snapshotId] = await Promise.all([getEntries(request, id), getSnapshotId(request, id)]);
      const current = getState().playlist;
      if (current) setState({ playlist: { ...current, snapshotId, total: fresh.length }, entries: fresh });
      return fresh.length === expected.length && fresh.every((e, i) => e.uri === expected[i]);
    } catch {
      setState({ playlist: null, entries: [] }); // forces a reload when going back
      return false;
    }
  }

  async function run() {
    setPhase({ kind: 'working', done: 0, total: 1, undo: false });
    try {
      if ((await getSnapshotId(request, id)) !== playlist!.snapshotId) {
        setPhase({ kind: 'failed', error: 'The playlist changed on Spotify since it was loaded. Nothing was removed. Go back and reload it.' });
        return;
      }
      await saveSnapshot({ playlistId: id, playlistName: playlist!.name, savedAt: Date.now(), label: 'Before removing by artist', uris: entries.map((e) => e.uri) });
    } catch (e) {
      setPhase({ kind: 'failed', error: `Nothing was removed. ${describeError(e)}` });
      return;
    }
    original.current = entries;
    const res = await runRemoval(plan.uris, playlist!.snapshotId, (uris, snap) => removeItems(request, id, uris, snap), (done, total) =>
      setPhase({ kind: 'working', done, total, undo: false }),
    );
    const gone = new Set(res.removed);
    const count = entries.filter((e) => e.uri && gone.has(e.uri)).length;
    if (res.error && !res.removed.length) {
      setPhase({ kind: 'failed', error: `Nothing was removed. ${describeError(res.error)}` });
      return;
    }
    const verified = await verify(entries.filter((e) => !e.uri || !gone.has(e.uri)).map((e) => e.uri));
    setPhase(res.error ? { kind: 'partial', removed: res.removed, count, error: describeError(res.error) } : { kind: 'done', removed: res.removed, count, verified });
  }

  async function finishUndo(pending: Insert[], error: unknown) {
    if (pending.length) return setPhase({ kind: 'undoOwed', pending, error: describeError(error) });
    setPhase({ kind: 'undone', verified: await verify(original.current.map((e) => e.uri)) });
  }

  async function undo(removed: string[]) {
    let done = 0;
    const total = insertsFor(original.current, new Set(removed)).length;
    setPhase({ kind: 'working', done: 0, total, undo: true });
    const res = await undoRemoval(original.current, removed, (pos, uris) => insertItems(request, id, pos, uris), () =>
      setPhase({ kind: 'working', done: ++done, total, undo: true }),
    );
    await finishUndo(res.pending, res.error);
  }

  async function retryUndo(pending: Insert[]) {
    let done = 0;
    setPhase({ kind: 'working', done: 0, total: pending.length, undo: true });
    const res = await runInserts(pending, { insert: (pos, uris) => insertItems(request, id, pos, uris) }, () =>
      setPhase({ kind: 'working', done: ++done, total: pending.length, undo: true }),
    );
    await finishUndo(res.pending, res.error);
  }

  const back = () => router.dismissTo({ pathname: '/playlist/[id]', params: { id } });
  const label = `${n} ${n === 1 ? 'track' : 'tracks'}`;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={phase.kind === 'review' ? plan.remove : []}
        keyExtractor={(e) => String(e.pos)}
        getItemLayout={(_, i) => ({ length: TRACK_ROW_HEIGHT, offset: TRACK_ROW_HEIGHT * i, index: i })}
        initialNumToRender={12}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}
        ListHeaderComponent={
          <View style={{ padding: space.lg, gap: space.lg }}>
            {phase.kind === 'review' ? (
              <View style={{ gap: space.md }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                  <Icon name="fact-check" size={16} color={colors.danger} />
                  <Text style={[type.status, { color: colors.danger }]}>REVIEW · NOTHING REMOVED YET</Text>
                </View>
                <Text style={type.display} numberOfLines={2}>
                  {label}
                </Text>
                <Text style={text.body} numberOfLines={3}>
                  by {names.join(', ') || 'the selected artists'}
                </Text>
                <View style={s.stats}>
                  <Stat value={plan.final.length} label="items stay" />
                  <Stat value={entries.length} label="items now" />
                </View>
                {plan.skippedLocal.length ? (
                  <Text style={text.small}>
                    {plan.skippedLocal.length} matching local file{plan.skippedLocal.length === 1 ? '' : 's'} will stay: the API can’t remove local files.
                  </Text>
                ) : null}
              </View>
            ) : null}
            {blocked && phase.kind === 'review' ? (
              <View style={s.notice}>
                <Icon name="lock-outline" size={18} color={colors.warn} />
                <Text style={{ color: colors.warn, fontSize: 14, lineHeight: 20, flex: 1 }}>{blocked}</Text>
              </View>
            ) : null}
            <Outcome phase={phase} onUndo={undo} onRetryUndo={retryUndo} onDone={back} cover={playlist} />
            {phase.kind === 'review' && n ? <Text style={text.label}>Tracks to remove</Text> : null}
          </View>
        }
        ListEmptyComponent={phase.kind === 'review' ? <Message icon="person-off" title="No tracks match" body="Go back and pick at least one artist." /> : undefined}
        renderItem={({ item, index }) => (
          <Animated.View entering={index < 10 ? enterUp(index * 30) : undefined}>
            <TrackRow entry={item} index={item.pos} />
          </Animated.View>
        )}
      />
      {phase.kind === 'review' && n ? (
        <View style={[footer, { paddingBottom: space.lg + insets.bottom }]}>
          <Button icon="delete-outline" kind="danger" label={`Remove ${label}`} onPress={() => setAsking(true)} disabled={!!blocked || scopes === null} />
        </View>
      ) : null}
      <ConfirmSheet
        visible={asking}
        icon="delete-outline"
        title={`Remove ${label}?`}
        points={[
          { icon: 'person-remove', text: `Every copy of each track by ${names.join(', ') || 'these artists'} is removed from “${playlist.name}”. Your Spotify library isn’t touched.` },
          { icon: 'save', text: 'The current order is saved on this phone first. If saving fails, nothing is changed.' },
          { icon: 'undo', text: 'Afterwards, Undo puts them back in the same spots (with a new “date added”).' },
        ]}
        confirmLabel="Remove"
        onCancel={() => setAsking(false)}
        onConfirm={() => {
          setAsking(false);
          run();
        }}
      />
    </View>
  );
}

function Outcome({
  phase,
  onUndo,
  onRetryUndo,
  onDone,
  cover,
}: {
  phase: Phase;
  onUndo: (removed: string[]) => void;
  onRetryUndo: (p: Insert[]) => void;
  onDone: () => void;
  cover: { image: string | null; name: string };
}) {
  if (phase.kind === 'review') return null;
  const tracks = (c: number) => `${c} ${c === 1 ? 'track' : 'tracks'}`;
  const orb =
    phase.kind === 'done' || phase.kind === 'undone' ? (phase.verified ? 'success' : 'warning') : phase.kind === 'partial' || phase.kind === 'undoOwed' ? 'warning' : phase.kind === 'failed' ? 'error' : 'busy';
  return (
    <View style={{ gap: space.xl }}>
      <Stage tone={orb} progress={phase.kind === 'working' && phase.total ? phase.done / phase.total : 0} uri={cover.image} seed={cover.name} word={phase.kind === 'undone' ? 'Restored' : 'Removed'} />
      <Animated.View entering={enterFade} key={phase.kind} style={{ gap: space.sm }}>
      {phase.kind === 'working' && (
        <StatusPanel tone="busy" title={phase.undo ? 'Putting tracks back…' : 'Removing tracks…'}>
          <ProgressBar value={phase.total ? phase.done / phase.total : 0} />
          <Text style={text.body}>
            {phase.done} of {phase.total} requests confirmed by Spotify. Keep the app open.
          </Text>
        </StatusPanel>
      )}
      {phase.kind === 'done' && (
        <StatusPanel tone={phase.verified ? 'success' : 'warning'} title={`Removed ${tracks(phase.count)}`}>
          <Text style={text.body}>
            {phase.verified ? 'Re-reading the playlist shows exactly the expected tracks, in order.' : 'Spotify confirmed every request, but re-reading the playlist didn’t match. Check it in Spotify.'}
          </Text>
        </StatusPanel>
      )}
      {phase.kind === 'partial' && (
        <StatusPanel tone="warning" title={`Only ${tracks(phase.count)} removed`}>
          <Text style={text.body} selectable>
            Spotify stopped part-way: {phase.error} The rest are still in the playlist.
          </Text>
        </StatusPanel>
      )}
      {phase.kind === 'failed' && (
        <StatusPanel tone="error" title="Not removed">
          <Text style={text.body} selectable>
            {phase.error}
          </Text>
        </StatusPanel>
      )}
      {phase.kind === 'undone' && (
        <StatusPanel tone={phase.verified ? 'success' : 'warning'} title="Tracks are back">
          <Text style={text.body}>
            {phase.verified ? 'Re-reading the playlist shows the original order again.' : 'Spotify confirmed every request, but re-reading the playlist didn’t match the original. Check it in Spotify.'}
          </Text>
        </StatusPanel>
      )}
      {phase.kind === 'undoOwed' && (
        <StatusPanel tone="warning" title="Some tracks aren’t back yet">
          <Text style={text.body} selectable>
            {phase.pending.flatMap((p) => p.uris).length} track(s) still missing: {phase.error}
          </Text>
          <Button icon="playlist-add" label="Try again" onPress={() => onRetryUndo(phase.pending)} />
        </StatusPanel>
      )}
      {phase.kind === 'done' || phase.kind === 'partial' ? <Button icon="undo" label="Undo" kind="secondary" onPress={() => onUndo(phase.removed)} /> : null}
      {phase.kind !== 'working' ? <Button label="Done" onPress={onDone} /> : null}
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  stats: { flexDirection: 'row', gap: space.lg, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.borderStrong },
  notice: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.sm, backgroundColor: colors.warnSoft },
});
