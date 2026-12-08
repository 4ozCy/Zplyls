import * as Haptics from 'expo-haptics';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ConfirmSheet } from '../../../components/confirm-sheet.tsx';
import { Artwork, Button, glass, Glow, Icon, Message, ProgressBar, Stat, StatusPanel, text, footer } from '../../../components/ui.tsx';
import { planDedupe, runDedupe, runInserts, type Insert } from '../../../core/dedupe.ts';
import type { Entry } from '../../../core/types.ts';
import { BeamBorder, flyIn, StageOrb } from '../../../components/vfx.tsx';
import { enterFade } from '../../../motion.ts';
import { editBlockReason, getState, request, setState, useSession } from '../../../session.ts';
import { grantedScopes } from '../../../spotify/auth.ts';
import { describeError } from '../../../spotify/http.ts';
import { getEntries, getSnapshotId, insertItems, removeItems } from '../../../spotify/playlists.ts';
import { saveSnapshot } from '../../../storage.ts';
import { colors, radius, space, type } from '../../../theme.ts';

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
  const [asking, setAsking] = useState(false);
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

  if (!playlist || playlist.id !== id) return <Message icon="queue-music" title="Playlist not loaded" body="Go back and open the playlist again." />;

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

  const groups = plan.kept;
  const n = plan.extras.length;
  const copiesLabel = `${n} extra ${n === 1 ? 'copy' : 'copies'}`;

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={phase.kind === 'review' ? groups : []}
        keyExtractor={(e) => e.uri!}
        initialNumToRender={10}
        windowSize={7}
        contentContainerStyle={{ paddingBottom: 150 + insets.bottom }}
        ListHeaderComponent={
          <View style={{ padding: space.lg, gap: space.lg }}>
            <Animated.View entering={flyIn()}>
            <BeamBorder color={n ? colors.warn : colors.accent}>
            <View style={s.hero}>
              <Glow color={n ? 'rgba(253,230,138,0.16)' : 'rgba(167,243,208,0.16)'} at="top right" height={220} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <Icon name={n ? 'content-copy' : 'check-circle'} size={18} color={n ? colors.warn : colors.accent} />
                <Text style={[type.status, { color: n ? colors.warn : colors.accent }]}>{n ? 'DUPLICATES FOUND' : 'NO DUPLICATES'}</Text>
              </View>
              <Text style={[type.display, { textShadowColor: n ? 'rgba(253,230,138,0.45)' : 'rgba(167,243,208,0.45)', textShadowRadius: 22, textShadowOffset: { width: 0, height: 0 } }]} numberOfLines={2}>
                {n ? copiesLabel : 'All clear'}
              </Text>
              <View style={{ flexDirection: 'row', gap: space.lg }}>
                <Stat value={groups.length} label={groups.length === 1 ? 'song repeated' : 'songs repeated'} />
                <Stat value={entries.length} label="items checked" />
              </View>
              <View style={s.rule} />
              <Text style={text.small}>Same Spotify track = duplicate. A single and its album version are different tracks, so they don’t count.</Text>
              {plan.skippedLocal ? (
                <Text style={text.small}>
                  {plan.skippedLocal} duplicated local file{plan.skippedLocal === 1 ? '' : 's'} left alone: Spotify’s API can’t add local files back.
                </Text>
              ) : null}
            </View>
            </BeamBorder>
            </Animated.View>
            {blocked ? (
              <View style={s.notice}>
                <Icon name="lock-outline" size={18} color={colors.warn} />
                <Text style={{ color: colors.warn, fontSize: 14, lineHeight: 20, flex: 1 }}>{blocked}</Text>
              </View>
            ) : null}
            <Result phase={phase} onRetry={retry} />
            {phase.kind === 'review' && groups.length ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
                <Text style={text.label}>Review</Text>
                <View style={[s.rule, { flex: 1 }]} />
                <Text style={text.small}>first copy stays</Text>
              </View>
            ) : null}
          </View>
        }
        ListEmptyComponent={
          phase.kind === 'review' ? <Message icon="done-all" title="Nothing to remove" body="Every Spotify track in this playlist appears once." /> : undefined
        }
        renderItem={({ item, index }) => <Group entry={item} copies={copies.get(item.uri!) ?? []} index={index} />}
      />
      {phase.kind === 'review' && n ? (
        <View style={[footer, { paddingBottom: space.lg + insets.bottom }]}>
          <Button icon="delete-sweep" label={`Remove ${copiesLabel}`} kind="danger" onPress={() => setAsking(true)} disabled={!!blocked || scopes === null || busy} />
        </View>
      ) : null}
      <ConfirmSheet
        visible={asking}
        icon="delete-sweep"
        title={`Remove ${copiesLabel}?`}
        points={[
          { icon: 'looks-one', text: 'The first copy of each song stays where it is. Later copies are removed.' },
          { icon: 'schedule', text: 'Spotify can only remove a song by deleting every copy, so Zplyls deletes each duplicated song and puts one copy back. Those songs get a new “date added”.' },
          { icon: 'save', text: 'The current order is saved on this phone first. If saving fails, nothing is changed.' },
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

/** One duplicated song: what it is, then every copy with what happens to it (existing rule: first copy stays). */
function Group({ entry, copies, index }: { entry: Entry; copies: Entry[]; index: number }) {
  const artists = entry.artists.map((a) => a.name).join(', ') || 'Unknown artist';
  return (
    <Animated.View entering={index < 8 ? flyIn(index * 45) : undefined} style={s.group} accessible accessibilityLabel={`${entry.name} by ${artists}, ${copies.length} copies. Keeps position ${copies[0]?.pos + 1}.`}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <Artwork uri={entry.image} size={44} seed={entry.album?.name ?? entry.name} />
        <View style={{ flex: 1 }}>
          <Text style={type.rowTitle} numberOfLines={1}>
            {entry.name}
          </Text>
          <Text style={type.meta} numberOfLines={1}>
            {artists}
            {entry.album ? ` · ${entry.album.name}` : ''}
          </Text>
        </View>
        <Text style={[type.meta, { fontVariant: ['tabular-nums'] }]}>×{copies.length}</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, paddingLeft: 44 + space.md }}>
        {copies.map((c, i) => (
          <View key={c.pos} style={[s.copy, i === 0 ? s.keep : s.drop]}>
            <Icon name={i === 0 ? 'check' : 'remove'} size={14} color={i === 0 ? colors.accent : colors.danger} />
            <Text style={[s.copyText, { color: i === 0 ? colors.accent : colors.danger }]}>
              #{c.pos + 1} {i === 0 ? 'stays' : 'removed'}
            </Text>
          </View>
        ))}
      </View>
    </Animated.View>
  );
}

