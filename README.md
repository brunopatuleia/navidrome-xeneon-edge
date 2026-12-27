# Navidrome Edge — Corsair XENEON EDGE iCUE Widget

A native **Corsair iCUE touchscreen music player widget (`.icuewidget`)** and **Windows Desktop Mode app** for the **Corsair XENEON EDGE** (`2560×720`) that streams directly from any **Navidrome / Subsonic** server.

> [!NOTE]
> **Portrait Mode (`720×2560`) is Experimental:** Navidrome Edge is built and tested primarily for **landscape orientation (`2560×720`)**. An adaptive vertical 3-section **portrait mode** layout is included as of `v2.9.1`, but it has **not been tested on physical portrait hardware**—feedback and PRs are welcome!

![Navidrome Edge — XL 3-Column Layout with Real Audio Waveform, Library Tab & Winamp Visualizer](docs/screenshots/xl-waveform-hero.jpg)

## Screenshots

| AudioMuse-AI Related Tracks (`25 Similar`) | Playlists Browser |
| :---: | :---: |
| ![Related Tracks](docs/screenshots/xl-related.jpg) | ![Playlists](docs/screenshots/playlists.jpg) |

| Instant Search | Sleep Timer & Volume Fade |
| :---: | :---: |
| ![Search](docs/screenshots/search.jpg) | ![Sleep Timer](docs/screenshots/sleep-timer.jpg) |

| Winamp-Style Visualizer (`Winamp Osc`) | Side-by-Side (`L` Size + iCUE Audio Mixer) |
| :---: | :---: |
| ![Winamp Visualizer](docs/screenshots/xl-winamp-visualizer.jpg) | ![Split Layout](docs/screenshots/split-layout.jpg) |

