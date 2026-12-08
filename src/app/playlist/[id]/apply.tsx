import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { Button, ProgressBar, StatusPanel, text } from '../../../components/ui.tsx';
import { Stage } from '../../../components/vfx.tsx';
import { runMoves } from '../../../core/apply.ts';
import { planMoves } from '../../../core/plan.ts';
import type { Entry } from '../../../core/types.ts';
import { enterFade } from '../../../motion.ts';
import { getState, request, setState, useSession } from '../../../session.ts';
import { describeError } from '../../../spotify/http.ts';
import { getEntries, getSnapshotId, reorder } from '../../../spotify/playlists.ts';
import { saveSnapshot } from '../../../storage.ts';
import { space } from '../../../theme.ts';

type Phase =
  | { kind: 'checking' }
  | { kind: 'applying'; done: number; total: number }
  | { kind: 'verifying' }
  | { kind: 'success'; total: number; verified: boolean }
  | { kind: 'partial'; done: number; total: number; error: string }
  | { kind: 'failed'; error: string };

export default function Apply() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [phase, setPhase] = useState<Phase>(() => {
    const { playlist, target } = getState();
    return playlist?.id === id && target ? { kind: 'checking' } : { kind: 'failed', error: 'Nothing to apply. Go back and preview again.' };
  });
  const [canUndo, setCanUndo] = useState(false);
  const [undoing, setUndoing] = useState(false);
  // What Spotify has confirmed, used for undo.
  const confirmed = useRef<{ order: Entry[]; snapshotId: string } | null>(null);
  const cover = useSession((s) => s.playlist);
  const original = useRef<Entry[]>([]);
  const started = useRef(false);

  /** Moves the playlist from `from` to `to`, then re-reads it to verify. */
  async function run(from: Entry[], to: Entry[], expectedSnapshot: string) {
    setPhase({ kind: 'checking' });
    try {
      const current = await getSnapshotId(request, id);
      if (current !== expectedSnapshot) {
        setPhase({ kind: 'failed', error: 'The playlist changed on Spotify since this preview was made. Nothing was modified. Reload the playlist and preview again.' });
        return;
      }
    } catch (e) {
      setPhase({ kind: 'failed', error: `Couldn't confirm the playlist is unchanged, so nothing was modified. ${describeError(e)}` });
      return;
    }

    const moves = planMoves(from, to);
    setPhase({ kind: 'applying', done: 0, total: moves.length });
    const res = await runMoves(moves, { order: from, snapshotId: expectedSnapshot }, (m, snap) => reorder(request, id, m, snap), (done, total) =>
      setPhase({ kind: 'applying', done, total }),
    );
    confirmed.current = { order: res.order, snapshotId: res.snapshotId };
    setCanUndo(res.done > 0);

    if (res.error) {
      setPhase(
        res.done === 0
          ? { kind: 'failed', error: `Spotify rejected the first change, so the playlist is untouched. ${describeError(res.error)}` }
          : { kind: 'partial', done: res.done, total: res.total, error: describeError(res.error) },
      );
      await refreshSession();
      return;
    }

    setPhase({ kind: 'verifying' });
    const fresh = await refreshSession();
    const verified = !!fresh && fresh.length === res.order.length && fresh.every((e, i) => e.uri === res.order[i].uri);
    setPhase({ kind: 'success', total: res.total, verified });
  }

  /** Re-reads the playlist so other screens show what Spotify really has. */
  async function refreshSession(): Promise<Entry[] | null> {
    try {
      const [entries, snapshotId] = await Promise.all([getEntries(request, id), getSnapshotId(request, id)]);
      const playlist = getState().playlist;
      if (playlist) setState({ playlist: { ...playlist, snapshotId }, entries, plan: null, target: null });
      if (confirmed.current) confirmed.current.snapshotId = snapshotId;
      return entries;
    } catch {
      setState({ playlist: null, entries: [], plan: null, target: null }); // forces a reload next time
      return null;
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    const { playlist, entries, target } = getState();
    if (!playlist || playlist.id !== id || !target) return; // initial phase already says so
    original.current = entries;
    (async () => {
      try {
        await saveSnapshot({ playlistId: id, playlistName: playlist.name, savedAt: Date.now(), label: 'Before sort', uris: entries.map((e) => e.uri) });
      } catch {
        setPhase({ kind: 'failed', error: 'Couldn’t save a local backup of the current order, so nothing was modified.' });
        return;
      }
      await run(entries, target, playlist.snapshotId);
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const undo = async () => {
    if (!confirmed.current) return;
    setUndoing(true);
    await run(confirmed.current.order, original.current, confirmed.current.snapshotId);
  };

  // One haptic per outcome, as the result card appears. Never the only feedback: the card says it too.
  useEffect(() => {
    if (phase.kind === 'success') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    if (phase.kind === 'partial') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    if (phase.kind === 'failed') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
  }, [phase.kind]);

  const busy = phase.kind === 'checking' || phase.kind === 'applying' || phase.kind === 'verifying';
  const what = undoing ? 'Undo' : 'Sort';
  const orb =
    phase.kind === 'success' ? (phase.verified ? 'success' : 'warning') : phase.kind === 'partial' ? 'warning' : phase.kind === 'failed' ? 'error' : 'busy';

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, flexGrow: 1, justifyContent: 'center' }}>
      {/* The arm sits at the start while checking, tracks confirmed requests, rests at the label while verifying. */}
      <Stage
        tone={orb}
        progress={phase.kind === 'applying' ? (phase.total ? phase.done / phase.total : 0) : phase.kind === 'verifying' ? 1 : 0}
        uri={cover?.image}
        seed={cover?.name ?? ''}
        word={undoing ? 'Restored' : 'Sorted'}
      />
      <Animated.View key={phase.kind} entering={enterFade}>
        {phase.kind === 'checking' && (
          <StatusPanel tone="busy" title="Checking the playlist hasn’t changed…">
            <Text style={text.body}>Comparing with the version you previewed before writing anything.</Text>
          </StatusPanel>
        )}
        {phase.kind === 'applying' && (
          <StatusPanel tone="busy" title={undoing ? 'Restoring original order…' : 'Reordering on Spotify…'}>
            <ProgressBar value={phase.total ? phase.done / phase.total : 0} />
            <Text style={text.body}>
              {phase.done} of {phase.total} requests confirmed by Spotify. Keep the app open.
            </Text>
          </StatusPanel>
        )}
        {phase.kind === 'verifying' && (
          <StatusPanel tone="busy" title="Verifying the new order…">
            <Text style={text.body}>Re-reading the playlist from Spotify.</Text>
          </StatusPanel>
        )}
        {phase.kind === 'success' && (
          <StatusPanel tone={phase.verified ? 'success' : 'warning'} title={`${what} applied`}>
            <Text style={text.body}>
              Spotify confirmed all {phase.total} reorder requests.{' '}
              {phase.verified ? 'Re-reading the playlist shows the expected order.' : 'Re-reading the playlist did not match the expected order. It may have been edited at the same time; check it in Spotify.'}
            </Text>
          </StatusPanel>
        )}
        {phase.kind === 'partial' && (
          <StatusPanel tone="warning" title={`${what} partly applied`}>
            <Text style={text.body} selectable>
              Spotify confirmed {phase.done} of {phase.total} requests, then failed: {phase.error}
            </Text>
            <Text style={text.body}>No tracks were removed. Each request only moves tracks, so the playlist is complete but only partly sorted.</Text>
          </StatusPanel>
        )}
        {phase.kind === 'failed' && (
          <StatusPanel tone="error" title={`${what} not applied`}>
            <Text style={text.body} selectable>
              {phase.error}
            </Text>
          </StatusPanel>
        )}
      </Animated.View>

      {!busy && (
        <View style={{ gap: space.sm }}>
          {(phase.kind === 'success' || phase.kind === 'partial') && !undoing && canUndo ? (
            <Button icon="undo" label="Undo" kind="secondary" onPress={undo} />
          ) : null}
          <Button label="Done" onPress={() => router.dismissTo({ pathname: '/playlist/[id]', params: { id } })} />
          {phase.kind === 'partial' ? (
            <Text style={[text.small, s.center]}>The original order was saved on this phone. You can restore it from the playlist screen.</Text>
          ) : null}
        </View>
      )}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  center: { textAlign: 'center' },
});
