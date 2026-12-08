# Zplyls

Android app (Expo + React Native) that reorders your own Spotify playlists by artist priority. Pick one or more artists, preview the new order, then apply it. You can also sort by album or group by artist, and undo or restore a saved order.

## Spotify dashboard settings

Open https://developer.spotify.com/dashboard, create or open the **Zplyls** app, then set:

| Setting | Value |
|---|---|
| APIs used | Web API |
| Redirect URI | `zplyls://callback` (exact, no trailing slash) |
| Android package (if asked) | `com.zplyls.app` |
| User Management | Add the Spotify email of every account that will sign in (development mode allows up to 5 users) |

Copy the **Client ID** (not the Client Secret) into `app.json` → `expo.extra.spotifyClientId`. The Client ID is public by design. The app uses PKCE, so it needs no Client Secret: never put the secret anywhere in this project.

Development mode rules (Spotify, 2026): the app owner needs Spotify Premium, at most 5 allowlisted users, and one development Client ID per developer. Accounts not on the allowlist get `403` errors, which the app shows as such.

## Build an APK from your phone (no PC)

The APK is built in the cloud with EAS Build. You need a free Expo account (https://expo.dev/signup). The free plan includes a limited number of builds per month.

On a phone you can run the commands from any terminal that has Node.js 20+, for example Termux (F-Droid), or from a cloud dev environment.

```sh
npm install
npx eas-cli@latest login
npx eas-cli@latest init          # links the project to your Expo account, first time only
npx eas-cli@latest build -p android --profile preview
```

When the build finishes, EAS prints a link and QR code. Open it on the phone, download the `.apk` and install it. You may need to allow "Install unknown apps" for your browser. The first build asks to generate an Android keystore: answer yes and EAS stores it for you.

Expo Go can't be used: Spotify must redirect to `zplyls://callback`, which only works in an installed build of this app.

## Using it

1. **Connect Spotify.** The app opens Spotify's sign-in page in the browser. Log in there and approve the permissions. Zplyls never sees your password.
2. Pick a playlist you own or collaborate on (Spotify only lets apps read and reorder those).
3. **Sort by artist**: tap artists to select them. The numbers are the priority, and ▲ ▼ change the order.
4. **Preview**: compare Proposed and Original, then check the counts.
5. **Apply changes**: shows progress, then the result. **Undo** puts the original order back.

### Permissions requested
`playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-public`, `playlist-modify-private`.

## How sorting works

- **Artist priority.** Tracks by artist 1 come first, then artist 2, …, then everything else. Order inside every group is the original order.
- **Tracks with several selected artists** go to the group of the highest-priority selected artist they credit, wherever that artist appears in the track's credits. They are never duplicated.
- Matching uses Spotify's artist metadata (artist IDs). Song titles are ignored. Local files have no artist ID, so they match by artist name (case-insensitive).
- Duplicates are kept as separate entries. Local files, podcast episodes and unavailable items stay in the playlist.
- **Sort by album**: albums appear in the order they first appear in the playlist, and track order within an album is kept. **Group by artist** works the same way using each track's first-listed artist.

## How changes are applied (safety)

- Changes use Spotify's *reorder* operation (`PUT /playlists/{id}/items` with `range_start` / `insert_before` / `range_length`). It only moves existing entries and never removes or re-adds tracks, so date-added, local files and duplicates are preserved. If a request fails part-way, the playlist is complete but only partly sorted.
- One request per contiguous run of tracks that needs moving. Each request passes the `snapshot_id` from the previous one.
- Before writing, the app checks that the playlist's `snapshot_id` still matches the one from the preview. If someone edited the playlist, it refuses and asks you to reload.
- The original order (track URIs only) is saved on the phone first. If that save fails, nothing is written. The app keeps the last 5 saved orders per playlist. You can restore them from the playlist screen when the playlist still has exactly the same items.
- `429` responses wait for `Retry-After`. `5xx` and network errors back off and retry. An expired token is refreshed once.
- After applying, the app re-reads the playlist and says whether the result matches.

## Removing duplicates

**Check duplicates** on a playlist lists every song that appears more than once (same Spotify track), with the positions of each copy. **Remove extra copies** keeps the first copy where it is and drops the rest.

Spotify's remove endpoint takes song URIs, not positions, so it deletes *every* copy of a song. Zplyls therefore deletes each duplicated song, then adds one copy back at the first copy's position. Consequences, stated before you confirm:

- The kept copy gets a new "date added".
- Between those two steps the song is briefly absent. If adding it back fails, the app says exactly which songs are missing and offers **Re-add missing songs**.
- Duplicated local files are left alone, because the API can't add local files back.
- The order before removal is saved on the phone first. The result is verified by re-reading the playlist.

## Removing songs by artist

**Remove by artist** on a playlist: pick one or more artists, review the exact tracks, confirm.

- A track is removed when any of its credited artists is selected (an episode matches by its show). Every copy of a matching track goes. The playlist is changed, your Spotify library is not.
- Local files are left alone (the API can't remove them), and the screen says how many.
- The order before removal is saved on the phone first, and the playlist must be unchanged since it was loaded, or nothing is removed.
- Requests go in batches of 100. If one fails part-way, the app says exactly how many were removed.
- **Undo** re-adds every removed copy at its original position (they get a new "date added"). The result is verified by re-reading the playlist.

## Development

```sh
npm test          # sorting, reorder planning, pagination and error handling (Node's built-in test runner)
npm run typecheck
npx expo-doctor
```

Code layout:

- `src/app/`: screens (Expo Router)
- `src/components/ui.tsx`: shared UI
- `src/core/`: Spotify-independent normalization, sorting, reorder planning and execution, with tests
- `src/spotify/`: auth (PKCE), the HTTP client (retries and refresh), playlist endpoints
- `src/storage.ts`: SecureStore for tokens and AsyncStorage for saved orders
- `src/session.ts`: shared screen state