function Result({ phase, onRetry }: { phase: Phase; onRetry: (pending: Insert[]) => void }) {
  if (phase.kind === 'review') return null;
  const orb = phase.kind === 'done' ? (phase.verified ? 'success' : 'warning') : phase.kind === 'owed' ? 'warning' : phase.kind === 'failed' ? 'error' : 'busy';
  return (
    <Animated.View entering={enterFade} key={phase.kind}>
      <StageOrb key={orb} tone={orb} value={phase.kind === 'working' && phase.total ? phase.done / phase.total : undefined} />
      {phase.kind === 'working' && (
        <StatusPanel tone="busy" title="Removing duplicates…">
          <ProgressBar value={phase.total ? phase.done / phase.total : 0} />
          <Text style={text.body}>
            {phase.done} of {phase.total} requests confirmed by Spotify. Keep the app open.
          </Text>
        </StatusPanel>
      )}
      {phase.kind === 'done' && (
        <StatusPanel tone={phase.verified ? 'success' : 'warning'} title={`Removed ${phase.removed} extra ${phase.removed === 1 ? 'copy' : 'copies'}`}>
          <Text style={text.body}>
            {phase.verified ? 'Re-reading the playlist shows exactly the expected tracks, in order.' : 'Spotify confirmed every request, but re-reading the playlist didn’t match. Check it in Spotify.'}
          </Text>
          <Button icon="arrow-back" label="Back to playlist" kind="secondary" onPress={() => router.back()} />
        </StatusPanel>
      )}
      {phase.kind === 'owed' && (
        <StatusPanel tone="warning" title="Some songs need re-adding">
          <Text style={text.body} selectable>
            {phase.pending.flatMap((p) => p.uris).length} song(s) were deleted and not yet put back: {phase.error}
          </Text>
          <Button icon="playlist-add" label="Re-add missing songs" onPress={() => onRetry(phase.pending)} />
        </StatusPanel>
      )}
      {phase.kind === 'failed' && (
        <StatusPanel tone="error" title="Not removed">
          <Text style={text.body} selectable>
            {phase.error}
          </Text>
          <Button icon="arrow-back" label="Back to playlist" kind="secondary" onPress={() => router.back()} />
        </StatusPanel>
      )}
    </Animated.View>
  );
}

const s = StyleSheet.create({
  hero: { gap: space.md, padding: space.lg, overflow: 'hidden' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  notice: { flexDirection: 'row', gap: space.sm, padding: space.md, borderRadius: radius.md, borderCurve: 'continuous', backgroundColor: colors.warnSoft },
  group: { ...glass, gap: space.sm, marginHorizontal: space.lg, marginBottom: space.sm, padding: space.md, borderRadius: radius.lg, borderCurve: 'continuous' },
  copy: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 999, borderWidth: 1 },
  keep: { backgroundColor: colors.accentSoft, borderColor: 'rgba(167,243,208,0.4)', boxShadow: '0 0 12px rgba(167,243,208,0.25)' },
  drop: { backgroundColor: colors.dangerSoft, borderColor: 'rgba(252,165,165,0.35)' },
  copyText: { fontSize: 12, fontWeight: '700', fontVariant: ['tabular-nums'] },
});