## Features
- **10 Winamp / MilkDrop-Style Switchable Visualizers**: Real-time 30fps Web Audio API presets in the `XL` Visualizer panel—**Winamp** (authentic 20-band `viscolor.txt` LED analyzer with CRT dot grid & gravity-falling peak caps), **Winamp Osc** (green phosphor CRT oscilloscope), **Fire**, **Bars**, **Mirror**, **Wave**, **Radial**, **MilkDrop** (kaleidoscopic nebula trail), **Matrix**, and **Starfield**. Tap any preset chip or tap the canvas to cycle.
- **Frame-Accurate Synced Lyrics**: Reads embedded synced/plain lyrics from Navidrome (`getLyricsBySongId.view`) with automatic `lrclib.net` fallback—tap any synced line to seek straight to it. Automatically expands into a dedicated 3rd column at **`XL` (`2560×720`)** or appears as a **`Lyrics`** tab at **`L` / `M`** (leaving room for iCUE's Audio Mixer).
- **Smooth Dual-Deck Crossfade (`0–8s`)**: Configurable **Crossfade (Seconds)** slider in iCUE Settings (default `3s`) uses dual `<audio>` decks routed into the shared Web Audio visualizer so tracks blend smoothly with zero dead air.
- **Tap Artist / Album Quick-Jump**: Tap the **Artist** name on Now Playing to jump straight to their catalog & Artist Radio, or tap the **Album** name to open the full album tracklist with 1-tap **Play Album** and **Album Radio**.
- **Direct Navidrome Audio Streaming**: Plays audio directly inside the widget via the Subsonic API (`stream.view`)—completely independent of browser tabs or Windows Media Control conflicts.
- **Exact Playback Resume**: Automatically saves your active queue, track, and exact seek position so switching XENEON EDGE between **iCUE Widgets** and **Desktop** modes resumes right where you left off.
- **Related Tracks Tab (AudioMuse-AI)**: A dedicated **Related** tab beside **Lyrics** and **Visualizer** in `XL` mode automatically lists 25 sonically similar songs for the playing track—tap any track to play immediately or `+` to queue next.
- **AudioMuse-AI / Subsonic Sonic Radio (`∞ Radio`)**: 1-tap **Radio** on Now Playing plus **Artist Radio**, **Album Radio**, and **Track Radio** in Search (powered by `getSimilarSongs2.view` / AudioMuse-AI plugin), with Infinite Radio auto-append.
- **5-Song Artist Cooldown**: Configurable minimum artist gap (`0–10`, default `5`) across Radio mixes, Playlists/Smart Playlists, Infinite Radio, and Shuffle so the same artist never repeats back-to-back.
- **Now Playing & Real Audio Waveform Seek Bar**: High-res cover art, codec/bitrate badge, live mirrored audio waveform seek bar decoded directly from each track (tap or drag anywhere on the waveform to seek), elapsed/remaining toggle, shuffle/repeat, and automatic Navidrome scrobbling (`scrobble.view`).
- **1–5 ★ Ratings & ♥ Favorites**: Rate and favorite both the currently playing track and any track in your queue or search results, synced straight to Navidrome.
- **Live Touch & Mouse Drag-to-Reorder Queue**: Natural `1 → N` queue order auto-scrolled to the playing track (scroll up for previous tracks, down for upcoming), emerald highlight for the playing track, track duration before ratings, drag handles (`⋮⋮`) to reorder with mouse or touch, and server queue sync (`savePlayQueue.view`).
- **Built-in Library, Playlists & Search**: Browse **Daily Mixes** (3 daily AudioMuse-AI mixes + Favorites Mix + Top Rated Mix + Discovery Radio), **Recently Added**, **Recently Played**, **Most Played**, **Favorites**, **Playlists**, and instant **Search** directly from the XENEON EDGE touchscreen.
- **Sleep Timer**: `15m` / `30m` / `45m` / `60m` / `90m` / `2h` countdown presets with optional **30-second smooth volume fade-out** (and automatic volume restore), plus an exact **Pause at End of Current Track** mode.
- **Anti-Flicker CSS**: Tuned specifically for iCUE's `QtWebEngine` compositor without live `backdrop-filter` flicker.

---

## Installation (Pre-Built Release)

### Option A — Corsair iCUE Widget Mode (`.icuewidget`)
1. Download the latest **`navidrome-edge_*.icuewidget`** from the [GitHub Releases](https://github.com/brunopatuleia/navidrome-xeneon-edge/releases) page.
2. Open **Corsair iCUE** → select **XENEON EDGE → Widgets** → click **`+`** (*Import Widget*) and select the `.icuewidget` file.
3. Approve the **Speaker** and **URL** permissions when prompted.
4. Set the widget size to **`XL`** (full `2560×720`) or **`M`** / **`L`**.
5. Enter your **Navidrome URL** (e.g. `http://192.168.1.x:4533` or `https://music.example.com`), **Username**, and **Password** either in iCUE's widget settings panel or by tapping the **Navidrome** button inside the widget.
   - Authentication uses salted MD5 Subsonic tokens (`u`, `t`, `s`, `v=1.16.1`).

### Option B — Windows Desktop Mode (Borderless Fullscreen App, No iCUE Required)
Prefer using your XENEON EDGE as a standard Windows extended display (`2560×720`) at 60fps without iCUE interruptions? Choose either Windows download from [GitHub Releases](https://github.com/brunopatuleia/navidrome-xeneon-edge/releases):
- **`NavidromeEdge-Setup_v*.exe` (Recommended — Installer):** Installs cleanly to your user folder (no admin prompt), adds **Navidrome Edge** to **Start Menu**, **Windows Search**, and **Settings → Installed Apps** (with Uninstall), plus optional Desktop shortcut & Start with Windows.
- **`NavidromeEdge_v*.exe` (Portable):** Single-file portable `.exe` (~1 MB) — no install required, just double-click and run from anywhere.

1. Launch **Navidrome Edge** — it automatically detects your `2560×720` XENEON EDGE display and opens completely borderless fullscreen at 60fps.
2. Tap **Navidrome** in the top bar to enter your server URL, login, theme color, artist gap, and crossfade.
3. Use the on-screen **`—` / `□` / `×`** buttons in the top-right bar, press **`F11`** (fullscreen/windowed), or right-click the **Navidrome Edge** system tray icon to switch monitors, toggle **Always on Top**, enable **Start with Windows**, reload (`F5`), or exit.
   - Uses Windows 10/11's built-in `.NET Framework 4.8` and `Microsoft Edge WebView2` (zero extra runtime required).

---

## AudioMuse-AI Sonic Radio & Artist Cooldown

Navidrome Edge uses Navidrome's OpenSubsonic `getSimilarSongs2.view` endpoint to generate instant sonic radio mixes—no extra login, port, or CORS configuration is needed inside the widget.

### How to enable AudioMuse-AI in Navidrome
1. Run **[AudioMuse-AI](https://github.com/NeptuneHub/AudioMuse-AI)** alongside your Navidrome server and run an audio analysis scan on your music library.
2. Install the **AudioMuse-AI Navidrome plugin** (`audiomuseai.ndp`) into Navidrome's `plugins/` directory and enable plugins in Navidrome (`ND_PLUGINS_ENABLED=true`).
3. Once enabled, Navidrome automatically routes `getSimilarSongs2.view` requests through AudioMuse-AI's local sonic embeddings.
   *(If you don't run AudioMuse-AI, the Radio buttons still work using Navidrome's default similar-songs provider such as Last.fm.)*

### Using Radio & Artist Cooldown in the Widget
- **Now Playing `Radio`**: Tap **Radio** on the left transport bar to keep the current track playing and build a 30-track sonically matched upcoming queue.
- **Artist / Album / Track Radio**: Open the **Search** tab, search for any artist, album, or song, and tap **Artist Radio**, **Album Radio**, or the **Radio** icon on any track.
- **Infinite Radio (`∞ Radio`)**: Activates automatically when you launch a radio mix (tap the `∞ Radio` pill in the top bar to toggle it off). Whenever playback reaches the last 3 tracks, the widget silently appends 15 fresh sonically similar tracks.
- **5-Song Artist Cooldown (`Min Artist Gap`)**: Set **Min Artist Gap (Songs)** (`0–10`, default `5`) in iCUE's widget settings panel. Radio mixes, Infinite Radio appends, loaded Playlists/Smart Playlists, and Shuffle automatically space tracks so the same artist won't repeat within your chosen gap.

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

## Changelog
See [CHANGELOG.md](CHANGELOG.md) for the full release history.

## License
MIT License — see [LICENSE](LICENSE).
