# Navidrome Edge — Corsair XENEON EDGE iCUE Widget

A native **Corsair iCUE touchscreen music player widget (`.icuewidget`)** for the **Corsair XENEON EDGE** (`2560×720`) that streams directly from any **Navidrome / Subsonic** server.

![Navidrome Edge — Now Playing & Live Queue](docs/screenshots/now-playing-queue.jpg)

## Screenshots

| Playlists Browser | Instant Search |
| :---: | :---: |
| ![Playlists](docs/screenshots/playlists.jpg) | ![Search](docs/screenshots/search.jpg) |

| Sleep Timer & Volume Fade | Side-by-Side (`L` Size + iCUE Audio Mixer) |
| :---: | :---: |
| ![Sleep Timer](docs/screenshots/sleep-timer.jpg) | ![Split Layout](docs/screenshots/split-layout.jpg) |

## Features
- **Direct Navidrome Audio Streaming**: Plays audio directly inside the widget via the Subsonic API (`stream.view`)—completely independent of browser tabs or Windows Media Control conflicts.
- **Exact Playback Resume**: Automatically saves your active queue, track, and exact seek position so switching XENEON EDGE between **iCUE Widgets** and **Desktop** modes resumes right where you left off.
- **AudioMuse-AI / Subsonic Sonic Radio (`∞ Radio`)**: 1-tap **Radio** on Now Playing plus **Artist Radio**, **Album Radio**, and **Track Radio** in Search (powered by `getSimilarSongs2.view` / AudioMuse-AI plugin), with Infinite Radio auto-append.
- **5-Song Artist Cooldown**: Configurable minimum artist gap (`0–10`, default `5`) across Radio mixes, Playlists/Smart Playlists, Infinite Radio, and Shuffle so the same artist never repeats back-to-back.
- **Now Playing & Real Seek Bar**: High-res cover art, codec/bitrate badge, live elapsed/remaining seek bar, shuffle/repeat, and automatic Navidrome scrobbling (`scrobble.view`).
- **1–5 ★ Ratings & ♥ Favorites**: Rate and favorite both the currently playing track and any track in your queue or search results, synced straight to Navidrome.
- **Live Touch & Mouse Drag-to-Reorder Queue**: Pinned sticky highlight for the playing track, track duration displayed before ratings, drag handles (`⋮⋮`) to reorder tracks with mouse or touch, and server queue sync (`savePlayQueue.view`).
- **Built-in Playlists & Search**: Browse and launch your Navidrome playlists or search tracks directly from the XENEON EDGE touchscreen.
- **Sleep Timer**: `15m` / `30m` / `45m` / `60m` / `90m` / `2h` countdown presets with optional **30-second smooth volume fade-out** (and automatic volume restore), plus an exact **Pause at End of Current Track** mode.
- **Anti-Flicker CSS**: Tuned specifically for iCUE's `QtWebEngine` compositor without live `backdrop-filter` flicker.

---

## Installation (Pre-Built Release)
1. Download the latest **`navidrome-edge.icuewidget`** from the [GitHub Releases](https://github.com/brunopatuleia/navidrome-xeneon-edge/releases) page.
2. Open **Corsair iCUE** → select **XENEON EDGE → Widgets** → click **`+`** (*Import Widget*) and select `navidrome-edge.icuewidget`.
3. Approve the **Speaker** and **URL** permissions when prompted.
4. Set the widget size to **`XL`** (full `2560×720`) or **`M`** / **`L`**.
5. Enter your **Navidrome URL** (e.g. `http://192.168.1.x:4533` or `https://music.example.com`), **Username**, and **Password** either in iCUE's widget settings panel or by tapping the **Navidrome** button inside the widget.
   - Authentication uses salted MD5 Subsonic tokens (`u`, `t`, `s`, `v=1.16.1`).

---

## Building from Source
Requires Node.js and Corsair's official `icuewidget-cli`:

```bash
npx icuewidget-cli validate NavidromeEdgeWidget
npx icuewidget-cli package NavidromeEdgeWidget
```

This generates `navidrome-edge.icuewidget` in the repository root.

---

## Contributors
- **[brunopatuleia](https://github.com/brunopatuleia)** — Creator, design direction, and testing on Corsair XENEON EDGE
- **Antigravity (Google DeepMind / Gemini)** — Architecture, UI/UX, direct Navidrome player, iCUE widget packaging, and release automation
- **Claude (Anthropic)** — Debugging, headless runtime verification, and sleep timer / sticky tracklist refinements

---

## License
MIT License — see [LICENSE](LICENSE).
