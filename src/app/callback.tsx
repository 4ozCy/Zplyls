import { Redirect } from 'expo-router';

// Spotify redirects to zplyls://callback; the auth session reads the URL itself. This route only stops
// Expo Router from showing "unmatched route" when the same link reaches the navigator.
export default function Callback() {
  return <Redirect href="/" />;
}
