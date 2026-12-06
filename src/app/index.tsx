import { Redirect } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import Animated from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Button, Card, text } from '../components/ui.tsx';
import { setState, useSession } from '../session.ts';
import { clientId, signIn } from '../spotify/auth.ts';
import { enterUp } from '../motion.ts';
import { colors, space } from '../theme.ts';

export default function Welcome() {
  const auth = useSession((s) => s.auth);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <SafeAreaView style={s.root}>
      <Animated.View entering={enterUp(0)} style={s.hero}>
        <Text style={s.logo} accessibilityRole="header">
          Zplyls
        </Text>
        <Text style={[text.body, { marginTop: space.md }]}>
          Reorder your Spotify playlists by artist without dragging hundreds of tracks. Pick artists, preview the new order, then apply it.
        </Text>
      </Animated.View>

      <Animated.View entering={enterUp(80)}>
      <Card>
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
        <View style={{ marginTop: space.lg }}>
          {auth === 'loading' ? (
            <ActivityIndicator color={colors.textDim} />
          ) : (
            <Button label="Connect Spotify" onPress={connect} busy={busy} disabled={!clientId} />
          )}
        </View>
      </Card>
      </Animated.View>
      <Text style={[text.small, { marginTop: space.lg, textAlign: 'center' }]}>
        You sign in on Spotify’s own page. Zplyls never sees your password.
      </Text>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, padding: space.xl, justifyContent: 'flex-end' },
  hero: { flex: 1, justifyContent: 'center' },
  logo: { color: colors.text, fontSize: 44, fontWeight: '800', letterSpacing: -1.5 },
  error: { color: colors.danger, fontSize: 14, lineHeight: 20 },
});
