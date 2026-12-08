import { useFonts } from 'expo-font';
import { router, Stack, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, type ReactNode } from 'react';
import { View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { useReducedMotion } from 'react-native-reanimated';
import { Screen } from '../components/vfx.tsx';
import { initAuth, useSession } from '../session.ts';
import { colors, fonts } from '../theme.ts';

export default function RootLayout() {
  const auth = useSession((s) => s.auth);
  const segments = useSegments();
  const reducedMotion = useReducedMotion();
  const [fontsLoaded, fontError] = useFonts({
    [fonts.display]: require('../../assets/fonts/BigShouldersDisplay-Black.ttf'),
    [fonts.displayBold]: require('../../assets/fonts/BigShouldersDisplay-Bold.ttf'),
  });

  useEffect(() => {
    initAuth();
  }, []);

  // Session ended (disconnect, revoked refresh token): back to Welcome from anywhere.
  useEffect(() => {
    if (auth === 'signedOut' && segments.length > 0 && segments[0] !== 'callback') router.replace('/');
  }, [auth, segments]);

  // Fonts are local assets, so this is a frame or two. If loading fails, the system face takes over.
  if (!fontsLoaded && !fontError) return <View style={{ flex: 1, backgroundColor: colors.bg }} />;

  return (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.bg }}>
      <StatusBar style="light" />
      <Stack
        screenLayout={({ children, route }) => (
          <Page route={route.name} id={(route.params as { id?: string } | undefined)?.id}>
            {children}
          </Page>
        )}
        screenOptions={{
          // The header floats over the page; Screen pads content below it.
          headerTransparent: true,
          headerStyle: { backgroundColor: 'transparent' },
          headerTintColor: colors.text,
          headerTitleStyle: { fontFamily: fonts.displayBold, fontSize: 22 },
          headerShadowVisible: false,
          contentStyle: { backgroundColor: colors.bg },
          // Layered slide on Android (iOS keeps its native push); reduced motion gets a plain fade.
          animation: reducedMotion ? 'fade' : 'ios_from_right',
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="home" options={{ title: '' }} />
        <Stack.Screen name="settings" options={{ title: 'SETTINGS' }} />
        <Stack.Screen name="callback" options={{ headerShown: false }} />
        <Stack.Screen name="playlist/[id]/index" options={{ title: '' }} />
        <Stack.Screen name="playlist/[id]/artists" options={{ title: 'ARTIST PRIORITY' }} />
        <Stack.Screen name="playlist/[id]/preview" options={{ title: 'PREVIEW' }} />
        <Stack.Screen name="playlist/[id]/duplicates" options={{ title: 'DUPLICATES' }} />
        <Stack.Screen name="playlist/[id]/remove" options={{ title: 'REMOVE BY ARTIST' }} />
        <Stack.Screen name="playlist/[id]/remove-review" options={{ title: 'REVIEW REMOVAL' }} />
        <Stack.Screen name="playlist/[id]/apply" options={{ title: 'APPLYING', gestureEnabled: false, headerBackVisible: false }} />
      </Stack>
    </GestureHandlerRootView>
  );
}

/** Playlist screens sit on that playlist's cover; the rest on plain black. Each screen draws its own, so pushes never show two at once. */
function Page({ route, id, children }: { route: string; id?: string; children: ReactNode }) {
  const playlist = useSession((s) => s.playlist);
  const cover = route.startsWith('playlist/') && playlist && playlist.id === id ? { uri: playlist.image, seed: playlist.name } : null;
  return <Screen cover={cover}>{children}</Screen>;
}
