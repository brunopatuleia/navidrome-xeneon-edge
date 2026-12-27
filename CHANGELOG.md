# Changelog

All notable changes to **Navidrome Edge** are documented here.

## [v2.13.1] — 2026-12-27
### Changed
- **Now Playing Panel Rework**: Larger album cover (`min(100%, 400px)` on XL), moved `PLAYING` badge cleanly onto the top-left of the cover art, and reordered metadata into **`[flag] Band` → `[year] Album` → `Track` → `Genres`** for tighter balance and less empty space.

## [v2.13.0] — 2026-12-27
### Added
- **Built-In Windows Auto-Update Check**: `NavidromeEdge.exe` automatically checks GitHub Releases on startup (zero API rate limits) and adds **Check for Updates...** to the system tray menu. When a new version is available, a subtle **`↑ vX.Y.Z`** pill appears in the top bar—tap it to download and silently upgrade in place.

## [v2.12.0] — 2026-12-27
### Added
- **Clickable Country Flag → Artists by Country**: Tap the artist's country flag on Now Playing to browse all artists from that country in your Navidrome library (with 1-tap **Artist Radio** or click to open their catalog, plus progressive library scanning cached locally).

## [v2.11.2] — 2026-12-27
### Fixed
- **Critical Runtime Fix (`normalizeArtist`)**: Defined the missing `normalizeArtist()` helper that threw an exception inside `renderNowPlaying()`, which was breaking artist country flags, the `Links` tab, `Lyrics`/`Related` loading, `Daily Mixes` artist seeding, and Now Playing stars/codec/queue highlight updates.

## [v2.11.1] — 2026-12-27
### Added
- **Random Albums in Library**: Added a **`Random`** chip to the **Library** tab (`getAlbumList2.view?type=random&size=36`)—tap **Random** again anytime to roll a fresh set of 36 random albums.
### Fixed
- **Artist Country Flag**: Deduplicated TheAudioDB lookup into a single request (preventing concurrent 429 rate-limit misses) so artist country flags load reliably right before the artist name.

## [v2.11.0] — 2026-12-27
### Changed
- **Unified Artist `Links` Tab**: Consolidated artist links into a single clean **`Links`** tab (`Lyrics | Visualizer | Related | Links`) displaying crisp clickable cards for **Wikipedia**, **Encyclopaedia Metallum (Metal Archives)**, **Official Band Website**, **Bandcamp**, **Last.fm**, and **MusicBrainz** whenever entries exist for the playing artist (with band logo, photo, and short bio).

## [v2.10.0] — 2026-12-27
### Added
- **Dynamic `Wiki` & `Metallum` Artist Info Tabs**: Added two smart tabs to the right panel (`Lyrics | Visualizer | Related | Wiki | Metallum`) that automatically appear whenever the playing artist has an entry:
  - **`Wiki`**: Displays the artist's Wikipedia thumbnail, short description, bio summary, and an **Open on Wikipedia** button.
  - **`Metallum`**: Displays the band's **Encyclopaedia Metallum (Metal Archives)** profile—including band logo, photo, country, location, status, formed year, genre, lyrical themes, label, years active, and **Open on Metal Archives** button (full profile in Windows Desktop Mode via native bridge; Wikidata `P1952` link fallback in iCUE Widget Mode).
- **Embedded Country Tag Priority**: Prefers embedded Navidrome `ARTISTCOUNTRY_CODE` / `ARTISTCOUNTRY` tags when available, falling back to TheAudioDB + FlagCDN.

## [v2.9.7] — 2026-12-27
### Fixed
- **Artist Country Flag**: Switched country lookup from MusicBrainz (which returned `503` to browser User-Agents) to **TheAudioDB** (`www.theaudiodb.com`, `Access-Control-Allow-Origin: *`) + FlagCDN so artist country flags load reliably in both Windows Desktop Mode and Corsair iCUE.

## [v2.9.6] — 2026-12-27
### Changed
- **Artist Country Flag**: Moved the artist's country of origin right before the artist name as a crisp color flag image (`flagcdn.com`, since Windows doesn't render Unicode flag emojis in color) with the country name on hover.

