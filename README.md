# Zplyls

An Android app that puts your Spotify playlists in order. Pick the artists you want first, preview the new order, and apply it. Zplyls saves the old order on your phone before every change, so you can undo.

> **Vibe coded.** An AI coding assistant (Claude Code) wrote this app, directed by the project's owner. Automated tests cover the sorting, reorder planning, pagination and error handling, but nobody has audited the app as a whole. Read the code before you trust it with a playlist you care about.

## Website

**https://4ozcy.github.io/zplyls-site/**

The site shows what the app does, lets you try a sort on an example playlist, and links the latest APK.

**Don't trust the app? Check the source.** Everything Zplyls does is in this repository. The parts that touch your account sit in [`src/spotify/`](src/spotify) (sign-in and every request to Spotify) and [`src/storage.ts`](src/storage.ts) (what stays on your phone). The APKs on the Releases page come from this code: [`.github/workflows/release-apk.yml`](.github/workflows/release-apk.yml) builds them on GitHub's servers from each commit on `main`.

## Features

| Feature | What it does |
|---|---|
| Artist priority | Tracks by your chosen artists move to the top, in the order you pick. Everything else keeps its order below. |
| Album sort | Keeps each album's tracks together, albums in the order they first appear. |
| Group artists | Puts each artist's tracks side by side. |
| Duplicates | Finds songs added more than once and removes the extra copies after you confirm. |
| Remove by artist | Removes every track by the artists you pick, after you review the exact list. |
| Saved orders and undo | Saves the order before each change. Undo right away, or restore a saved order later. |

You always see a preview first. Nothing reaches Spotify until you tap **Apply**.

## Install

1. Open the [latest release](../../releases/latest) and download `zplyls.apk`.
2. Open the file on your phone. Android may ask you to allow installs from your browser the first time.
3. Open Zplyls and tap **Connect Spotify**.

Zplyls isn't on Google Play. Every APK on the Releases page is signed with the same key, so a new version installs over the old one and keeps your saved orders.

### Requirements

- Android phone
- A Spotify account on the app's allowlist (see below)
- Playlists you own or collaborate on. Spotify doesn't let apps reorder anyone else's.

### Spotify developer mode

Zplyls runs as a Spotify app in development mode. Spotify's rules for that mode (2026): the app owner needs Spotify Premium, at most 5 allowlisted users can sign in, and each developer gets one development Client ID. An account that isn't on the allowlist gets `403` errors, and the app shows them as such.

To run your own copy, open the [Spotify developer dashboard](https://developer.spotify.com/dashboard), create an app and set:

| Setting | Value |
|---|---|
| APIs used | Web API |
| Redirect URI | `zplyls://callback` (exact, no trailing slash) |
| Android package | `com.zplyls.app` |
| User Management | The Spotify email of every account that will sign in |

Put the **Client ID** in `app.json` under `expo.extra.spotifyClientId`. The Client ID is public by design. Zplyls signs in with PKCE, so it needs no Client Secret: never put one anywhere in this project.

## Privacy

- You sign in on Spotify's own page (OAuth with PKCE). Your password never reaches the app.
- Access tokens sit in Android's encrypted secure storage.
- Saved orders hold track IDs only and stay on your phone.
- The app talks only to Spotify. It has no ads, analytics or other servers.
- Permissions requested: `playlist-read-private`, `playlist-read-collaborative`, `playlist-modify-public`, `playlist-modify-private`.

## How changes reach Spotify

### Sorting

- **Artist priority:** tracks by artist 1 come first, then artist 2, and so on, then everything else. Each group keeps its original order.
- A track that credits several selected artists joins the group of the highest-priority one. It never gets duplicated.
- Matching uses Spotify's artist IDs and ignores song titles. Local files have no artist ID, so they match by artist name (case-insensitive).
- Duplicates, local files, podcast episodes and unavailable items stay in the playlist.

### Reordering

- Zplyls uses Spotify's reorder operation (`PUT /playlists/{id}/items` with `range_start`, `insert_before` and `range_length`). It moves existing entries and never removes or re-adds tracks, so date added, local files and duplicates survive. If a request fails part-way, the playlist stays complete but partly sorted.
- It sends one request per run of tracks that needs moving, each with the `snapshot_id` from the previous one.
- Before writing, it checks that the playlist hasn't changed since the preview. If someone edited it, Zplyls refuses and asks you to reload.
- It saves the original order first and writes nothing if that save fails. It keeps the last 5 saved orders per playlist.
- It waits out `429` responses, retries `5xx` and network errors with backoff, and refreshes an expired token once.
- After applying, it re-reads the playlist and tells you whether the result matches.

### Removing duplicates

Spotify's remove endpoint deletes every copy of a song, not a single position. So Zplyls deletes each duplicated song and adds one copy back where the first copy was. The app tells you before you confirm:

- The kept copy gets a new date added.
- If adding it back fails, the app names the missing songs and offers **Re-add missing songs**.
- It leaves duplicated local files alone, because the API can't add local files back.

### Removing by artist

- A track goes when any of its credited artists is selected. Episodes match by show. Your Spotify library stays as it is; only the playlist changes.
- Local files stay, and the screen says how many.
- Requests go in batches of 100. If one fails, the app says how many tracks it removed.
- **Undo** re-adds every removed copy at its original position, with a new date added.

## Building

The GitHub workflow builds every APK, so you don't need a computer. Each push to `main` runs [`release-apk.yml`](.github/workflows/release-apk.yml): it runs `eas build --local` with the `preview` profile on GitHub's runner and publishes a release tagged `v<version>-build.<run>` with the APK attached. Pushes that only change Markdown files skip the build.

The workflow needs one repository secret, `EXPO_TOKEN`: an access token from your Expo account (expo.dev → Account settings → Access tokens). Add it under Settings → Secrets and variables → Actions.

## Development

```sh
npm install
npm test            # Node's built-in test runner
npm run typecheck
npm run lint
npx expo-doctor
```

Expo Go can't run the app: Spotify redirects to `zplyls://callback`, which only an installed build of Zplyls can receive. For UI work without an account, set `EXPO_PUBLIC_FIXTURES=1` to use built-in sample data.

### Project layout

| Path | Contents |
|---|---|
| `src/app/` | Screens (Expo Router) |
| `src/components/` | Shared UI and motion |
| `src/core/` | Sorting, reorder planning, dedupe and removal logic, with tests. No Spotify code. |
| `src/spotify/` | PKCE sign-in, the HTTP client (retries, token refresh), playlist endpoints |
| `src/storage.ts` | Secure token storage and saved orders |
| `src/session.ts` | Shared screen state |

Built with Expo SDK 58, React Native 0.88 and Reanimated 4.

## Credits

Display type: [Big Shoulders Display](https://fonts.google.com/specimen/Big+Shoulders+Display), SIL Open Font License (`assets/fonts/LICENSE.md`).

Zplyls is an independent project. Spotify hasn't affiliated with or endorsed it. Spotify is a trademark of Spotify AB.
