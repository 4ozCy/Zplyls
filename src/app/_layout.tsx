import { router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { initAuth, useSession } from '../session.ts';
import { colors } from '../theme.ts';

export default function RootLayout() {
  const auth = useSession((s) => s.auth);
  const segments = useSegments();

  useEffect(() => {
    initAuth();
  }, []);

  // Session ended (disconnect, revoked refresh token): back to Welcome from anywhere.
  useEffect(() => {
    if (auth === 'signedOut' && segments.length > 0 && segments[0] !== 'callback') router.replace('/');
  }, [auth, segments]);

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.bg },
          headerTintColor: colors.text,
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="home" options={{ title: 'Playlists' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="callback" options={{ headerShown: false }} />
        <Stack.Screen name="playlist/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="playlist/[id]/artists" options={{ title: 'Artist priority' }} />
        <Stack.Screen name="playlist/[id]/preview" options={{ title: 'Preview' }} />
        <Stack.Screen name="playlist/[id]/duplicates" options={{ title: 'Duplicates' }} />
        <Stack.Screen name="playlist/[id]/apply" options={{ title: 'Applying', gestureEnabled: false, headerBackVisible: false }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