## [v2.9.5] — 2026-12-27
### Added
- **Clickable Genre Chips**: Displays the playing track's genres right below the album name on Now Playing; tap any genre chip to browse up to 50 matching Navidrome tracks (`getSongsByGenre.view`) and launch a **Play Genre** mix spaced by your 5-song artist cooldown.
- **Artist Country of Origin**: Shows the playing artist's country flag & name (e.g. `🇸🇪 Sweden`) next to the release year via MusicBrainz (cached locally in `localStorage` so each artist is only looked up once).

## [v2.9.4] — 2026-12-27
### Added
- **On-Screen Window Controls (`—` `□` `×`)**: Added touch-friendly Minimize, Fullscreen/Windowed toggle, and Close buttons to the top bar when running in Windows Desktop Mode (automatically hidden in Corsair iCUE Widget Mode).
- **Windows Installer (`NavidromeEdge-Setup_v2.9.4.exe`)**: Added a proper Inno Setup installer (`desktop/installer.iss`) that installs to `%LocalAppData%\Programs\Navidrome Edge` without admin prompts, adds Start Menu & Installed Apps entries with clean Uninstall, and offers optional Desktop shortcut and Start with Windows checkboxes.

## [v2.9.3] — 2026-12-27
### Added
- **Normal Windows App Experience (`NavidromeEdge_v2.9.3.exe`)**:
  - Appears on the Windows **Taskbar** and **`Alt+Tab`** switcher with a custom **Navidrome Edge vinyl/equalizer icon** (`desktop/app.ico`).
  - Toggle between **Borderless Fullscreen** and **Windowed Mode** anytime via **`F11`** or the system tray menu.
  - Added **Minimize / Restore** and **Start with Windows** toggle to the system tray menu.
### Fixed
- Hid the white horizontal scrollbar beneath the visualizer preset bar for a cleaner look in WebView2 / Chromium.

## [v2.9.2] — 2026-12-26
### Fixed
- **Windows Desktop Mode (`NavidromeEdge.exe`)**:
  - Switched virtual host origin from `https://navidrome.edge` to `http://navidrome.edge` so local `http://` LAN Navidrome servers connect without Chromium mixed-content blocking (while still supporting `https://` servers).
  - Enabled Win32 `PerMonitorV2` DPI awareness so the borderless window snaps cleanly to the exact physical `2560×720` XENEON EDGE bounds.
  - Updated the XL 3-column media query to also trigger on ultra-wide `>= 3:1` displays under Windows 125%–175% DPI scaling.

## [v2.9.1] — 2026-12-26
### Added
- **Experimental Portrait Mode (`720×2560`)**: Added responsive `@media (orientation: portrait)` CSS that stacks Now Playing, Queue/Playlists/Library/Search, and Lyrics/Visualizer/Related vertically on portrait displays *(untested on physical portrait hardware)*.
- Updated README hero screenshot to showcase the Real Audio Waveform seek bar, Natural Queue Order, Library tab, and Winamp Osc visualizer.

## [v2.9.0] — 2026-12-26
### Added
- **Windows Desktop Mode (`NavidromeEdge.exe`)**: Added a native borderless fullscreen Windows WebView2 app (`desktop/`) built automatically via GitHub Actions on every release—auto-detects your `2560×720` XENEON EDGE display, runs at full 60fps with zero title bar or taskbar, includes a system tray menu (**Display selector**, **Always on Top**, **Reload**, **Exit**), and never interrupts playback when switching iCUE modes.
- **In-App Theme Color & Settings**: Added 8 one-tap theme color swatches + custom color picker, **Min Artist Gap**, and **Crossfade (sec)** directly inside the Navidrome settings modal (works in both iCUE Widget Mode and Windows Desktop Mode with live waveform/accent preview).

## [v2.8.0] — 2026-12-26
### Added
- **Real Audio Waveform Seek Bar**: Replaced the flat progress bar with a mirrored Symfonium/Plexamp-style audio waveform seek bar decoded directly from the playing track (via lightweight 64kbps transcoded stream + Web Audio `decodeAudioData`, with instant organic fallback and 50-track in-memory cache). Tap or drag anywhere along the waveform to seek.

