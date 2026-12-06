import * as Haptics from 'expo-haptics';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Card, Message, ProgressBar, TRACK_ROW_HEIGHT, TrackRow, text } from '../../../components/ui.tsx';
import { planDedupe, runDedupe, runInserts, type Insert } from '../../../core/dedupe.ts';
import type { Entry } from '../../../core/types.ts';
import { enterUp } from '../../../motion.ts';
import { editBlockReason, getState, request, setState, useSession } from '../../../session.ts';
import { grantedScopes } from '../../../spotify/auth.ts';
import { describeError } from '../../../spotify/http.ts';
import { getEntries, getSnapshotId, insertItems, removeItems } from '../../../spotify/playlists.ts';
import { saveSnapshot } from '../../../storage.ts';
import { colors, space } from '../../../theme.ts';

type Phase =
  | { kind: 'review' }
  | { kind: 'working'; done: number; total: number }
  | { kind: 'done'; verified: boolean; removed: number }
  | { kind: 'owed'; pending: Insert[]; error: string }
  | { kind: 'failed'; error: string };

export default function Duplicates() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { playlist, entries, me } = useSession((s) => s);
  const [scopes, setScopes] = useState<string[] | null>(null);
  const [phase, setPhase] = useState<Phase>({ kind: 'review' });
  const insets = useSafeAreaInsets();

  useEffect(() => {
    grantedScopes().then(setScopes);
  }, []);

  const plan = useMemo(() => planDedupe(playlist?.id === id ? entries : []), [playlist, entries, id]);
  const copies = useMemo(() => {
    const byUri = new Map<string, Entry[]>();
    for (const e of [...plan.kept, ...plan.extras]) byUri.set(e.uri!, [...(byUri.get(e.uri!) ?? []), e]);
    return byUri;
  }, [plan]);

  if (!playlist || playlist.id !== id) return <Message title="Playlist not loaded" body="Go back and open the playlist again." />;

  const blocked = editBlockReason(playlist, me, scopes);
  const busy = phase.kind === 'working';

  /** Reloads from Spotify and checks the playlist equals `expected`. */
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

  async function finish(pending: Insert[], error: unknown) {
    if (pending.length) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPhase({ kind: 'owed', pending, error: describeError(error) });
      return;
    }
    if (error) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setPhase({ kind: 'failed', error: `Nothing was removed. ${describeError(error)}` });
      return;
    }
    const verified = await verify(plan.final.map((e) => e.uri));
    Haptics.notificationAsync(verified ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Warning);
    setPhase({ kind: 'done', verified, removed: plan.extras.length });
  }

  async function run() {
    setPhase({ kind: 'working', done: 0, total: 1 });
    try {
      if ((await getSnapshotId(request, id)) !== playlist!.snapshotId) {
        setPhase({ kind: 'failed', error: 'The playlist changed on Spotify since it was loaded. Nothing was removed. Go back and reload it.' });
        return;
      }
      await saveSnapshot({ playlistId: id, playlistName: playlist!.name, savedAt: Date.now(), label: 'Before removing duplicates', uris: entries.map((e) => e.uri) });
    } catch (e) {
      setPhase({ kind: 'failed', error: `Nothing was removed. ${describeError(e)}` });
      return;
    }
    const api = { remove: (uris: string[], snap: string) => removeItems(request, id, uris, snap), insert: (pos: number, uris: string[]) => insertItems(request, id, pos, uris) };
    const res = await runDedupe(entries, plan, playlist!.snapshotId, api, (done, total) => setPhase({ kind: 'working', done, total }));
    await finish(res.pending, res.error);
  }

  async function retry(pending: Insert[]) {
    setPhase({ kind: 'working', done: 0, total: pending.length });
    let done = 0;
    const res = await runInserts(pending, { insert: (pos, uris) => insertItems(request, id, pos, uris) }, () =>
      setPhase({ kind: 'working', done: ++done, total: pending.length }),
    );
    await finish(res.pending, res.error);
  }

  const confirm = () =>
    Alert.alert(
      `Remove ${plan.extras.length} extra ${plan.extras.length === 1 ? 'copy' : 'copies'}?`,
      'Spotify can only remove a song by deleting every copy of it, so Zplyls deletes each duplicated song and puts one copy back where the first one was. Those songs get a new "date added". The original order is saved on this phone first.',
      [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Remove', style: 'destructive', onPress: run },
      ],
    );

  const groups = plan.kept;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={phase.kind === 'review' ? groups : []}
        keyExtractor={(e) => String(e.pos)}
        getItemLayout={(_, i) => ({ length: TRACK_ROW_HEIGHT + 20, offset: (TRACK_ROW_HEIGHT + 20) * i, index: i })}
        contentContainerStyle={{ paddingBottom: 140 + insets.bottom }}
        ListHeaderComponent={
          <Animated.View entering={enterUp()} style={{ padding: space.lg, gap: space.md }}>
            <Card style={{ flexDirection: 'row' }}>
              <Stat label="Duplicated songs" value={groups.length} />
              <Stat label="Extra copies" value={plan.extras.length} />
            </Card>
            {plan.skippedLocal ? (
              <Text style={text.small}>
                {plan.skippedLocal} duplicated local file{plan.skippedLocal === 1 ? '' : 's'} left alone: Spotify’s API can’t add local files back.
              </Text>
            ) : null}
            <Text style={text.small}>Duplicates are entries with the same Spotify track. Different versions of a song (single vs album) count as different tracks.</Text>
            {blocked ? <Text style={{ color: colors.warn, fontSize: 14, lineHeight: 20 }}>{blocked}</Text> : null}
            <Result phase={phase} onRetry={retry} />
          </Animated.View>
        }
        ListEmptyComponent={phase.kind === 'review' ? <Message title="No duplicates" body="Every track in this playlist appears once." /> : undefined}
        renderItem={({ item }) => (
          <View>
            <TrackRow entry={item} index={item.pos} />
            <Text style={[text.small, { paddingLeft: 52 + space.lg + space.md, marginTop: -6, height: 26 }]} numberOfLines={1}>
              {copies.get(item.uri!)?.length} copies · positions {copies.get(item.uri!)?.map((c) => `#${c.pos + 1}`).join(', ')}
            </Text>
          </View>
        )}
      />
      {phase.kind === 'review' && plan.extras.length ? (
        <View
          style={{
            position: 'absolute',
            left: 0,
            right: 0,
            bottom: 0,
            padding: space.lg,
            paddingBottom: space.lg + insets.bottom,
            backgroundColor: 'rgba(10,10,11,0.94)',
            borderTopColor: colors.border,
            borderTopWidth: 0.5,
          }}
        >
          <Button icon="delete-sweep" label={`Remove ${plan.extras.length} extra ${plan.extras.length === 1 ? 'copy' : 'copies'}`} kind="danger" onPress={confirm} disabled={!!blocked || scopes === null || busy} />
        </View>
      ) : null}
    </View>
  );
}

