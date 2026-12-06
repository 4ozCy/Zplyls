import Constants from 'expo-constants';
import { useState } from 'react';
import { Alert, ScrollView, Text, View } from 'react-native';
import { Button, Card, Icon, text, type IconName } from '../components/ui.tsx';
import { setState, signOut, useSession } from '../session.ts';
import { SCOPES } from '../spotify/auth.ts';
import { clearCachedData } from '../storage.ts';
import { colors, space } from '../theme.ts';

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
    <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg }}>
      <Card style={{ gap: space.sm }}>
        <Label icon="account-circle" text="Spotify" />
        <Text style={text.body}>{auth === 'signedIn' ? `Connected${me ? ` as ${me.display_name ?? me.id}` : ''}` : 'Not connected'}</Text>
        <Text style={text.small}>Permissions: {SCOPES.join(', ')}</Text>
        <View style={{ marginTop: space.sm }}>
          <Button icon="logout" label="Disconnect account" kind="danger" onPress={disconnect} disabled={auth !== 'signedIn'} />
        </View>
      </Card>

      <Card style={{ gap: space.sm }}>
        <Label icon="storage" text="Data on this phone" />
        <Text style={text.body}>Saved playlist orders (used for Undo and Restore) and the loaded playlist.</Text>
        <Button icon={cleared ? 'check' : 'delete-outline'} label={cleared ? 'Cleared' : 'Clear cached playlist data'} kind="secondary" onPress={clear} disabled={cleared} />
      </Card>

      <Card style={{ gap: space.sm }}>
        <Label icon="lock" text="Privacy" />
        <Text style={text.body}>
          Zplyls talks only to Spotify. Sign-in happens on Spotify’s page; your password never reaches the app. Access tokens are kept in Android’s encrypted
          secure storage. Saved orders contain only track IDs and stay on this phone. Nothing is sent to any other server.
        </Text>
      </Card>

      <Text style={[text.small, { textAlign: 'center' }]}>Zplyls {Constants.expoConfig?.version ?? ''}</Text>
    </ScrollView>
  );
}

function Label({ icon, text: t }: { icon: IconName; text: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <Icon name={icon} size={18} color={colors.textDim} />
      <Text style={text.label}>{t}</Text>
    </View>
  );
}