## [v2.7.0] — 2026-12-26
### Added
- **Library Tab**: Added a dedicated **Library** tab alongside **Queue**, **Playlists**, and **Search** with 5 touch-friendly sections:
  - **Daily Mixes**: 3 daily-rotating AudioMuse-AI sonic mixes seeded from your favorites and recent/frequent listens, plus **Favorites Mix**, **Top Rated Mix**, and **Discovery Radio**—all honoring your 5-song artist cooldown.
  - **Recently Added**: Browse your newest Navidrome albums.
  - **Recently Played**: Jump back into albums you listened to recently.
  - **Most Played**: Your most-spun albums.
  - **Favorites**: Favorite albums and tracks with a 1-tap **Play Favorites** button.
- **In-Place Album Drill-Down**: Tapping any album in Library opens its full tracklist with `← Back`, **Play Album**, and **Album Radio**.

## [v2.6.2] — 2026-12-26
### Changed
- **Natural Queue Order (`1 → N`)**: Queue tracks stay in their natural order so upcoming tracks sit directly below the playing track and you can scroll up to view previous tracks.
- **Smart Auto-Scroll**: Automatically scrolls the playing track to the top on track change and when opening Queue, while preserving scroll position when rating, favoriting, or reordering.
- **Drag & Drop**: Allowed dropping reordered tracks directly above or below the currently playing track.

## [v2.6.1] — 2026-12-26
### Fixed
- Fixed a bug where clicking **Lyrics**, **Visualizer**, or **Related** in the 3rd XL panel cleared `state.activeTab`, freezing Queue highlight and star/heart UI updates until clicking the Queue tab again.
- Synced live star/heart updates with album drill-down tracklists.

## [v2.6.0] — 2026-12-25
### Added
- **Dual-Deck Crossfade (`0–8s`, default `3s`)**: Equal-power crossfade between tracks routed into the shared Web Audio visualizer.
- **Tap Artist / Album Quick-Jump**: Tap the Artist or Album on Now Playing to jump straight to their catalog or album tracklist.

## [v2.5.0] — 2026-12-25
### Added
- **Related Tracks Tab**: Added a **Related** tab beside **Lyrics** and **Visualizer** in `XL` mode showing 25 AudioMuse-AI similar tracks for the playing song with 1-tap play or `+` queue next.

## [v2.4.0] — 2026-12-25
### Changed
- Anchored synced lyrics scrolling so **3 past lines** stay visible above the active line, followed by upcoming lines below.

## [v2.3.x] — 2026-12-25
### Added
- **10 Winamp / MilkDrop Visualizers**: `Winamp` (authentic 20-band `viscolor.txt` LED analyzer with CRT dot grid and gravity-falling peak caps), `Winamp Osc`, `Fire`, `Bars`, `Mirror`, `Wave`, `Radial`, `MilkDrop`, `Matrix`, and `Starfield`.
- Transparent monochrome custom iCUE selector icon (`resources/icon.svg`).
- Removed the redundant mini visualizer from the Now Playing panel; Artist/Track Radio now starts with the picked song or artist.

## [v2.2.0] — 2026-12-25
### Added
- **XL 3-Column Layout**: Dedicated 3rd panel for **Synced Lyrics** (`getLyricsBySongId.view` + `lrclib.net` fallback, tap-to-seek) and **Real-Time Web Audio Visualizer**, collapsing cleanly into a `Lyrics` tab on `L`/`M` sizes.

## [v2.1.0] — 2026-12-25
### Added
- **AudioMuse-AI Sonic Radio (`∞ Radio`)**: Now Playing Radio, Search Artist/Album/Track Radio, and Infinite Radio auto-append.
- **5-Song Artist Cooldown (`Min Artist Gap`)**: Greedy artist-spacing algorithm across Radio, Infinite Radio, Playlists, and Shuffle.
- **Exact Playback Resume**: Saves queue, track, and exact seek position across iCUE Widget ↔ Desktop mode switches.

## [v2.0.0] — 2026-12-25
### Added
- Direct Navidrome Subsonic `<audio>` streaming (`stream.view`) with salted MD5 auth and automatic scrobbling (`scrobble.view`), independent of browser/SMTC conflicts.
- Playlists tab, Search tab, drag-to-reorder Queue (`savePlayQueue.view`), 1–5★ ratings, ♥ favorites, and Sleep Timer (`15m–2h` with 30s volume fade + Pause at End of Track).