function Result({ phase, onRetry }: { phase: Phase; onRetry: (pending: Insert[]) => void }) {
  if (phase.kind === 'review') return null;
  return (
    <Animated.View entering={enterUp()} key={phase.kind}>
      <Card style={{ gap: space.md }}>
        {phase.kind === 'working' && (
          <>
            <Text style={text.h2}>Removing duplicates…</Text>
            <ProgressBar value={phase.total ? phase.done / phase.total : 0} />
            <Text style={text.body}>
              {phase.done} of {phase.total} requests confirmed. Keep the app open.
            </Text>
          </>
        )}
        {phase.kind === 'done' && (
          <>
            <Text style={[text.h2, { color: colors.accent }]}>Removed {phase.removed} extra {phase.removed === 1 ? 'copy' : 'copies'}</Text>
            <Text style={text.body}>
              {phase.verified ? 'Re-reading the playlist shows exactly the expected tracks, in order.' : 'Spotify confirmed every request, but re-reading the playlist didn’t match. Check it in Spotify.'}
            </Text>
          </>
        )}
        {phase.kind === 'owed' && (
          <>
            <Text style={[text.h2, { color: colors.warn }]}>Some songs need re-adding</Text>
            <Text style={text.body}>
              {phase.pending.flatMap((p) => p.uris).length} song(s) were deleted and not yet put back: {phase.error}
            </Text>
            <Button icon="playlist-add" label="Re-add missing songs" onPress={() => onRetry(phase.pending)} />
          </>
        )}
        {phase.kind === 'failed' && (
          <>
            <Text style={[text.h2, { color: colors.danger }]}>Not removed</Text>
            <Text style={text.body} selectable>
              {phase.error}
            </Text>
          </>
        )}
      </Card>
    </Animated.View>
  );
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <View style={{ flex: 1 }}>
      <Text style={{ color: colors.text, fontSize: 22, fontWeight: '700', fontVariant: ['tabular-nums'] }}>{value}</Text>
      <Text style={text.small}>{label}</Text>
    </View>
  );
}
