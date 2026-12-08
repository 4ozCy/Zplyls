import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button, text } from '../components/ui.tsx';
import { Record, Reveal, Spinner } from '../components/vfx.tsx';
import { CSS_EASE_OUT, enterUp } from '../motion.ts';
import { setState, useSession } from '../session.ts';
import { clientId, signIn } from '../spotify/auth.ts';
import { colors, fonts, space, type } from '../theme.ts';

const FEATURES = ['Put your favourite artists first', 'Preview every change before it happens', 'Undo anytime, a backup is saved first'];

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
    <ScrollView contentContainerStyle={{ flexGrow: 1, paddingHorizontal: space.xl, paddingTop: insets.top + space.xl, paddingBottom: insets.bottom + space.lg, gap: space.xl }}>
      <Text style={text.label}>Playlist organizer for Spotify</Text>
      <Sleeve />
      <View style={{ gap: space.md }}>
        <Reveal style={type.display} delay={250}>
          Put your playlists in order.
        </Reveal>
        <Animated.Text entering={enterUp(550)} style={text.body}>
          Reorder your Spotify playlists by artist without dragging hundreds of tracks. Pick artists, preview the new order, then apply it.
        </Animated.Text>
      </View>

      <View>
        {FEATURES.map((line, i) => (
          <Animated.View key={line} entering={enterUp(650 + i * 80)} style={s.feature}>
            <Text style={s.featureNum}>{String(i + 1).padStart(2, '0')}</Text>
            <Text style={[text.body, { flex: 1, color: colors.text }]}>{line}</Text>
          </Animated.View>
        ))}
      </View>

      <Animated.View entering={enterUp(900)} style={{ gap: space.sm }}>
        <Text style={text.label}>Status</Text>
        <Text style={text.body} accessibilityLiveRegion="polite">
          {auth === 'loading' ? 'Checking for a saved session…' : busy ? 'Waiting for Spotify…' : 'Not connected'}
        </Text>
        {error ? <Text style={s.error}>{error}</Text> : null}
        {!clientId ? <Text style={s.error}>This build has no Spotify Client ID. Set expo.extra.spotifyClientId in app.json and rebuild.</Text> : null}
        <View style={{ marginTop: space.sm, alignItems: auth === 'loading' ? 'center' : 'stretch' }}>
          {auth === 'loading' ? <Spinner size={32} /> : <Button icon="login" label="Connect Spotify" onPress={connect} busy={busy} disabled={!clientId} />}
        </View>
      </Animated.View>
      <Text style={[text.small, { textAlign: 'center' }]}>You sign in on Spotify’s own page. Zplyls never sees your password.</Text>
    </ScrollView>
  );
}

/** A printed sleeve with the record sliding out of it, then turning. Decorative. */
function Sleeve() {
  const { width } = useWindowDimensions();
  const box = Math.min(width - space.xl * 2, 340);
  const sleeve = box * 0.72;
  const disc = sleeve * 0.94;
  // Starts hidden behind the sleeve, ends flush with the right edge.
  const slide = box - disc - (sleeve - disc) / 2;
  return (
    <View style={{ width: box, height: sleeve, alignSelf: 'center' }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <Animated.View
        style={{
          position: 'absolute',
          top: (sleeve - disc) / 2,
          left: (sleeve - disc) / 2,
          transform: [{ translateX: slide }],
          animationName: { from: { transform: [{ translateX: 0 }] }, to: { transform: [{ translateX: slide }] } },
          animationDuration: '1300ms',
          animationDelay: '550ms',
          animationFillMode: 'backwards',
          animationTimingFunction: CSS_EASE_OUT,
        }}
      >
        <Record size={disc} seed="Zplyls" spinning speed={3} />
      </Animated.View>
      <Animated.View
        style={[
          s.sleeve,
          { width: sleeve, height: sleeve },
          {
            animationName: { from: { opacity: 0, transform: [{ translateY: -40 }, { rotate: '-6deg' }, { scale: 1.08 }] }, to: { opacity: 1, transform: [{ translateY: 0 }, { rotate: '0deg' }, { scale: 1 }] } },
            animationDuration: '650ms',
            animationTimingFunction: CSS_EASE_OUT,
          },
        ]}
      >
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text style={s.sleeveSmall}>Side A</Text>
          <Text style={s.sleeveSmall}>33⅓ rpm</Text>
        </View>
        <View style={{ gap: 3 }}>
          <View style={[s.sleeveRule, { width: '62%' }]} />
          <View style={[s.sleeveRule, { width: '38%' }]} />
          <View style={[s.sleeveRule, { width: '50%' }]} />
        </View>
        <Text style={[s.sleeveWord, { fontSize: sleeve * 0.29, lineHeight: sleeve * 0.29 }]} numberOfLines={1} adjustsFontSizeToFit allowFontScaling={false}>
          Zplyls
        </Text>
      </Animated.View>
    </View>
  );
}

const s = StyleSheet.create({
  feature: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingVertical: space.md, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  featureNum: { fontFamily: fonts.display, fontSize: 26, lineHeight: 30, color: colors.textFaint, width: 34 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
  sleeve: { backgroundColor: colors.text, borderRadius: 2, padding: 14, justifyContent: 'space-between', boxShadow: '8px 0 24px rgba(0,0,0,0.5)' },
  sleeveSmall: { color: colors.accentText, fontSize: 10, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase' },
  sleeveRule: { height: 6, backgroundColor: colors.accentText },
  sleeveWord: { color: colors.accentText, fontFamily: fonts.display, textTransform: 'uppercase', marginBottom: -6 },
});
