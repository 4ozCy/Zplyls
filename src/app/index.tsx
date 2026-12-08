import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, Icon, text } from '../components/ui.tsx';
import { BeamBorder, flyIn, LogoMark, Orbit, SplitText } from '../components/vfx.tsx';
import { setState, useSession } from '../session.ts';
import { clientId, signIn } from '../spotify/auth.ts';
import { enterFade, enterUp } from '../motion.ts';
import { colors, space } from '../theme.ts';

export default function Welcome() {
  const auth = useSession((s) => s.auth);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const insets = useSafeAreaInsets();

  if (auth === 'signedIn') return <Redirect href="/home" />;

  const connect = async () => {
    setBusy(true);
    setError(null);
    const res = await signIn();
    setBusy(false);
    if (res.ok) setState({ auth: 'signedIn' });
    else setError(res.message);
  };

  return (
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.xl, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }}>
      <View style={s.hero}>
        <Animated.View entering={enterFade}>
          <LogoRings />
        </Animated.View>
        <SplitText text="Zplyls" style={s.logo} />
        <Animated.Text entering={enterUp(380)} style={[text.body, { textAlign: 'center', marginTop: space.sm }]}>
          Reorder your Spotify playlists by artist without dragging hundreds of tracks. Pick artists, preview the new order, then apply it.
        </Animated.Text>
        <View style={{ marginTop: space.xl, gap: space.md, alignSelf: 'stretch' }}>
          {(
            [
              ['person-search', 'Put your favourite artists first'],
              ['visibility', 'Preview every change before it happens'],
              ['undo', 'Undo anytime, a backup is saved first'],
            ] as const
          ).map(([icon, line], i) => (
            <Animated.View key={line} entering={flyIn(480 + i * 90)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
              <View style={s.bullet}>
                <Icon name={icon} size={18} color={colors.accent} />
              </View>
              <Text style={[text.body, { flex: 1 }]}>{line}</Text>
            </Animated.View>
          ))}
        </View>
      </View>

      <Animated.View entering={flyIn(760)} style={{ marginTop: space.xl }}>
        <BeamBorder>
          <View style={{ padding: space.lg }}>
            <Text style={text.label}>Status</Text>
            <Text style={[text.body, { marginTop: space.xs }]} accessibilityLiveRegion="polite">
              {auth === 'loading' ? 'Checking for a saved session…' : busy ? 'Waiting for Spotify…' : 'Not connected'}
            </Text>
            {error ? <Text style={[s.error, { marginTop: space.sm }]}>{error}</Text> : null}
            {!clientId ? (
              <Text style={[s.error, { marginTop: space.sm }]}>
                This build has no Spotify Client ID. Set expo.extra.spotifyClientId in app.json and rebuild.
              </Text>
            ) : null}
            <View style={{ marginTop: space.lg, alignItems: auth === 'loading' ? 'center' : 'stretch' }}>
              {auth === 'loading' ? <Orbit size={36} /> : <Button icon="login" label="Connect Spotify" onPress={connect} busy={busy} disabled={!clientId} />}
            </View>
          </View>
        </BeamBorder>
      </Animated.View>
      <Text style={[text.small, { marginTop: space.lg, textAlign: 'center' }]}>You sign in on Spotify’s own page. Zplyls never sees your password.</Text>
    </ScrollView>
  );
}

/** Logo with two counter-rotating orbit rings, each carrying a glowing satellite. Decorative. */
function LogoRings() {
  const ring = (d: number, dur: `${number}s`, reverse: boolean, dot: string) => (
    <Animated.View
      style={{
        position: 'absolute',
        width: d,
        height: d,
        borderRadius: d / 2,
        borderWidth: 1,
        borderColor: 'rgba(167,243,208,0.16)',
        animationName: { from: { transform: [{ rotate: '0deg' }] }, to: { transform: [{ rotate: reverse ? '-360deg' : '360deg' }] } },
        animationDuration: dur,
        animationIterationCount: 'infinite',
        animationTimingFunction: 'linear',
      }}
    >
      <View style={{ position: 'absolute', top: -4, left: d / 2 - 4, width: 8, height: 8, borderRadius: 4, backgroundColor: dot, boxShadow: `0 0 14px 4px ${dot}` }} />
    </Animated.View>
  );
  return (
    <View style={{ width: 184, height: 184, alignItems: 'center', justifyContent: 'center' }} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden>
      {ring(128, '8s', false, '#A7F3D0')}
      {ring(178, '13s', true, '#67E8F9')}
      <LogoMark size={76} />
    </View>
  );
}

const s = StyleSheet.create({
  hero: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  logo: { color: colors.text, fontSize: 56, lineHeight: 64, fontWeight: '800', letterSpacing: -2, marginTop: space.md },
  bullet: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(167,243,208,0.08)', borderWidth: 1, borderColor: 'rgba(167,243,208,0.22)', boxShadow: '0 0 16px rgba(167,243,208,0.18)' },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
});
