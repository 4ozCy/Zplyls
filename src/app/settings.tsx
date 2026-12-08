import Constants from 'expo-constants';
import { useState, type ReactNode } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Icon, text, type IconName } from '../components/ui.tsx';
import { setState, signOut, useSession } from '../session.ts';
import { SCOPES } from '../spotify/auth.ts';
import { clearCachedData } from '../storage.ts';
import { colors, fonts, space } from '../theme.ts';

export default function Settings() {
  const { auth, me } = useSession((s) => s);
  const [cleared, setCleared] = useState(false);

  const disconnect = () =>
    Alert.alert('Disconnect Spotify?', 'This deletes the saved sign-in from this phone. You can connect again anytime.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Disconnect', style: 'destructive', onPress: () => signOut() },
    ]);

  const clear = async () => {
    await clearCachedData();
    setState({ playlist: null, entries: [], plan: null, target: null });
    setCleared(true);
  };

  return (
    <ScrollView contentContainerStyle={{ padding: space.lg, paddingTop: space.sm }}>
      <Section icon="account-circle" title="Spotify">
        <Text style={text.body}>{auth === 'signedIn' ? `Connected${me ? ` as ${me.display_name ?? me.id}` : ''}` : 'Not connected'}</Text>
        <Text style={text.small}>Permissions: {SCOPES.join(', ')}</Text>
        <View style={{ marginTop: space.sm }}>
          <Button icon="logout" label="Disconnect account" kind="danger" onPress={disconnect} disabled={auth !== 'signedIn'} />
        </View>
      </Section>

      <Section icon="storage" title="Data on this phone">
        <Text style={text.body}>Saved playlist orders (used for Undo and Restore) and the loaded playlist.</Text>
        <View style={{ marginTop: space.sm }}>
          <Button icon={cleared ? 'check' : 'delete-outline'} label={cleared ? 'Cleared' : 'Clear cached playlist data'} kind="secondary" onPress={clear} disabled={cleared} />
        </View>
      </Section>

      <Section icon="lock" title="Privacy">
        <Text style={text.body}>
          Zplyls talks only to Spotify. Sign-in happens on Spotify’s page; your password never reaches the app. Access tokens are kept in Android’s encrypted
          secure storage. Saved orders contain only track IDs and stay on this phone. Nothing is sent to any other server.
        </Text>
      </Section>

      <Text style={[text.small, { textAlign: 'center', marginTop: space.xl }]}>Zplyls {Constants.expoConfig?.version ?? ''}</Text>
    </ScrollView>
  );
}

function Section({ icon, title, children }: { icon: IconName; title: string; children: ReactNode }) {
  return (
    <View style={s.section}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Icon name={icon} size={20} color={colors.textDim} />
        <Text style={s.title}>{title}</Text>
      </View>
      {children}
    </View>
  );
}

const s = StyleSheet.create({
  section: { gap: space.sm, paddingVertical: space.lg, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong },
  title: { color: colors.text, fontFamily: fonts.displayBold, fontSize: 24, lineHeight: 28, textTransform: 'uppercase' },
});
