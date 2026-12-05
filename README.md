# MyRun for Android

A free, private activity tracker. GPS recording runs in an Android foreground service, so it keeps
tracking (and speaking your splits / turn directions) with the screen off.
<p align="center">
  <img src="myrun-banner.png" alt="MyRun Banner" width="100%">
</p>

## Get the APK (no Android Studio needed)
1. Create a free GitHub account and a new **private** repository.
2. Upload everything in this folder (keep the folders, including `.github/workflows/build.yml`).
   If your upload tool skips the hidden `.github` folder, open the repo's **Actions** tab, choose
   "set up a workflow yourself", and paste the contents of `.github/workflows/build.yml`.
3. Open the **Actions** tab and wait for "Build APK" to turn green (about 3-5 minutes).
4. Open that run, download the **myrun-apk** artifact, unzip it, copy `app-debug.apk` to your phone and install it.

## Or build with Android Studio
Open this folder, let it sync, then **Build > Build APK(s)**.

## First run
- Allow **Location**, **Physical activity** (for the step counter) and **Notifications**.
- On the Record screen, tap the battery note once and allow **unrestricted** battery use.
  On Xiaomi, Oppo, Vivo and some Samsung phones, also set MyRun to "No restrictions" / "Autostart".
- Photos and videos you add to an activity are stored inside the app and are included in **Settings > Back up everything** (one .zip). Restore it from **Restore backup**.
- Settings: units, auto-pause, voice cues, voice navigation, theme, map style, weight, height, weekly goal, backup.

## Where things live
- `app/src/main/assets/index.html` - core screens (record, activities, routes, trophies, settings).
- `app/src/main/assets/extras.js` - navigation, search, stats/streak, share PNGs, replay.
- `app/src/main/assets/music.js` - your own music: library, playlists, player.
- `TrackerService.java` - fused GPS, steps, split cues, turn-by-turn voice, live notification.
- `MusicService.java` - keeps music playing with the screen off, notification controls.
- `MainActivity.java` - WebView, permissions, camera, sharing, network calls.
