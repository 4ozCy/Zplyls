import { router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { Screen, type Mood } from '../components/vfx.tsx';
import { initAuth, useSession } from '../session.ts';
import { colors } from '../theme.ts';

// Each screen gets its own living backdrop (screens stay opaque, so push transitions never show two at once).
const MOOD: Record<string, Mood> = { 'playlist/[id]/remove': 'danger', 'playlist/[id]/remove-review': 'danger', 'playlist/[id]/duplicates': 'warn' };

export default function RootLayout() {
  const auth = useSession((s) => s.auth);
  const segments = useSegments();
  const reducedMotion = useReducedMotion();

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
        screenLayout={({ children, route }) => <Screen mood={MOOD[route.name]}>{children}</Screen>}
        screenOptions={{
          // The header floats over the backdrop; Screen pads content below it.
          headerTransparent: true,
          headerStyle: { backgroundColor: 'transparent' },
          headerTintColor: colors.text,
          headerTitleStyle: { fontWeight: '700' },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
          // Layered slide on Android (iOS keeps its native push); reduced motion gets a plain fade.
          animation: reducedMotion ? 'fade' : 'ios_from_right',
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
        <Stack.Screen name="playlist/[id]/remove" options={{ title: 'Remove by artist' }} />
        <Stack.Screen name="playlist/[id]/remove-review" options={{ title: 'Review removal' }} />
        <Stack.Screen name="playlist/[id]/apply" options={{ title: 'Applying', gestureEnabled: false, headerBackVisible: false }} />
      </Stack>
    </GestureHandlerRootView>
  );
}
