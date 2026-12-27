/* Navidrome Edge v2.1 - Direct Navidrome Player + AudioMuse-AI Radio + Artist Cooldown + Exact Resume */
(function () {
  "use strict";

  var STORAGE_KEY = "navidrome_edge_v2";
  var PLAYBACK_KEY = "navidrome_edge_playback_v2";

  var config = {
    navidromeUrl: "http://localhost:4533",
    navidromeUser: "",
    navidromePass: "",
    accentColor: "#38bdf8",
    bgOpacity: 94,
    volume: 100,
    fadeOnSleep: true,
    minArtistGap: 5,
    crossfadeSec: 3,
    vizPreset: "winamp"
  };

  // Dual-deck audio engine for smooth crossfade
  var deckA = new Audio();
  var deckB = new Audio();
  deckA.crossOrigin = "anonymous";
  deckB.crossOrigin = "anonymous";
  deckA.preload = "auto";
  deckB.preload = "auto";
  var audio = deckA;
  var standbyAudio = deckB;

  var state = {
    ndConnected: false,
    ndError: "",
    queue: [],
    currentIndex: -1,
    isPlaying: false,
    shuffle: false,
    repeat: "none", // 'none' | 'all' | 'one'
    preMuteVol: 80,
    showRemaining: false,
    isScrubbing: false,
    scrobbledCurrent: false,
    // Resume across iCUE Widget <-> Desktop mode switches
    pendingResumeSeekSec: 0,
    restoredFromSnapshot: false,
    lastPlaybackSaveAt: 0,
    // Radio & Artist Cooldown
    infiniteRadio: false,
    radioFetching: false,
    recentArtists: [], // sliding window of normalized artist names
    // Library tabs
    activeTab: "queue", // 'queue' | 'playlists' | 'library' | 'search' | 'lyrics'
    playlists: [],
    librarySection: "mixes", // 'mixes' | 'newest' | 'recent' | 'frequent' | 'random' | 'favorites'
    libNewest: [],
    libRecent: [],
    libFrequent: [],
    libRandom: [],
    libStarredAlbums: [],
    libStarredSongs: [],
    libLoaded: {},
    searchArtists: [],
    searchAlbums: [],
    searchSongs: [],
    drillAlbum: null, // { album: obj, tracks: Song[] }
    drillGenre: null, // { genre: string, tracks: Song[] }
    drillCountry: null, // { code: string, name: string, artists: Artist[], scanning: bool }
    drillReturnTab: "search",
    allArtists: [],
    countryCache: {}, // normalized artist -> { code, name } | false
    countryArtistKey: null,
    currentCountry: null, // { code, name }
    countryScanToken: 0,
    // Crossfade state
    crossfadeTimer: null,
    crossfadeTriggeredForId: null,
    // Sleep timer
    sleepMode: null, // null | 'countdown' | 'eot'
    sleepEndsAt: 0,
    sleepFading: false,
    sleepPreFadeVol: null,
    // Lyrics, Related, Links & Visualizer
    xlMode: "lyrics", // 'lyrics' | 'visualizer' | 'related' | 'links'
    lyricsCache: {}, // songId -> { synced: bool, source: string, lines: [{timeSec, text}] }
    lyricsSongId: null,
    relatedCache: {}, // songId -> Song[]
    relatedSongId: null,
    linksCache: {}, // normalized artist -> { name, thumb, desc, logo, bio, wiki, metallum, website, bandcamp, lastfm, mb, loading }
    linksArtistKey: null,
    activeLyricIdx: -1,
    lastLyricScrollAt: 0,
    audioCtx: null,
    analyser: null,
    fftData: null,
    timeData: null,
    vizPeaks: [],
    vizPeakVel: [],
    vizPhase: 0,
    vizLastFrameAt: 0,
    matrixDrops: [],
    stars: [],
    // Real audio waveform seek bar
    waveformCache: {}, // songId -> Float32Array(128)
    waveformSongId: null,
    waveformAbort: null,
    waveformProgress: 0
  };

  function $(id) {
    return document.getElementById(id);
  }

  var els = {
    ambientBg: $("ambient-bg"),
    coverImg: $("cover-img"),
    coverPlaceholder: $("cover-placeholder"),
    codecBadge: $("codec-badge"),
    statePill: $("state-pill"),
    yearChip: $("year-chip"),
    artistFlag: $("artist-flag"),
    songTitle: $("song-title"),
    songArtist: $("song-artist"),
    songAlbum: $("song-album"),
    genreChips: $("genre-chips"),
    btnFav: $("btn-fav"),
    btnClearStar: $("btn-clear-star"),
    timeElapsed: $("time-elapsed"),
    progressSlider: $("progress-slider"),
    waveformCanvas: $("waveform-canvas"),
    btnTimeTotal: $("btn-time-total"),
    btnShuffle: $("btn-shuffle"),
    btnPrev: $("btn-prev"),
    btnPlay: $("btn-play"),
    icoPlay: $("ico-play"),
    icoPause: $("ico-pause"),
    btnNext: $("btn-next"),
    btnRepeat: $("btn-repeat"),
    repOne: $("rep-one"),
    btnRadio: $("btn-radio"),
    btnSleep: $("btn-sleep"),
    sleepLabel: $("sleep-label"),
    queueBadge: $("queue-badge"),
    playlistsBadge: $("playlists-badge"),
    btnInfRadio: $("btn-inf-radio"),
    btnNdStatus: $("btn-nd-status"),
    ndDot: $("nd-dot"),
    ndStatusText: $("nd-status-text"),
    btnRefresh: $("btn-refresh"),
    librarySubbar: $("library-subbar"),
    searchSubbar: $("search-subbar"),
    searchInput: $("search-input"),
    btnSearchClear: $("btn-search-clear"),
    trackViewport: $("track-viewport"),
    trackList: $("track-list"),
    cardGrid: $("card-grid"),
    lyricsTabView: $("lyrics-tab-view"),
    xlLyricsView: $("xl-lyrics-view"),
    xlVizView: $("xl-viz-view"),
    xlRelatedView: $("xl-related-view"),
    xlLinksView: $("xl-links-view"),
    vizXlCanvas: $("viz-xl-canvas"),
    lyricsSourceBadge: $("lyrics-source-badge"),
    sleepModal: $("sleep-modal"),
    sleepBanner: $("sleep-banner"),
    sleepBigTime: $("sleep-big-time"),
    btnSleepPlus10: $("btn-sleep-plus10"),
    btnSleepStop: $("btn-sleep-stop"),
    btnSleepEot: $("btn-sleep-eot"),
    chkSleepFade: $("chk-sleep-fade"),
    ndModal: $("nd-modal"),
    ndForm: $("nd-form"),
    inpNdUrl: $("inp-nd-url"),
    inpNdUser: $("inp-nd-user"),
    inpNdPass: $("inp-nd-pass"),
    inpArtistGap: $("inp-artist-gap"),
    inpCrossfade: $("inp-crossfade"),
    inpAccent: $("inp-accent"),
    ndErrMsg: $("nd-err-msg"),
    toast: $("toast")
  };

  var starBtns = Array.prototype.slice.call(document.querySelectorAll(".stars-strip .star-btn"));
  var tabBtns = Array.prototype.slice.call(document.querySelectorAll(".right-panel .tab-group .tab-btn"));
  var libChipBtns = Array.prototype.slice.call(document.querySelectorAll(".lib-chip"));
  var xlModeBtns = Array.prototype.slice.call(document.querySelectorAll(".xl-mode-btn"));
  var vizChipBtns = Array.prototype.slice.call(document.querySelectorAll(".viz-chip"));
  var VIZ_ORDER = ["winamp", "winamp-osc", "fire", "bars", "mirror", "wave", "radial", "milkdrop", "matrix", "starfield"];
  // Authentic Winamp 2.x viscolor.txt 16-step palette (bottom green -> yellow -> orange -> top red)
  var WINAMP_PALETTE = [
    "#18ce29", "#24db24", "#39e61e", "#52ef18",
    "#6ff512", "#90f90d", "#b4fa08", "#d8f505",
    "#f2e202", "#ffc500", "#ffa400", "#ff8200",
    "#ff5f00", "#f73b00", "#e61d00", "#cc0000"
  ];

  // ---------------- PURE-JS MD5 ----------------
  function md5(str) {
    function cmn(q, a, b, x, s, t) {
      a = (((a + q) | 0) + ((x + t) | 0)) | 0;
      return (((a << s) | (a >>> (32 - s))) + b) | 0;
    }
    function ff(a, b, c, d, x, s, t) { return cmn((b & c) | (~b & d), a, b, x, s, t); }
    function gg(a, b, c, d, x, s, t) { return cmn((b & d) | (c & ~d), a, b, x, s, t); }
    function hh(a, b, c, d, x, s, t) { return cmn(b ^ c ^ d, a, b, x, s, t); }
    function ii(a, b, c, d, x, s, t) { return cmn(c ^ (b | ~d), a, b, x, s, t); }

    var bytes = new TextEncoder().encode(str);
    var n = bytes.length;
    var wordsLen = (((n + 8) >>> 6) + 1) * 16;
    var words = new Int32Array(wordsLen);
    for (var i = 0; i < n; i++) words[i >> 2] |= bytes[i] << ((i % 4) * 8);
    words[n >> 2] |= 0x80 << ((n % 4) * 8);
    words[wordsLen - 2] = n * 8;

    var a = 1732584193, b = -271733879, c = -1732584194, d = 271733878;
    for (var k = 0; k < wordsLen; k += 16) {
      var oa = a, ob = b, oc = c, od = d;
      a = ff(a, b, c, d, words[k + 0], 7, -680876936);
      d = ff(d, a, b, c, words[k + 1], 12, -389564586);
      c = ff(c, d, a, b, words[k + 2], 17, 606105819);
      b = ff(b, c, d, a, words[k + 3], 22, -1044525330);
      a = ff(a, b, c, d, words[k + 4], 7, -176418897);
      d = ff(d, a, b, c, words[k + 5], 12, 1200080426);
      c = ff(c, d, a, b, words[k + 6], 17, -1473231341);
      b = ff(b, c, d, a, words[k + 7], 22, -45705983);
      a = ff(a, b, c, d, words[k + 8], 7, 1770035416);
      d = ff(d, a, b, c, words[k + 9], 12, -1958414417);
      c = ff(c, d, a, b, words[k + 10], 17, -42063);
      b = ff(b, c, d, a, words[k + 11], 22, -1990404162);
      a = ff(a, b, c, d, words[k + 12], 7, 1804603682);
      d = ff(d, a, b, c, words[k + 13], 12, -40341101);
      c = ff(c, d, a, b, words[k + 14], 17, -1502002290);
      b = ff(b, c, d, a, words[k + 15], 22, 1236535329);

      a = gg(a, b, c, d, words[k + 1], 5, -165796510);
      d = gg(d, a, b, c, words[k + 6], 9, -1069501632);
      c = gg(c, d, a, b, words[k + 11], 14, 643717713);
      b = gg(b, c, d, a, words[k + 0], 20, -373897302);
      a = gg(a, b, c, d, words[k + 5], 5, -701558691);
      d = gg(d, a, b, c, words[k + 10], 9, 38016083);
      c = gg(c, d, a, b, words[k + 15], 14, -660478335);
      b = gg(b, c, d, a, words[k + 4], 20, -405537848);
      a = gg(a, b, c, d, words[k + 9], 5, 568446438);
      d = gg(d, a, b, c, words[k + 14], 9, -1019803690);
      c = gg(c, d, a, b, words[k + 3], 14, -187363961);
      b = gg(b, c, d, a, words[k + 8], 20, 1163531501);
      a = gg(a, b, c, d, words[k + 13], 5, -1444681467);
      d = gg(d, a, b, c, words[k + 2], 9, -51403784);
      c = gg(c, d, a, b, words[k + 7], 14, 1735328473);
      b = gg(b, c, d, a, words[k + 12], 20, -1926607734);

      a = hh(a, b, c, d, words[k + 5], 4, -378558);
      d = hh(d, a, b, c, words[k + 8], 11, -2022574463);
      c = hh(c, d, a, b, words[k + 11], 16, 1839030562);
      b = hh(b, c, d, a, words[k + 14], 23, -35309556);
      a = hh(a, b, c, d, words[k + 1], 4, -1530992060);
      d = hh(d, a, b, c, words[k + 4], 11, 1272893353);
      c = hh(c, d, a, b, words[k + 7], 16, -155497632);
      b = hh(b, c, d, a, words[k + 10], 23, -1094730640);
      a = hh(a, b, c, d, words[k + 13], 4, 681279174);
      d = hh(d, a, b, c, words[k + 0], 11, -358537222);
      c = hh(c, d, a, b, words[k + 3], 16, -722521979);
      b = hh(b, c, d, a, words[k + 6], 23, 76029189);
      a = hh(a, b, c, d, words[k + 9], 4, -640364487);
      d = hh(d, a, b, c, words[k + 12], 11, -421815835);
      c = hh(c, d, a, b, words[k + 15], 16, 530742520);
      b = hh(b, c, d, a, words[k + 2], 23, -995338651);

      a = ii(a, b, c, d, words[k + 0], 6, -198630844);
      d = ii(d, a, b, c, words[k + 7], 10, 1126891415);
      c = ii(c, d, a, b, words[k + 14], 15, -1416354905);
      b = ii(b, c, d, a, words[k + 5], 21, -57434055);
      a = ii(a, b, c, d, words[k + 12], 6, 1700485571);
      d = ii(d, a, b, c, words[k + 3], 10, -1894986606);
      c = ii(c, d, a, b, words[k + 10], 15, -1051523);
      b = ii(b, c, d, a, words[k + 1], 21, -2054922799);
      a = ii(a, b, c, d, words[k + 8], 6, 1873313359);
      d = ii(d, a, b, c, words[k + 15], 10, -30611744);
      c = ii(c, d, a, b, words[k + 6], 15, -1560198380);
      b = ii(b, c, d, a, words[k + 13], 21, 1309151649);
      a = ii(a, b, c, d, words[k + 4], 6, -145523070);
      d = ii(d, a, b, c, words[k + 11], 10, -1120210379);
      c = ii(c, d, a, b, words[k + 2], 15, 718787259);
      b = ii(b, c, d, a, words[k + 9], 21, -343485551);

      a = (a + oa) | 0; b = (b + ob) | 0; c = (c + oc) | 0; d = (d + od) | 0;
    }
    var out = "";
    var arr = [a, b, c, d];
    for (var j = 0; j < 4; j++) {
      for (var shift = 0; shift < 32; shift += 8) {
        out += ((arr[j] >>> shift) & 0xff).toString(16).padStart(2, "0");
      }
    }
    return out;
  }

  // ---------------- STORAGE & EXACT PLAYBACK RESUME ----------------
  function loadLocal() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("navidrome_edge_widget_v1");
      if (raw) Object.assign(config, JSON.parse(raw));
    } catch (e) {}
  }

  function saveLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); } catch (e) {}
  }

  function trimTrackForStorage(t) {
    return {
      id: t.id,
      title: t.title,
      artist: t.artist,
      album: t.album,
      albumId: t.albumId,
      artistId: t.artistId,
      coverArt: t.coverArt,
      duration: t.duration,
      year: t.year,
      suffix: t.suffix,
      bitRate: t.bitRate,
      userRating: t.userRating,
      starred: t.starred
    };
  }

  function savePlaybackSnapshot(force) {
    var now = Date.now();
    if (!force && now - state.lastPlaybackSaveAt < 1800) return;
    state.lastPlaybackSaveAt = now;
    try {
      var snap = {
        queue: state.queue.slice(0, 120).map(trimTrackForStorage),
        currentIndex: state.currentIndex,
        positionSec: isFinite(audio.currentTime) ? audio.currentTime : 0,
        wasPlaying: state.isPlaying,
        shuffle: state.shuffle,
        repeat: state.repeat,
        infiniteRadio: state.infiniteRadio,
        savedAt: now
      };
      localStorage.setItem(PLAYBACK_KEY, JSON.stringify(snap));
    } catch (e) {}
  }

  function restorePlaybackSnapshot() {
    try {
      var raw = localStorage.getItem(PLAYBACK_KEY);
      if (!raw) return false;
      var snap = JSON.parse(raw);
      if (!snap || !Array.isArray(snap.queue) || snap.queue.length === 0) return false;
      state.queue = snap.queue;
      state.currentIndex = Math.max(0, Math.min(snap.queue.length - 1, Number(snap.currentIndex) || 0));
      state.shuffle = Boolean(snap.shuffle);
      state.repeat = snap.repeat || "none";
      state.infiniteRadio = Boolean(snap.infiniteRadio);
      state.restoredFromSnapshot = true;

      var pos = Math.max(0, Number(snap.positionSec) || 0);
      // Auto-resume only if snapshot was saved within the last 2 hours
      var fresh = snap.savedAt && (Date.now() - snap.savedAt) < (2 * 60 * 60 * 1000);
      var shouldAutoplay = Boolean(snap.wasPlaying && fresh);
      els.queueBadge.textContent = String(state.queue.length);
      updateRadioPills();
      playTrackAt(state.currentIndex, shouldAutoplay, pos);
      return true;
    } catch (e) {
      return false;
    }
  }

  // ---------------- HELPERS & ARTIST COOLDOWN ENGINE ----------------
  var toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 2400);
  }

  function formatSec(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var s = Math.floor(sec);
    var m = Math.floor(s / 60);
    return m + ":" + String(s % 60).padStart(2, "0");
  }

  function escapeHtml(s) {
    return String(s || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function applyTheme() {
    document.documentElement.style.setProperty("--accent", config.accentColor || "#38bdf8");
    document.documentElement.style.setProperty("--bg-opacity", (Number(config.bgOpacity) || 94) + "%");
  }

  function getCurrentSong() {
    if (state.currentIndex >= 0 && state.currentIndex < state.queue.length) {
      return state.queue[state.currentIndex];
    }
    return null;
  }

  function normalizeArtist(name) {
    return String(name || "").toLowerCase().replace(/^the\s+/, "").replace(/\s+/g, " ").trim();
  }

  function normArtist(song) {
    var raw = (song && (song.artist || song.albumArtist)) || "";
    return normalizeArtist(raw);
  }

  function recordPlayedArtist(song) {
    var a = normArtist(song);
    if (!a) return;
    state.recentArtists.push(a);
    if (state.recentArtists.length > 15) state.recentArtists.shift();
  }

  /**
   * Schedules tracks so no artist repeats within `minGap` songs.
   * Deduplicates by track ID and excludes `excludeIds`.
   */
  function spreadByArtistGap(candidates, minGap, seedRecentArtists, excludeIds, maxCount) {
    var gap = Math.max(0, Math.min(10, Number(minGap) || 0));
    var seenIds = {};
    if (excludeIds) {
      for (var k in excludeIds) {
        if (Object.prototype.hasOwnProperty.call(excludeIds, k)) seenIds[k] = true;
      }
    }

    var pool = [];
    for (var i = 0; i < (candidates || []).length; i++) {
      var c = candidates[i];
      if (!c || !c.id || seenIds[c.id]) continue;
      seenIds[c.id] = true;
      pool.push(c);
    }

    var windowArtists = (seedRecentArtists || []).slice(-gap);
    var result = [];
    var limit = maxCount || pool.length;

    while (pool.length > 0 && result.length < limit) {
      // Count remaining tracks per artist so high-frequency artists get spaced earliest
      var counts = {};
      for (var cIdx = 0; cIdx < pool.length; cIdx++) {
        var ca = normArtist(pool[cIdx]);
        if (ca) counts[ca] = (counts[ca] || 0) + 1;
      }

      var pickedIdx = -1;
      // Try strict gap first, picking highest-remaining-count eligible artist to prevent end clumping
      for (var activeGap = gap; activeGap >= 0; activeGap--) {
        var blocked = activeGap > 0 ? windowArtists.slice(-activeGap) : [];
        var bestCount = -1;
        for (var j = 0; j < pool.length; j++) {
          var art = normArtist(pool[j]);
          if (!art || blocked.indexOf(art) === -1) {
            var cnt = art ? (counts[art] || 0) : 0;
            if (cnt > bestCount) {
              bestCount = cnt;
              pickedIdx = j;
            }
          }
        }
        if (pickedIdx !== -1) break;
      }

      if (pickedIdx === -1) pickedIdx = 0;
      var chosen = pool.splice(pickedIdx, 1)[0];
      result.push(chosen);
      var chosenArt = normArtist(chosen);
      if (chosenArt) windowArtists.push(chosenArt);
    }

    return result;
  }

  function getTailArtists(count) {
    var out = [];
    var start = Math.max(0, state.queue.length - count);
    for (var i = start; i < state.queue.length; i++) {
      var a = normArtist(state.queue[i]);
      if (a) out.push(a);
    }
    return out;
  }

  // ---------------- SUBSONIC / NAVIDROME API ----------------
  function buildSubsonicUrl(endpoint, params) {
    var base = (config.navidromeUrl || "http://localhost:4533").replace(/\/+$/, "");
    var salt = Math.random().toString(36).slice(2, 10);
    var token = md5((config.navidromePass || "") + salt);
    var qs = [
      "u=" + encodeURIComponent(config.navidromeUser || ""),
      "t=" + encodeURIComponent(token),
      "s=" + encodeURIComponent(salt),
      "v=1.16.1",
      "c=NavidromeEdge",
      "f=json"
    ];
    Object.keys(params || {}).forEach(function (k) {
      var v = params[k];
      if (Array.isArray(v)) {
        v.forEach(function (item) {
          qs.push(encodeURIComponent(k) + "=" + encodeURIComponent(item));
        });
      } else if (v !== undefined && v !== null) {
        qs.push(encodeURIComponent(k) + "=" + encodeURIComponent(v));
      }
    });
    return base + "/rest/" + endpoint + "?" + qs.join("&");
  }

  function subsonicCall(endpoint, params) {
    if (!config.navidromeUser || !config.navidromePass) {
      return Promise.reject(new Error("Enter Navidrome login"));
    }
    return fetch(buildSubsonicUrl(endpoint, params))
      .then(function (r) {
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
      })
      .then(function (json) {
        var sr = json && json["subsonic-response"];
        if (!sr || sr.status !== "ok") {
          throw new Error((sr && sr.error && sr.error.message) || "Subsonic error");
        }
        return sr;
      });
  }

  function setNdStatus(ok, label) {
    state.ndConnected = ok;
    els.ndDot.className = "nd-dot" + (ok ? " ok" : (label === "Login" ? "" : " err"));
    els.ndStatusText.textContent = label;
  }

  function connectNavidrome() {
    if (!config.navidromeUser || !config.navidromePass) {
      setNdStatus(false, "Login");
      renderRightView();
      return;
    }
    subsonicCall("ping.view", {})
      .then(function () {
        setNdStatus(true, "Navidrome");
        state.ndError = "";
        return loadInitialQueueAndLibrary();
      })
      .catch(function (err) {
        state.ndError = (err.message || "Connection failed") + " (user: " + (config.navidromeUser || "empty") + ")";
        setNdStatus(false, "ND Error");
        renderRightView();
      });
  }

  function loadInitialQueueAndLibrary() {
    state.libLoaded = {};
    subsonicCall("getPlaylists.view", {})
      .then(function (sr) {
        state.playlists = (sr.playlists && sr.playlists.playlist) || [];
        els.playlistsBadge.textContent = String(state.playlists.length);
        if (state.activeTab === "playlists") renderRightView();
      })
      .catch(function () {});
    if (state.activeTab === "library") ensureLibrarySection(state.librarySection);

    if (state.queue.length === 0 && !state.restoredFromSnapshot) {
      if (restorePlaybackSnapshot()) return;

      subsonicCall("getPlayQueue.view", {})
        .then(function (sr) {
          var pq = sr.playQueue;
          var entries = (pq && pq.entry) || [];
          if (entries.length > 0) {
            state.queue = entries;
            var idx = 0;
            if (pq.current) {
              for (var i = 0; i < entries.length; i++) {
                if (entries[i].id === pq.current) { idx = i; break; }
              }
            }
            state.currentIndex = idx;
            els.queueBadge.textContent = String(state.queue.length);
            renderNowPlaying();
            renderRightView();
          } else {
            switchTab("playlists");
          }
        })
        .catch(function () {
          switchTab("playlists");
        });
    } else {
      renderRightView();
    }
  }

  function saveQueueToServer() {
    if (!state.ndConnected || state.queue.length === 0) return;
    var ids = state.queue.map(function (t) { return t.id; }).filter(Boolean);
    var cur = getCurrentSong();
    var params = { id: ids };
    if (cur && cur.id) params.current = cur.id;
    subsonicCall("savePlayQueue.view", params).catch(function () {});
  }

  // ---------------- AUDIOMUSE-AI / NAVIDROME RADIO ----------------
  function updateRadioPills() {
    els.btnRadio.classList.toggle("active", state.infiniteRadio);
    if (state.infiniteRadio) {
      els.btnInfRadio.hidden = false;
      els.btnInfRadio.classList.remove("off");
    } else {
      els.btnInfRadio.hidden = true;
    }
  }

  function startTrackRadio(seedSong, keepPlayingCurrent) {
    if (!seedSong || !seedSong.id) return;
    showToast("Building AudioMuse Radio from " + seedSong.title + "...");
    subsonicCall("getSimilarSongs2.view", { id: seedSong.id, count: 75 })
      .then(function (sr) {
        var raw = (sr.similarSongs2 && sr.similarSongs2.song) || [];
        var exclude = {};
        exclude[seedSong.id] = true;
        var seedArt = normArtist(seedSong);
        var mixed = spreadByArtistGap(raw, config.minArtistGap, seedArt ? [seedArt] : [], exclude, 30);
        state.infiniteRadio = true;
        updateRadioPills();

        if (keepPlayingCurrent && getCurrentSong() && getCurrentSong().id === seedSong.id) {
          state.queue = [seedSong].concat(mixed);
          state.currentIndex = 0;
          els.queueBadge.textContent = String(state.queue.length);
          switchTab("queue");
          renderNowPlaying();
          saveQueueToServer();
          savePlaybackSnapshot(true);
          showToast("Radio ready: " + mixed.length + " tracks (" + config.minArtistGap + "-song artist gap)");
        } else {
          loadTracksAndPlay([seedSong].concat(mixed), "Radio: " + seedSong.title, true);
        }
      })
      .catch(function (e) {
        showToast("Radio failed: " + e.message);
      });
  }

  function startArtistRadio(artistObj) {
    if (!artistObj || !artistObj.id) return;
    showToast("Building AudioMuse Artist Radio: " + artistObj.name + "...");
    var pickedNorm = normArtist({ artist: artistObj.name });

    Promise.all([
      subsonicCall("getTopSongs.view", { artist: artistObj.name, count: 10 })
        .then(function (r) { return (r.topSongs && r.topSongs.song) || []; })
        .catch(function () { return []; }),
      subsonicCall("getSimilarSongs2.view", { id: artistObj.id, count: 75 })
        .then(function (r) { return (r.similarSongs2 && r.similarSongs2.song) || []; })
    ])
      .then(function (results) {
        var topSongs = results[0];
        var raw = results[1];

        // Always open Artist Radio with a track by the picked artist!
        var lead = null;
        if (topSongs.length > 0) {
          lead = topSongs[Math.floor(Math.random() * Math.min(5, topSongs.length))];
        } else {
          for (var i = 0; i < raw.length; i++) {
            if (normArtist(raw[i]) === pickedNorm) { lead = raw[i]; break; }
          }
        }

        var exclude = {};
        var seedRecent = [];
        if (lead && lead.id) {
          exclude[lead.id] = true;
          seedRecent.push(normArtist(lead));
        }

        var mixed = spreadByArtistGap(raw, config.minArtistGap, seedRecent, exclude, lead ? 29 : 30);
        var finalQueue = lead ? [lead].concat(mixed) : mixed;
        if (finalQueue.length === 0) {
          showToast("No similar tracks found for " + artistObj.name);
          return;
        }
        state.infiniteRadio = true;
        updateRadioPills();
        loadTracksAndPlay(finalQueue, "Artist Radio: " + artistObj.name, true);
      })
      .catch(function (e) {
        showToast("Artist Radio failed: " + e.message);
      });
  }

  function startAlbumRadio(albumObj) {
    if (!albumObj || !albumObj.id) return;
    showToast("Building AudioMuse Album Radio: " + albumObj.name + "...");
    subsonicCall("getAlbum.view", { id: albumObj.id })
      .then(function (sr) {
        var albTracks = (sr.album && sr.album.song) || [];
        if (albTracks.length === 0) throw new Error("Album has no tracks");
        // Pick up to 3 representative tracks from the album to blend sonic embeddings
        var seeds = [albTracks[0]];
        if (albTracks.length >= 3) seeds.push(albTracks[Math.floor(albTracks.length / 2)]);
        if (albTracks.length >= 5) seeds.push(albTracks[albTracks.length - 1]);

        return Promise.all(seeds.map(function (s) {
          return subsonicCall("getSimilarSongs2.view", { id: s.id, count: 35 })
            .then(function (r) { return (r.similarSongs2 && r.similarSongs2.song) || []; })
            .catch(function () { return []; });
        })).then(function (lists) {
          // Interleave candidates from all seed tracks
          var merged = [];
          var maxLen = Math.max.apply(null, lists.map(function (l) { return l.length; }));
          for (var i = 0; i < maxLen; i++) {
            for (var j = 0; j < lists.length; j++) {
              if (lists[j][i]) merged.push(lists[j][i]);
            }
          }
          var lead = albTracks[0];
          var exclude = {};
          exclude[lead.id] = true;
          var mixed = spreadByArtistGap(merged, config.minArtistGap, [normArtist(lead)], exclude, 30);
          state.infiniteRadio = true;
          updateRadioPills();
          loadTracksAndPlay([lead].concat(mixed), "Album Radio: " + albumObj.name, true);
        });
      })
      .catch(function (e) {
        showToast("Album Radio failed: " + e.message);
      });
  }

  function maybeAppendInfiniteRadio() {
    if (!state.infiniteRadio || state.radioFetching || !state.ndConnected) return;
    var remaining = state.queue.length - 1 - state.currentIndex;
    if (remaining > 3 || state.queue.length === 0) return;

    var seed = state.queue[state.queue.length - 1] || getCurrentSong();
    if (!seed || !seed.id) return;

    state.radioFetching = true;
    subsonicCall("getSimilarSongs2.view", { id: seed.id, count: 50 })
      .then(function (sr) {
        var raw = (sr.similarSongs2 && sr.similarSongs2.song) || [];
        var existingIds = {};
        state.queue.forEach(function (t) { existingIds[t.id] = true; });
        var tailArts = getTailArtists(config.minArtistGap);
        var fresh = spreadByArtistGap(raw, config.minArtistGap, tailArts, existingIds, 15);
        if (fresh.length > 0) {
          state.queue = state.queue.concat(fresh);
          els.queueBadge.textContent = String(state.queue.length);
          if (state.activeTab === "queue") renderRightView();
          saveQueueToServer();
          savePlaybackSnapshot(true);
        }
      })
      .catch(function () {})
      .finally(function () {
        state.radioFetching = false;
      });
  }

  // ---------------- DIRECT AUDIO PLAYBACK ENGINE (DUAL-DECK CROSSFADE) ----------------
  function cancelCrossfade() {
    if (state.crossfadeTimer) {
      clearInterval(state.crossfadeTimer);
      state.crossfadeTimer = null;
    }
    try {
      standbyAudio.pause();
      standbyAudio.currentTime = 0;
      standbyAudio.volume = (config.volume || 100) / 100;
    } catch (e) {}
  }

  function setVolume(volPercent, save) {
    var v = Math.max(0, Math.min(100, Math.round(Number(volPercent) || 0)));
    audio.volume = v / 100;
    config.volume = v;
    if (v > 0 && !state.sleepFading) state.preMuteVol = v;
    if (save) saveLocal();
  }

  function computeNextIndex(fromEnded) {
    if (state.queue.length === 0) return -1;
    if (fromEnded && state.repeat === "one") return state.currentIndex;

    if (state.shuffle && state.queue.length > 1) {
      var gap = Math.max(0, Number(config.minArtistGap) || 0);
      var blocked = gap > 0 ? state.recentArtists.slice(-gap) : [];
      var candidates = [];
      for (var i = 0; i < state.queue.length; i++) {
        if (i === state.currentIndex) continue;
        var a = normArtist(state.queue[i]);
        if (!a || blocked.indexOf(a) === -1) candidates.push(i);
      }
      if (candidates.length > 0) {
        return candidates[Math.floor(Math.random() * candidates.length)];
      }
      var rnd;
      do { rnd = Math.floor(Math.random() * state.queue.length); } while (rnd === state.currentIndex);
      return rnd;
    }

    var nextIdx = state.currentIndex + 1;
    if (nextIdx >= state.queue.length) {
      return state.repeat === "all" ? 0 : -1;
    }
    return nextIdx;
  }

  function playTrackAt(index, autoplay, startPositionSec) {
    if (index < 0 || index >= state.queue.length) return;
    cancelCrossfade();
    state.currentIndex = index;
    state.scrobbledCurrent = false;
    state.crossfadeTriggeredForId = null;
    var song = state.queue[index];
    recordPlayedArtist(song);

    var streamUrl = buildSubsonicUrl("stream.view", { id: song.id });
    state.pendingResumeSeekSec = (typeof startPositionSec === "number" && startPositionSec > 0) ? startPositionSec : 0;

    audio.volume = (config.volume || 100) / 100;
    audio.src = streamUrl;
    if (state.pendingResumeSeekSec === 0) audio.currentTime = 0;

    if (autoplay !== false) {
      audio.play().catch(function () {});
      subsonicCall("scrobble.view", { id: song.id, submission: "false" }).catch(function () {});
    }

    renderNowPlaying();
    renderProgressBar();
    loadLyricsForSong(song);
    loadRelatedForSong(song);
    if (state.activeTab === "queue") renderRightView({ scrollToCurrent: true });
    saveQueueToServer();
    savePlaybackSnapshot(true);
    maybeAppendInfiniteRadio();
  }

  function startCrossfadeTo(nextIdx) {
    if (nextIdx < 0 || nextIdx >= state.queue.length) return;
    var cfSec = Math.max(1, Math.min(8, Number(config.crossfadeSec) || 0));
    var outgoing = audio;
    var incoming = standbyAudio;

    // Swap active & standby decks
    audio = incoming;
    standbyAudio = outgoing;

    state.currentIndex = nextIdx;
    state.scrobbledCurrent = false;
    state.crossfadeTriggeredForId = null;
    state.pendingResumeSeekSec = 0;

    var song = state.queue[nextIdx];
    recordPlayedArtist(song);

    var targetVol = (config.volume || 100) / 100;
    incoming.volume = 0;
    incoming.src = buildSubsonicUrl("stream.view", { id: song.id });
    incoming.currentTime = 0;
    incoming.play().catch(function () {});
    subsonicCall("scrobble.view", { id: song.id, submission: "false" }).catch(function () {});

    var startAt = Date.now();
    var durMs = cfSec * 1000;
    var outStartVol = outgoing.volume;

    if (state.crossfadeTimer) clearInterval(state.crossfadeTimer);
    state.crossfadeTimer = setInterval(function () {
      var p = Math.min(1, (Date.now() - startAt) / durMs);
      // Equal-power-like smooth curve
      try {
        incoming.volume = Math.min(1, Math.max(0, targetVol * Math.sin(p * Math.PI * 0.5)));
        outgoing.volume = Math.min(1, Math.max(0, outStartVol * Math.cos(p * Math.PI * 0.5)));
      } catch (e) {}

      if (p >= 1) {
        clearInterval(state.crossfadeTimer);
        state.crossfadeTimer = null;
        try {
          outgoing.pause();
          outgoing.currentTime = 0;
          outgoing.volume = targetVol;
        } catch (e) {}
      }
    }, 50);

    renderNowPlaying();
    renderProgressBar();
    loadLyricsForSong(song);
    loadRelatedForSong(song);
    if (state.activeTab === "queue") renderRightView({ scrollToCurrent: true });
    saveQueueToServer();
    savePlaybackSnapshot(true);
    maybeAppendInfiniteRadio();
  }

  function loadTracksAndPlay(tracks, label, isRadio) {
    if (!tracks || tracks.length === 0) {
      showToast("No tracks found");
      return;
    }
    if (!isRadio) {
      state.infiniteRadio = false;
      updateRadioPills();
    }
    state.queue = tracks.slice();
    els.queueBadge.textContent = String(state.queue.length);
    var startIdx = (!isRadio && state.shuffle) ? Math.floor(Math.random() * state.queue.length) : 0;
    switchTab("queue");
    playTrackAt(startIdx, true, 0);
    if (label) showToast(label);
  }

  function togglePlayPause() {
    var cur = getCurrentSong();
    if (!cur) {
      if (state.queue.length > 0) playTrackAt(0, true, 0);
      else showToast("Pick a playlist or search first");
      return;
    }
    if (!audio.src) {
      playTrackAt(state.currentIndex, true, state.pendingResumeSeekSec);
      return;
    }
    if (audio.paused) {
      audio.play().catch(function () {});
    } else {
      cancelCrossfade();
      audio.pause();
    }
  }

  function playNext(fromEnded) {
    if (state.queue.length === 0) return;

    if (fromEnded && state.sleepMode === "eot") {
      state.sleepMode = null;
      state.sleepEndsAt = 0;
      updateSleepUi();
      cancelCrossfade();
      audio.pause();
      showToast("Sleep timer paused at end of track");
      return;
    }

    if (fromEnded && state.repeat === "one") {
      audio.currentTime = 0;
      audio.play().catch(function () {});
      return;
    }

    var nextIdx = computeNextIndex(fromEnded);
    if (nextIdx === -1) {
      cancelCrossfade();
      audio.pause();
      state.isPlaying = false;
      renderTransport();
      savePlaybackSnapshot(true);
      return;
    }
    playTrackAt(nextIdx, true, 0);
  }

  function playPrev() {
    if (state.queue.length === 0) return;
    if (audio.currentTime > 4) {
      audio.currentTime = 0;
      renderProgressBar();
      savePlaybackSnapshot(true);
      return;
    }
    var prevIdx = state.currentIndex - 1;
    if (prevIdx < 0) prevIdx = state.repeat === "all" ? (state.queue.length - 1) : 0;
    playTrackAt(prevIdx, true, 0);
  }

  function bindDeckListeners(deck) {
    deck.addEventListener("loadedmetadata", function () {
      if (deck !== audio) return;
      if (state.pendingResumeSeekSec > 0 && isFinite(deck.duration) && deck.duration > 1) {
        var target = Math.min(state.pendingResumeSeekSec, Math.max(0, deck.duration - 1));
        state.pendingResumeSeekSec = 0;
        try { deck.currentTime = target; } catch (e) {}
      }
      renderProgressBar();
    });

    deck.addEventListener("play", function () {
      if (deck !== audio) return;
      state.isPlaying = true;
      ensureAudioAnalyser();
      if (state.audioCtx && state.audioCtx.state === "suspended") {
        state.audioCtx.resume().catch(function () {});
      }
      renderTransport();
      savePlaybackSnapshot(true);
    });

    deck.addEventListener("pause", function () {
      if (deck !== audio) return;
      state.isPlaying = false;
      renderTransport();
      savePlaybackSnapshot(true);
    });

    deck.addEventListener("ended", function () {
      if (deck !== audio) return;
      playNext(true);
    });

    deck.addEventListener("timeupdate", function () {
      if (deck !== audio) return;
      if (!state.isScrubbing) renderProgressBar();
      updateActiveLyricLine();
      savePlaybackSnapshot(false);

      var cur = getCurrentSong();
      if (cur && !state.scrobbledCurrent && deck.duration > 10) {
        if (deck.currentTime >= Math.min(240, deck.duration * 0.5)) {
          state.scrobbledCurrent = true;
          subsonicCall("scrobble.view", { id: cur.id, submission: "true" }).catch(function () {});
        }
      }

      // Dual-deck smooth crossfade trigger near end of track
      var cfSec = Number(config.crossfadeSec) || 0;
      if (cur && cfSec > 0 && state.isPlaying && !state.isScrubbing &&
          state.repeat !== "one" && state.sleepMode !== "eot" &&
          state.crossfadeTriggeredForId !== cur.id &&
          isFinite(deck.duration) && deck.duration > (cfSec * 2 + 4)) {
        var remaining = deck.duration - deck.currentTime;
        if (remaining > 0.25 && remaining <= cfSec) {
          var nextIdx = computeNextIndex(true);
          if (nextIdx !== -1 && nextIdx !== state.currentIndex) {
            state.crossfadeTriggeredForId = cur.id;
            startCrossfadeTo(nextIdx);
          }
        }
      }
    });
  }

  bindDeckListeners(deckA);
  bindDeckListeners(deckB);

  // ---------------- REAL-TIME WINAMP-STYLE VISUALIZERS ----------------
  function ensureAudioAnalyser() {
    if (state.analyser) return;
    try {
      var Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      var ctx = new Ctx();
      var srcA = ctx.createMediaElementSource(deckA);
      var srcB = ctx.createMediaElementSource(deckB);
      var analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.78;
      srcA.connect(analyser);
      srcB.connect(analyser);
      analyser.connect(ctx.destination);
      state.audioCtx = ctx;
      state.analyser = analyser;
      state.fftData = new Uint8Array(analyser.frequencyBinCount);
      state.timeData = new Uint8Array(analyser.fftSize);
    } catch (e) {}
  }

  function setVizPreset(name, save) {
    if (VIZ_ORDER.indexOf(name) === -1) name = "winamp";
    config.vizPreset = name;
    vizChipBtns.forEach(function (b) {
      b.classList.toggle("active", b.dataset.viz === name);
    });
    if (save) saveLocal();
  }

  function getSpectrumLevels(count) {
    var hasFft = Boolean(state.analyser && state.fftData && state.isPlaying);
    if (hasFft) state.analyser.getByteFrequencyData(state.fftData);
    if (state.vizPeaks.length !== count) {
      state.vizPeaks = new Array(count).fill(0);
      state.vizPeakVel = new Array(count).fill(0);
    }

    var levels = new Array(count);
    var maxBin = state.fftData ? (state.fftData.length - 1) : 127;
    for (var i = 0; i < count; i++) {
      var lv = 0.02;
      if (hasFft) {
        // Logarithmic frequency mapping so bass, mids, and treble fill all bands like Winamp
        var t0 = Math.pow(i / count, 1.55);
        var t1 = Math.pow((i + 1) / count, 1.55);
        var b0 = Math.max(1, Math.min(maxBin, Math.floor(1 + t0 * (maxBin * 0.78))));
        var b1 = Math.max(b0, Math.min(maxBin, Math.floor(1 + t1 * (maxBin * 0.78))));
        var sum = 0;
        for (var b = b0; b <= b1; b++) sum += state.fftData[b];
        var avg = sum / ((b1 - b0 + 1) * 255);
        // Gentle high-frequency lift (classic Winamp brightness curve)
        var boost = 1 + (i / count) * 0.35;
        lv = Math.min(1, Math.max(0.02, avg * boost));
      } else {
        lv = Math.max(0.02, state.vizPeaks[i] * 0.85);
      }

      // Authentic Winamp gravity physics for falling peak caps
      if (lv >= state.vizPeaks[i]) {
        state.vizPeaks[i] = lv;
        state.vizPeakVel[i] = -0.004; // brief hang at top
      } else {
        state.vizPeakVel[i] += 0.0022;
        state.vizPeaks[i] = Math.max(lv, state.vizPeaks[i] - Math.max(0, state.vizPeakVel[i]));
      }
      levels[i] = lv;
    }
    return levels;
  }

  function drawWinampGrid(ctx, w, h) {
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = "rgba(28, 42, 34, 0.55)";
    for (var y = 4; y < h; y += 8) {
      for (var x = 4; x < w; x += 8) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
  }

  function drawVisualizerFrame(canvas) {
    if (!canvas || canvas.offsetParent === null) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var w = canvas.width;
    var h = canvas.height;
    var preset = config.vizPreset || "winamp";
    var accent = config.accentColor || "#38bdf8";

    if (preset === "milkdrop") {
      ctx.fillStyle = "rgba(5, 8, 15, 0.16)";
      ctx.fillRect(0, 0, w, h);
    } else if (preset === "matrix") {
      ctx.fillStyle = "rgba(0, 6, 4, 0.24)";
      ctx.fillRect(0, 0, w, h);
    } else if (preset === "starfield") {
      ctx.fillStyle = "rgba(4, 6, 12, 0.32)";
      ctx.fillRect(0, 0, w, h);
    } else {
      ctx.clearRect(0, 0, w, h);
    }

    state.vizPhase += state.isPlaying ? 0.065 : 0.012;

    if (preset === "winamp") {
      // Authentic Winamp 2.x 20-band LED analyzer with CRT dot grid, viscolor.txt palette & silver peak caps
      drawWinampGrid(ctx, w, h);
      var cols = 20;
      var segs = 32;
      var levels = getSpectrumLevels(cols);
      var padX = 14;
      var padY = 14;
      var gapX = 5;
      var gapY = 2;
      var colW = Math.floor((w - padX * 2 - gapX * (cols - 1)) / cols);
      var segH = Math.max(4, Math.floor((h - padY * 2 - gapY * (segs - 1)) / segs));
      var startX = Math.floor((w - (cols * colW + (cols - 1) * gapX)) / 2);

      for (var c = 0; c < cols; c++) {
        var lit = Math.round(levels[c] * segs);
        var peakSeg = Math.min(segs - 1, Math.round(state.vizPeaks[c] * segs));
        var x = startX + c * (colW + gapX);
        for (var r = 0; r < lit; r++) {
          var palIdx = Math.min(WINAMP_PALETTE.length - 1, Math.floor((r / segs) * WINAMP_PALETTE.length));
          ctx.fillStyle = WINAMP_PALETTE[palIdx];
          var y = h - padY - (r + 1) * segH - r * gapY;
          ctx.fillRect(x, y, colW, segH);
        }
        if (peakSeg > 0) {
          var py = h - padY - (peakSeg + 1) * segH - peakSeg * gapY;
          ctx.fillStyle = "#d8dee6";
          ctx.fillRect(x, py, colW, Math.max(3, Math.floor(segH * 0.75)));
        }
      }
      return;
    }

    if (preset === "winamp-osc") {
      // Authentic Winamp 2.x emerald phosphor oscilloscope on black CRT grid
      drawWinampGrid(ctx, w, h);
      var hasT = Boolean(state.analyser && state.timeData && state.isPlaying);
      if (hasT) state.analyser.getByteTimeDomainData(state.timeData);
      ctx.strokeStyle = "#26f745";
      ctx.shadowColor = "#18d434";
      ctx.shadowBlur = 10;
      ctx.lineWidth = 3;
      ctx.beginPath();
      var nT = hasT ? state.timeData.length : 128;
      for (var iT = 0; iT < nT; iT++) {
        var amp = hasT ? ((state.timeData[iT] - 128) / 128) : (Math.sin(iT * 0.16 + state.vizPhase) * 0.03);
        var ox = (iT / (nT - 1)) * w;
        var oy = h / 2 + amp * (h * 0.44);
        if (iT === 0) ctx.moveTo(ox, oy);
        else ctx.lineTo(ox, oy);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      return;
    }

    if (preset === "fire") {
      // Winamp Fire / Flame Spectrum
      ctx.fillStyle = "#080406";
      ctx.fillRect(0, 0, w, h);
      var fCols = 32;
      var fLv = getSpectrumLevels(fCols);
      var fGap = 3;
      var fw = Math.max(4, (w - 16 - fGap * (fCols - 1)) / fCols);
      for (var f = 0; f < fCols; f++) {
        var fh = Math.max(6, Math.round(fLv[f] * (h - 22)));
        var fx = 8 + Math.round(f * (fw + fGap));
        var fg = ctx.createLinearGradient(0, h - 8, 0, h - 8 - fh);
        fg.addColorStop(0, "#7f1d1d");
        fg.addColorStop(0.35, "#ef4444");
        fg.addColorStop(0.7, "#f97316");
        fg.addColorStop(0.92, "#fde047");
        fg.addColorStop(1, "#ffffff");
        ctx.fillStyle = fg;
        ctx.fillRect(fx, h - 8 - fh, Math.floor(fw), fh);
        // Flickering flame tip spark
        var sparkY = h - 12 - Math.round(state.vizPeaks[f] * (h - 22));
        ctx.fillStyle = "#fef08a";
        ctx.fillRect(fx + 1, Math.max(4, sparkY), Math.max(2, Math.floor(fw) - 2), 4);
      }
      return;
    }

    if (preset === "bars") {
      var bars = 40;
      var lvBars = getSpectrumLevels(bars);
      var gap = 4;
      var bw = Math.max(3, (w - 16 - gap * (bars - 1)) / bars);
      var grad = ctx.createLinearGradient(0, h, 0, 0);
      grad.addColorStop(0, accent);
      grad.addColorStop(0.7, "#34d399");
      grad.addColorStop(1, "#fbbf24");
      for (var b = 0; b < bars; b++) {
        var bh = Math.max(4, Math.round(lvBars[b] * (h - 20)));
        var bx = 8 + Math.round(b * (bw + gap));
        ctx.fillStyle = grad;
        ctx.fillRect(bx, h - 8 - bh, Math.floor(bw), bh);
        var pkY = h - 8 - Math.round(state.vizPeaks[b] * (h - 20)) - 4;
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(bx, Math.max(4, pkY), Math.floor(bw), 3);
      }
      return;
    }

    if (preset === "mirror") {
      var mBars = 38;
      var lvM = getSpectrumLevels(mBars);
      var mGap = 4;
      var mbw = Math.max(3, (w - 16 - mGap * (mBars - 1)) / mBars);
      var midY = h / 2;
      var mGrad = ctx.createLinearGradient(0, 0, 0, h);
      mGrad.addColorStop(0, "#fbbf24");
      mGrad.addColorStop(0.5, accent);
      mGrad.addColorStop(1, "#34d399");
      for (var m = 0; m < mBars; m++) {
        var halfH = Math.max(3, Math.round(lvM[m] * (midY - 14)));
        var mx = 8 + Math.round(m * (mbw + mGap));
        ctx.fillStyle = mGrad;
        ctx.fillRect(mx, midY - halfH, Math.floor(mbw), halfH * 2);
      }
      ctx.fillStyle = "rgba(255,255,255,0.22)";
      ctx.fillRect(8, midY - 1, w - 16, 2);
      return;
    }

    if (preset === "wave") {
      var hasTime = Boolean(state.analyser && state.timeData && state.isPlaying);
      if (hasTime) state.analyser.getByteTimeDomainData(state.timeData);
      ctx.strokeStyle = "rgba(255,255,255,0.1)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(0, h / 2);
      ctx.lineTo(w, h / 2);
      ctx.stroke();

      var len = hasTime ? state.timeData.length : 128;
      // Secondary shadow ribbon
      ctx.lineWidth = 2;
      ctx.strokeStyle = "#34d399";
      ctx.beginPath();
      for (var t2 = 0; t2 < len; t2++) {
        var n2 = hasTime ? ((state.timeData[t2] - 128) / 128) : (Math.sin(t2 * 0.14 + state.vizPhase) * 0.04);
        var x2 = (t2 / (len - 1)) * w;
        var y2 = h / 2 - n2 * (h * 0.34);
        if (t2 === 0) ctx.moveTo(x2, y2);
        else ctx.lineTo(x2, y2);
      }
      ctx.stroke();

      // Primary neon wave
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = accent;
      ctx.shadowColor = accent;
      ctx.shadowBlur = 14;
      ctx.beginPath();
      for (var t = 0; t < len; t++) {
        var norm = hasTime ? ((state.timeData[t] - 128) / 128) : (Math.sin(t * 0.14 + state.vizPhase) * 0.04);
        var wx = (t / (len - 1)) * w;
        var wy = h / 2 + norm * (h * 0.42);
        if (t === 0) ctx.moveTo(wx, wy);
        else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
      ctx.shadowBlur = 0;
      return;
    }

    if (preset === "radial") {
      var spokes = 60;
      var lvR = getSpectrumLevels(spokes);
      var cx = w / 2;
      var cy = h / 2;
      var bass = (lvR[0] + lvR[1] + lvR[2] + lvR[3]) / 4;
      var baseR = Math.min(w, h) * (0.19 + bass * 0.09);

      ctx.beginPath();
      ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
      ctx.strokeStyle = accent;
      ctx.lineWidth = 3;
      ctx.stroke();

      for (var s = 0; s < spokes; s++) {
        var ang = (s / spokes) * Math.PI * 2 - Math.PI / 2 + state.vizPhase * 0.25;
        var mag = lvR[s] * (Math.min(w, h) * 0.25);
        ctx.strokeStyle = s % 3 === 0 ? "#fbbf24" : (s % 2 === 0 ? accent : "#34d399");
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(ang) * (baseR + 4), cy + Math.sin(ang) * (baseR + 4));
        ctx.lineTo(cx + Math.cos(ang) * (baseR + 8 + mag), cy + Math.sin(ang) * (baseR + 8 + mag));
        ctx.stroke();
      }
      return;
    }

    if (preset === "milkdrop") {
      var lvP = getSpectrumLevels(36);
      var low = (lvP[0] + lvP[1] + lvP[2] + lvP[3]) / 4;
      var mid = (lvP[12] + lvP[14] + lvP[16] + lvP[18]) / 4;
      var hi = (lvP[26] + lvP[29] + lvP[32]) / 3;
      var mcx = w / 2;
      var mcy = h / 2;

      var orbs = [
        { x: mcx + Math.cos(state.vizPhase * 0.9) * (w * 0.26), y: mcy + Math.sin(state.vizPhase * 1.1) * (h * 0.25), r: 45 + low * 135, col: accent },
        { x: mcx + Math.sin(state.vizPhase * 0.7) * (w * 0.28), y: mcy + Math.cos(state.vizPhase * 0.85) * (h * 0.26), r: 35 + mid * 115, col: "#34d399" },
        { x: mcx + Math.cos(state.vizPhase * 1.3 + 2) * (w * 0.24), y: mcy + Math.sin(state.vizPhase * 0.65 + 1) * (h * 0.24), r: 28 + hi * 95, col: "#fbbf24" }
      ];
      orbs.forEach(function (o) {
        var rg = ctx.createRadialGradient(o.x, o.y, 4, o.x, o.y, o.r);
        rg.addColorStop(0, o.col);
        rg.addColorStop(1, "rgba(5, 8, 15, 0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.arc(o.x, o.y, o.r, 0, Math.PI * 2);
        ctx.fill();
      });

      // Kaleidoscopic MilkDrop spirograph ring
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (var k = 0; k <= 72; k++) {
        var a = (k / 72) * Math.PI * 2;
        var binV = lvP[k % 36];
        var rad = Math.min(w, h) * 0.18 + Math.sin(a * 5 + state.vizPhase * 2) * (22 + low * 55) + binV * 70;
        var kx = mcx + Math.cos(a + state.vizPhase * 0.4) * rad;
        var ky = mcy + Math.sin(a + state.vizPhase * 0.4) * rad;
        if (k === 0) ctx.moveTo(kx, ky);
        else ctx.lineTo(kx, ky);
      }
      ctx.closePath();
      ctx.stroke();
      return;
    }

    if (preset === "matrix") {
      var mCols = 26;
      var lvMat = getSpectrumLevels(mCols);
      if (state.matrixDrops.length !== mCols) {
        state.matrixDrops = [];
        for (var md = 0; md < mCols; md++) state.matrixDrops.push(Math.random() * h);
      }
      var colStep = w / mCols;
      var chars = "0123456789ABCDEF*+=#$%@";
      ctx.font = "bold 17px monospace";
      for (var mi = 0; mi < mCols; mi++) {
        var energy = lvMat[mi];
        var speed = 4 + energy * 24;
        state.matrixDrops[mi] = (state.matrixDrops[mi] + speed) % (h + 24);
        var ch = chars.charAt(Math.floor((state.vizPhase * 10 + mi * 7) % chars.length));
        ctx.fillStyle = energy > 0.65 ? "#ffffff" : (energy > 0.35 ? "#4ade80" : "#15803d");
        ctx.fillText(ch, Math.floor(mi * colStep + 4), Math.floor(state.matrixDrops[mi]));
      }
      return;
    }

    if (preset === "starfield") {
      var lvSt = getSpectrumLevels(16);
      var bassJump = (lvSt[0] + lvSt[1] + lvSt[2]) / 3;
      if (state.stars.length === 0) {
        for (var si = 0; si < 90; si++) {
          state.stars.push({
            x: (Math.random() - 0.5) * w,
            y: (Math.random() - 0.5) * h,
            z: Math.random() * w
          });
        }
      }
      var speedZ = state.isPlaying ? (6 + bassJump * 36) : 2;
      var scx = w / 2;
      var scy = h / 2;
      for (var sj = 0; sj < state.stars.length; sj++) {
        var st = state.stars[sj];
        var prevZ = st.z;
        st.z -= speedZ;
        if (st.z <= 2) {
          st.x = (Math.random() - 0.5) * w;
          st.y = (Math.random() - 0.5) * h;
          st.z = w;
          prevZ = w;
        }
        var sx = scx + (st.x / st.z) * (w * 0.45);
        var sy = scy + (st.y / st.z) * (w * 0.45);
        var px = scx + (st.x / prevZ) * (w * 0.45);
        var py = scy + (st.y / prevZ) * (w * 0.45);
        var size = Math.max(1.2, (1 - st.z / w) * 4.2);
        ctx.strokeStyle = bassJump > 0.55 ? accent : "#e2e8f0";
        ctx.lineWidth = size;
        ctx.beginPath();
        ctx.moveTo(px, py);
        ctx.lineTo(sx, sy);
        ctx.stroke();
      }
    }
  }

  function vizAnimationLoop(ts) {
    requestAnimationFrame(vizAnimationLoop);
    if (ts - state.vizLastFrameAt < 32) return;
    state.vizLastFrameAt = ts;

    if (state.xlMode === "visualizer" && els.vizXlCanvas) {
      drawVisualizerFrame(els.vizXlCanvas);
    }
  }

  // ---------------- SYNCED LYRICS (NAVIDROME + LRCLIB FALLBACK) ----------------
  function parseLrcText(lrcStr) {
    var lines = [];
    var rawLines = String(lrcStr || "").split(/\r?\n/);
    var timeRe = /\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]/g;
    for (var i = 0; i < rawLines.length; i++) {
      var line = rawLines[i];
      var matches = [];
      var m;
      timeRe.lastIndex = 0;
      while ((m = timeRe.exec(line)) !== null) {
        var min = Number(m[1]) || 0;
        var sec = Number(m[2]) || 0;
        var frac = m[3] ? Number("0." + m[3]) : 0;
        matches.push(min * 60 + sec + frac);
      }
      var text = line.replace(timeRe, "").trim();
      if (matches.length > 0 && text) {
        for (var j = 0; j < matches.length; j++) {
          lines.push({ timeSec: matches[j], text: text });
        }
      }
    }
    lines.sort(function (a, b) { return a.timeSec - b.timeSec; });
    return lines;
  }

  function loadLyricsForSong(song) {
    if (!song || !song.id) {
      state.lyricsSongId = null;
      renderLyricsContainers();
      return;
    }
    state.lyricsSongId = song.id;
    state.activeLyricIdx = -1;

    if (state.lyricsCache[song.id]) {
      renderLyricsContainers();
      updateActiveLyricLine();
      return;
    }

    if (els.lyricsSourceBadge) els.lyricsSourceBadge.textContent = "Loading...";
    renderLyricsContainers();

    subsonicCall("getLyricsBySongId.view", { id: song.id })
      .then(function (sr) {
        var list = (sr.lyricsList && sr.lyricsList.structuredLyrics) || [];
        if (list.length > 0) {
          // Prefer synced lyrics over plain
          var best = list.find(function (l) { return l.synced && Array.isArray(l.line) && l.line.length > 0; }) || list[0];
          if (best && Array.isArray(best.line) && best.line.length > 0) {
            var parsed = best.line
              .filter(function (ln) { return ln && ln.value && ln.value.trim(); })
              .map(function (ln) {
                return {
                  timeSec: best.synced ? ((Number(ln.start) || 0) / 1000) : null,
                  text: ln.value.trim()
                };
              });
            if (parsed.length > 0) {
              state.lyricsCache[song.id] = {
                synced: Boolean(best.synced),
                source: best.synced ? "Navidrome Synced" : "Navidrome Plain",
                lines: parsed
              };
              if (state.lyricsSongId === song.id) {
                renderLyricsContainers();
                updateActiveLyricLine();
              }
              return;
            }
          }
        }
        return fetchLrclibFallback(song);
      })
      .catch(function () {
        return fetchLrclibFallback(song);
      });
  }

  function fetchLrclibFallback(song) {
    var qs = "artist_name=" + encodeURIComponent(song.artist || "") +
      "&track_name=" + encodeURIComponent(song.title || "");
    if (song.album) qs += "&album_name=" + encodeURIComponent(song.album);
    if (song.duration) qs += "&duration=" + encodeURIComponent(Math.round(song.duration));

    return fetch("https://lrclib.net/api/get?" + qs)
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (data && data.syncedLyrics) {
          var parsed = parseLrcText(data.syncedLyrics);
          if (parsed.length > 0) {
            state.lyricsCache[song.id] = { synced: true, source: "LRCLIB Synced", lines: parsed };
            if (state.lyricsSongId === song.id) {
              renderLyricsContainers();
              updateActiveLyricLine();
            }
            return;
          }
        }
        if (data && data.plainLyrics) {
          var plain = data.plainLyrics.split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean)
            .map(function (l) { return { timeSec: null, text: l }; });
          if (plain.length > 0) {
            state.lyricsCache[song.id] = { synced: false, source: "LRCLIB Plain", lines: plain };
            if (state.lyricsSongId === song.id) renderLyricsContainers();
            return;
          }
        }
        state.lyricsCache[song.id] = { synced: false, source: "No Lyrics", lines: [] };
        if (state.lyricsSongId === song.id) renderLyricsContainers();
      })
      .catch(function () {
        state.lyricsCache[song.id] = { synced: false, source: "No Lyrics", lines: [] };
        if (state.lyricsSongId === song.id) renderLyricsContainers();
      });
  }

  function renderLyricsInto(container, data) {
    if (!container) return;
    container.innerHTML = "";
    if (!state.lyricsSongId) {
      container.innerHTML = '<div class="empty-box"><h3>Lyrics</h3><p>Play a track to display synced lyrics.</p></div>';
      return;
    }
    if (!data) {
      container.innerHTML = '<div class="empty-box"><h3>Searching Lyrics...</h3></div>';
      return;
    }
    if (!data.lines || data.lines.length === 0) {
      container.innerHTML = '<div class="empty-box"><h3>No Lyrics Found</h3><p>Instrumental track or no lyrics available in Navidrome / LRCLIB.</p></div>';
      return;
    }
    var frag = document.createDocumentFragment();
    data.lines.forEach(function (ln, idx) {
      var div = document.createElement("div");
      div.className = "lyric-line" + (data.synced ? "" : " plain");
      div.dataset.lyricIdx = String(idx);
      div.textContent = ln.text;
      if (data.synced && ln.timeSec !== null) {
        div.addEventListener("click", function () {
          audio.currentTime = ln.timeSec;
          renderProgressBar();
          updateActiveLyricLine(true);
        });
      }
      frag.appendChild(div);
    });
    container.appendChild(frag);
  }

  function updateXlHeaderBadge() {
    if (!els.lyricsSourceBadge) return;
    if (state.xlMode === "visualizer") {
      els.lyricsSourceBadge.textContent = (config.vizPreset || "winamp").toUpperCase();
    } else if (state.xlMode === "related") {
      var rels = state.relatedSongId ? state.relatedCache[state.relatedSongId] : null;
      els.lyricsSourceBadge.textContent = rels ? (rels.length + " Similar") : (state.relatedSongId ? "Loading..." : "Idle");
    } else if (state.xlMode === "links") {
      var info = state.linksArtistKey ? state.linksCache[state.linksArtistKey] : null;
      var cnt = countArtistLinks(info);
      els.lyricsSourceBadge.textContent = cnt > 0 ? (cnt + (cnt === 1 ? " Link" : " Links")) : (state.linksArtistKey ? "Searching..." : "Idle");
    } else {
      var data = state.lyricsSongId ? state.lyricsCache[state.lyricsSongId] : null;
      els.lyricsSourceBadge.textContent = data ? data.source : (state.lyricsSongId ? "Loading..." : "Idle");
    }
  }

  function setXlMode(mode) {
    state.xlMode = mode || "lyrics";
    xlModeBtns.forEach(function (x) { x.classList.toggle("active", (x.dataset.xlMode || "lyrics") === state.xlMode); });
    if (els.xlLyricsView) els.xlLyricsView.hidden = state.xlMode !== "lyrics";
    if (els.xlVizView) els.xlVizView.hidden = state.xlMode !== "visualizer";
    if (els.xlRelatedView) els.xlRelatedView.hidden = state.xlMode !== "related";
    if (els.xlLinksView) els.xlLinksView.hidden = state.xlMode !== "links";
    updateXlHeaderBadge();
  }

  function openExternalUrl(url) {
    if (!url) return;
    if (window.chrome && window.chrome.webview) {
      window.chrome.webview.postMessage("open-url:" + url);
    } else {
      try { window.open(url, "_blank", "noopener"); } catch (e) {}
    }
  }

  function normalizeHttpUrl(raw) {
    var s = String(raw || "").trim();
    if (!s) return "";
    if (!/^https?:\/\//i.test(s)) s = "https://" + s;
    return s;
  }

  function formatHost(url) {
    try {
      return new URL(url).hostname.replace(/^www\./i, "");
    } catch (e) {
      return url.replace(/^https?:\/\/(www\.)?/i, "").split("/")[0];
    }
  }

  function countArtistLinks(info) {
    if (!info) return 0;
    var n = 0;
    if (info.wiki) n++;
    if (info.metallum) n++;
    if (info.website) n++;
    if (info.bandcamp) n++;
    if (info.lastfm) n++;
    if (info.mb) n++;
    return n;
  }

  function ensureLinksRecord(key, artistName) {
    if (!state.linksCache[key]) {
      state.linksCache[key] = {
        name: artistName,
        thumb: "",
        desc: "",
        logo: "",
        bio: "",
        wiki: null,
        metallum: null,
        website: null,
        bandcamp: null,
        lastfm: null,
        mb: null,
        fetched: false
      };
    }
    return state.linksCache[key];
  }

  function loadArtistLinks(song) {
    var clean = String((song && song.artist) || "").trim();
    var key = normalizeArtist(clean);
    state.linksArtistKey = key;
    if (!key) {
      renderLinksView();
      updateXlHeaderBadge();
      return;
    }

    var rec = ensureLinksRecord(key, clean);
    // Always provide a direct Last.fm artist link as baseline (upgraded by Navidrome/Wikidata if available)
    if (!rec.lastfm) {
      rec.lastfm = { url: "https://www.last.fm/music/" + encodeURIComponent(clean).replace(/%20/g, "+"), sub: "last.fm/music/" + clean };
    }
    renderLinksView();
    updateXlHeaderBadge();

    if (rec.fetched) return;
    rec.fetched = true;

    function refreshIfCurrent() {
      if (state.linksArtistKey === key) {
        renderLinksView();
        updateXlHeaderBadge();
      }
    }

    // 1. Navidrome getArtistInfo2 (Last.fm URL, MusicBrainz ID, bio)
    if (song && song.artistId) {
      subsonicCall("getArtistInfo2.view", { id: song.artistId, count: 0 })
        .then(function (sr) {
          var ai = sr && sr.artistInfo2;
          if (!ai) return;
          if (ai.lastFmUrl) rec.lastfm = { url: ai.lastFmUrl, sub: formatHost(ai.lastFmUrl) };
          if (ai.musicBrainzId) rec.mb = { url: "https://musicbrainz.org/artist/" + encodeURIComponent(ai.musicBrainzId), sub: "musicbrainz.org" };
          if (!rec.thumb && ai.mediumImageUrl) rec.thumb = ai.mediumImageUrl;
          refreshIfCurrent();
        })
        .catch(function () {});
    }

    // 2. TheAudioDB (Official Website + Band photo + Artist Country Flag, single deduplicated call)
    fetch("https://www.theaudiodb.com/api/v1/json/123/search.php?s=" + encodeURIComponent(clean))
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        if (!data) return;
        var a = data.artists && data.artists[0];
        if (!a) return;
        var cc = String(a.strCountryCode || "").trim().toUpperCase();
        if (cc.length === 2) {
          var cEntry = { code: cc, name: String(a.strCountry || cc).trim() };
          state.countryCache[key] = cEntry;
          saveCountryCache();
          if (state.countryArtistKey === key) renderCountryChip(cEntry);
        }
        if (a.strWebsite) {
          var wUrl = normalizeHttpUrl(a.strWebsite);
          if (/bandcamp\.com/i.test(wUrl)) {
            if (!rec.bandcamp) rec.bandcamp = { url: wUrl, sub: formatHost(wUrl) };
          } else if (!rec.website) {
            rec.website = { url: wUrl, sub: formatHost(wUrl) };
          }
        }
        if (!rec.thumb && a.strArtistThumb) rec.thumb = a.strArtistThumb;
        if (!rec.logo && a.strArtistLogo) rec.logo = a.strArtistLogo;
        refreshIfCurrent();
      })
      .catch(function () {});

    // 3. Wikipedia + Wikidata (Wikipedia, Official Website P856, Bandcamp P3283, Metal Archives P1952, Last.fm P3192)
    function fetchSummaryByTitle(title) {
      return fetch("https://en.wikipedia.org/api/rest_v1/page/summary/" + encodeURIComponent(title.replace(/ /g, "_")))
        .then(function (r) { return r.ok ? r.json() : null; });
    }
    function looksLikeMusicArticle(sum) {
      if (!sum || sum.type === "disambiguation" || !sum.extract) return false;
      var txt = ((sum.description || "") + " " + (sum.extract || "")).toLowerCase();
      return /(band|musician|singer|songwriter|rapper|composer|dj|duo|trio|quartet|group|album|rock|metal|pop|jazz|folk|punk|electronic|hip hop|indie|orchestra|record)/.test(txt);
    }

    fetchSummaryByTitle(clean)
      .then(function (sum) {
        if (looksLikeMusicArticle(sum)) return sum;
        var q = encodeURIComponent('"' + clean + '" band OR musician OR singer');
        return fetch("https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=" + q + "&srlimit=3&format=json&origin=*")
          .then(function (r) { return r.ok ? r.json() : null; })
          .then(function (sr) {
            var hits = (sr && sr.query && sr.query.search) || [];
            for (var i = 0; i < hits.length; i++) {
              if (hits[i] && hits[i].title) return fetchSummaryByTitle(hits[i].title);
            }
            return null;
          });
      })
      .then(function (sum) {
        if (!sum || !sum.extract || sum.type === "disambiguation") return;
        var wikiUrl = (sum.content_urls && sum.content_urls.desktop && sum.content_urls.desktop.page) || ("https://en.wikipedia.org/wiki/" + encodeURIComponent((sum.title || clean).replace(/ /g, "_")));
        rec.wiki = { url: wikiUrl, sub: sum.description || "en.wikipedia.org" };
        if (!rec.desc && sum.description) rec.desc = sum.description;
        if (!rec.bio && sum.extract) rec.bio = sum.extract;
        if (!rec.thumb && sum.thumbnail && sum.thumbnail.source) rec.thumb = sum.thumbnail.source;
        refreshIfCurrent();

        if (sum.wikibase_item) {
          fetch("https://www.wikidata.org/wiki/Special:EntityData/" + encodeURIComponent(sum.wikibase_item) + ".json")
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (wd) {
              var ent = wd && wd.entities && wd.entities[sum.wikibase_item];
              var claims = ent && ent.claims;
              if (!claims) return;
              function getClaim(prop) {
                var c = claims[prop] && claims[prop][0];
                return c && c.mainsnak && c.mainsnak.datavalue && c.mainsnak.datavalue.value;
              }
              var p856 = getClaim("P856"); // Official website
              if (p856 && !rec.website) {
                var w = normalizeHttpUrl(p856);
                if (/bandcamp\.com/i.test(w)) {
                  if (!rec.bandcamp) rec.bandcamp = { url: w, sub: formatHost(w) };
                } else {
                  rec.website = { url: w, sub: formatHost(w) };
                }
              }
              var p3283 = getClaim("P3283"); // Bandcamp ID
              if (p3283 && !rec.bandcamp) {
                var bcUrl = /^https?:\/\//i.test(p3283) ? p3283 : ("https://" + p3283 + ".bandcamp.com");
                rec.bandcamp = { url: bcUrl, sub: formatHost(bcUrl) };
              }
              var p1952 = getClaim("P1952"); // Encyclopaedia Metallum band ID
              if (p1952 && !rec.metallum) {
                rec.metallum = { url: "https://www.metal-archives.com/bands/_/" + encodeURIComponent(String(p1952)), sub: "metal-archives.com" };
              }
              var p3192 = getClaim("P3192"); // Last.fm ID
              if (p3192) {
                rec.lastfm = { url: "https://www.last.fm/music/" + encodeURIComponent(String(p3192)), sub: "last.fm/music/" + p3192 };
              }
              var p434 = getClaim("P434"); // MusicBrainz artist ID
              if (p434 && !rec.mb) {
                rec.mb = { url: "https://musicbrainz.org/artist/" + encodeURIComponent(String(p434)), sub: "musicbrainz.org" };
              }
              refreshIfCurrent();
            })
            .catch(function () {});
        }
      })
      .catch(function () {});

    // 4. Desktop C# native Metallum bridge (exact Metal Archives search + logo + genre/country/status)
    if (window.chrome && window.chrome.webview) {
      window.chrome.webview.postMessage("metallum:" + clean);
    }
  }

  window.__ndEdgeOnMetallum = function (data) {
    if (!data || !data.artist || !data.found) return;
    var key = normalizeArtist(data.artist);
    var rec = ensureLinksRecord(key, data.artist);
    var subParts = [];
    if (data.genre) subParts.push(data.genre);
    if (data.country) subParts.push(data.country);
    if (data.status) subParts.push(data.status);
    rec.metallum = {
      url: data.url,
      sub: subParts.join(" \u2022 ") || "metal-archives.com"
    };
    if (data.logo) rec.logo = data.logo;
    if (!rec.thumb && data.photo) rec.thumb = data.photo;
    if (state.linksArtistKey === key) {
      renderLinksView();
      updateXlHeaderBadge();
    }
  };

  function renderLinksView() {
    if (!els.xlLinksView) return;
    els.xlLinksView.innerHTML = "";
    var info = state.linksArtistKey ? state.linksCache[state.linksArtistKey] : null;
    if (!info) {
      els.xlLinksView.innerHTML = '<div class="empty-box"><h3>Artist Links</h3><p>Play a song to view Wikipedia, Metal Archives, Official Website, Bandcamp, and Last.fm links.</p></div>';
      return;
    }

    if (info.logo) {
      var lw = document.createElement("div");
      lw.className = "metallum-logo-wrap";
      var lImg = document.createElement("img");
      lImg.className = "metallum-logo";
      lImg.src = info.logo;
      lImg.alt = info.name;
      lw.appendChild(lImg);
      els.xlLinksView.appendChild(lw);
    }

    var hero = document.createElement("div");
    hero.className = "info-hero";
    if (info.thumb) {
      var img = document.createElement("img");
      img.className = "info-thumb";
      img.src = info.thumb;
      img.alt = info.name;
      hero.appendChild(img);
    }
    var meta = document.createElement("div");
    meta.innerHTML =
      '<div class="info-title">' + escapeHtml(info.name) + '</div>' +
      (info.desc ? '<div class="info-desc">' + escapeHtml(info.desc) + '</div>' : '');
    hero.appendChild(meta);
    els.xlLinksView.appendChild(hero);

    var items = [];
    if (info.wiki) items.push({ cls: "wiki", ico: "W", name: "Wikipedia", sub: info.wiki.sub, url: info.wiki.url });
    if (info.metallum) items.push({ cls: "metallum", ico: "MA", name: "Metal Archives", sub: info.metallum.sub, url: info.metallum.url });
    if (info.website) items.push({ cls: "web", ico: "\u2609", name: "Official Website", sub: info.website.sub, url: info.website.url });
    if (info.bandcamp) items.push({ cls: "bandcamp", ico: "bc", name: "Bandcamp", sub: info.bandcamp.sub, url: info.bandcamp.url });
    if (info.lastfm) items.push({ cls: "lastfm", ico: "fm", name: "Last.fm", sub: info.lastfm.sub, url: info.lastfm.url });
    if (info.mb) items.push({ cls: "mb", ico: "MB", name: "MusicBrainz", sub: info.mb.sub, url: info.mb.url });

    var stack = document.createElement("div");
    stack.className = "links-stack";
    items.forEach(function (it) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "link-card";
      btn.innerHTML =
        '<span class="link-ico ' + it.cls + '">' + escapeHtml(it.ico) + '</span>' +
        '<span class="t-info"><span class="link-name">' + escapeHtml(it.name) + '</span><span class="link-sub">' + escapeHtml(it.sub) + '</span></span>' +
        '<span class="link-arrow">\u2197</span>';
      btn.addEventListener("click", function () { openExternalUrl(it.url); });
      stack.appendChild(btn);
    });
    els.xlLinksView.appendChild(stack);

    if (info.bio) {
      var bio = document.createElement("div");
      bio.className = "info-bio";
      bio.textContent = info.bio;
      els.xlLinksView.appendChild(bio);
    }
  }

  function loadRelatedForSong(song) {
    if (!song || !song.id) {
      state.relatedSongId = null;
      renderRelatedList();
      updateXlHeaderBadge();
      return;
    }
    state.relatedSongId = song.id;
    if (state.relatedCache[song.id]) {
      renderRelatedList();
      updateXlHeaderBadge();
      return;
    }
    renderRelatedList();
    updateXlHeaderBadge();

    subsonicCall("getSimilarSongs2.view", { id: song.id, count: 25 })
      .then(function (sr) {
        var raw = (sr.similarSongs2 && sr.similarSongs2.song) || [];
        var filtered = raw.filter(function (s) { return s && s.id && s.id !== song.id; });
        state.relatedCache[song.id] = filtered;
        if (state.relatedSongId === song.id) {
          renderRelatedList();
          updateXlHeaderBadge();
        }
      })
      .catch(function () {
        state.relatedCache[song.id] = [];
        if (state.relatedSongId === song.id) {
          renderRelatedList();
          updateXlHeaderBadge();
        }
      });
  }

  function renderRelatedList() {
    if (!els.xlRelatedView) return;
    els.xlRelatedView.innerHTML = "";
    if (!state.relatedSongId) {
      els.xlRelatedView.innerHTML = '<div class="empty-box"><h3>Related Tracks</h3><p>Play a song to discover sonically similar tracks via AudioMuse-AI.</p></div>';
      return;
    }
    var list = state.relatedCache[state.relatedSongId];
    if (!list) {
      els.xlRelatedView.innerHTML = '<div class="empty-box"><h3>Finding Similar Tracks...</h3></div>';
      return;
    }
    if (list.length === 0) {
      els.xlRelatedView.innerHTML = '<div class="empty-box"><h3>No Related Tracks</h3><p>No similar-sounding songs returned for this track.</p></div>';
      return;
    }

    var frag = document.createDocumentFragment();
    list.forEach(function (t) {
      var row = document.createElement("div");
      row.className = "rel-row";
      var artSrc = t.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: t.coverArt, size: 140 }) : "resources/icon.svg";
      row.innerHTML =
        '<img class="rel-art" loading="lazy" src="' + artSrc + '" alt="" />' +
        '<div class="t-info"><div class="rel-title">' + escapeHtml(t.title || "Untitled") + '</div>' +
        '<div class="rel-sub">' + escapeHtml((t.artist || "") + (t.album ? (" \u2022 " + t.album) : "")) + '</div></div>' +
        '<div class="rel-dur">' + formatSec(t.duration || 0) + '</div>';

      var addBtn = document.createElement("button");
      addBtn.type = "button";
      addBtn.className = "rel-add";
      addBtn.title = "Queue next";
      addBtn.textContent = "+";
      addBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var insertAt = Math.max(0, state.currentIndex + 1);
        state.queue.splice(insertAt, 0, t);
        els.queueBadge.textContent = String(state.queue.length);
        if (state.activeTab === "queue") renderRightView();
        saveQueueToServer();
        savePlaybackSnapshot(true);
        showToast("Queued next: " + t.title);
      });
      row.appendChild(addBtn);

      row.addEventListener("click", function () {
        var insertAt = Math.max(0, state.currentIndex + 1);
        state.queue.splice(insertAt, 0, t);
        els.queueBadge.textContent = String(state.queue.length);
        playTrackAt(insertAt, true, 0);
      });
      frag.appendChild(row);
    });
    els.xlRelatedView.appendChild(frag);
  }

  function renderLyricsContainers() {
    var data = state.lyricsSongId ? state.lyricsCache[state.lyricsSongId] : null;
    updateXlHeaderBadge();
    renderLyricsInto(els.xlLyricsView, data);
    renderLyricsInto(els.lyricsTabView, data);
  }

  function updateActiveLyricLine(forceScroll) {
    if (!state.lyricsSongId) return;
    var data = state.lyricsCache[state.lyricsSongId];
    if (!data || !data.synced || !data.lines || data.lines.length === 0) return;

    var t = (audio.currentTime || 0) + 0.15;
    var idx = -1;
    for (var i = 0; i < data.lines.length; i++) {
      if (data.lines[i].timeSec <= t) idx = i;
      else break;
    }
    if (idx === state.activeLyricIdx && !forceScroll) return;
    state.activeLyricIdx = idx;

    [els.xlLyricsView, els.lyricsTabView].forEach(function (container) {
      if (!container) return;
      var nodes = container.querySelectorAll(".lyric-line");
      var activeNode = null;
      for (var j = 0; j < nodes.length; j++) {
        nodes[j].classList.toggle("active", j === idx);
        nodes[j].classList.toggle("past", idx >= 0 && j < idx);
        if (j === idx) activeNode = nodes[j];
      }
      if (activeNode && container.offsetParent !== null) {
        if (forceScroll || (Date.now() - state.lastLyricScrollAt > 5000)) {
          // Keep 3 past lines above the active line, then upcoming future lines below
          var anchorIdx = Math.max(0, idx - 3);
          var anchorNode = nodes[anchorIdx] || activeNode;
          var targetTop = Math.max(0, anchorNode.offsetTop - 12);
          container.scrollTo({ top: targetTop, behavior: "smooth" });
        }
      }
    });
  }

  // Persist exact playback position right before iCUE unloads widget on Desktop mode switch
  window.addEventListener("beforeunload", function () { savePlaybackSnapshot(true); });
  window.addEventListener("pagehide", function () { savePlaybackSnapshot(true); });
  document.addEventListener("visibilitychange", function () {
    if (document.hidden) savePlaybackSnapshot(true);
  });

  // ---------------- RATINGS & FAVORITES ----------------
  function rateSong(songId, rating) {
    if (!songId) return;
    var val = Math.max(0, Math.min(5, Number(rating) || 0));
    updateSongField(songId, "userRating", val);
    renderNowPlaying();
    if (state.activeTab === "queue" || state.activeTab === "search" || state.activeTab === "library") renderRightView();
    savePlaybackSnapshot(true);
    subsonicCall("setRating.view", { id: songId, rating: val })
      .then(function () { showToast(val > 0 ? ("Rated " + val + " / 5 stars") : "Rating cleared"); })
      .catch(function (e) { showToast("Rating error: " + e.message); });
  }

  function toggleStarSong(songId, currentlyStarred) {
    if (!songId) return;
    var next = !currentlyStarred;
    updateSongField(songId, "starred", next ? new Date().toISOString() : undefined);
    renderNowPlaying();
    if (state.activeTab === "queue" || state.activeTab === "search" || state.activeTab === "library") renderRightView();
    savePlaybackSnapshot(true);
    subsonicCall(next ? "star.view" : "unstar.view", { id: songId })
      .then(function () { showToast(next ? "Added to Favorites" : "Removed from Favorites"); })
      .catch(function (e) { showToast("Favorite error: " + e.message); });
  }

  function updateSongField(songId, field, value) {
    var lists = [state.queue, state.searchSongs, state.libStarredSongs];
    if (state.drillAlbum && Array.isArray(state.drillAlbum.tracks)) {
      lists.push(state.drillAlbum.tracks);
    }
    if (state.drillGenre && Array.isArray(state.drillGenre.tracks)) {
      lists.push(state.drillGenre.tracks);
    }
    lists.forEach(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === songId) list[i][field] = value;
      }
    });
  }

  // ---------------- RENDERING ----------------
  function renderNowPlaying() {
    var song = getCurrentSong();
    els.queueBadge.textContent = String(state.queue.length);

    if (!song) {
      els.songTitle.textContent = state.ndConnected ? "Select a playlist or search" : "Sign in to Navidrome";
      els.songArtist.textContent = state.ndConnected ? "Direct Navidrome Player" : "Tap Navidrome to connect";
      els.songAlbum.textContent = "";
      els.coverImg.hidden = true;
      els.coverPlaceholder.hidden = false;
      els.ambientBg.style.backgroundImage = "none";
      els.yearChip.hidden = true;
      if (els.artistFlag) els.artistFlag.hidden = true;
      if (els.genreChips) { els.genreChips.innerHTML = ""; els.genreChips.hidden = true; }
      els.codecBadge.hidden = true;
      els.btnFav.disabled = true;
      els.btnFav.classList.remove("active");
      starBtns.forEach(function (b) { b.disabled = true; b.classList.remove("lit"); });
      els.btnClearStar.hidden = true;
      renderTransport();
      renderProgressBar();
      return;
    }

    els.songTitle.textContent = song.title || "Untitled";
    els.songArtist.textContent = song.artist || "Unknown Artist";
    els.songAlbum.textContent = song.album || "";

    if (song.coverArt) {
      var artUrl = buildSubsonicUrl("getCoverArt.view", { id: song.coverArt, size: 600 });
      if (els.coverImg.dataset.artId !== song.coverArt) {
        els.coverImg.dataset.artId = song.coverArt;
        els.coverImg.src = artUrl;
      }
      els.coverImg.hidden = false;
      els.coverPlaceholder.hidden = true;
      els.ambientBg.style.backgroundImage = "url('" + artUrl.replace(/'/g, "\\'") + "')";
    } else {
      els.coverImg.hidden = true;
      els.coverPlaceholder.hidden = false;
      els.ambientBg.style.backgroundImage = "none";
    }

    if (song.year) {
      els.yearChip.textContent = String(song.year);
      els.yearChip.hidden = false;
    } else {
      els.yearChip.hidden = true;
    }

    try { renderGenreChips(song); } catch (e) {}
    try { loadArtistCountry(song); } catch (e) {}
    try { loadArtistLinks(song); } catch (e) {}

    if (song.suffix || song.bitRate) {
      var parts = [];
      if (song.suffix) parts.push(String(song.suffix).toUpperCase());
      if (song.bitRate) parts.push(song.bitRate + "k");
      els.codecBadge.textContent = parts.join(" \u2022 ");
      els.codecBadge.hidden = false;
    } else {
      els.codecBadge.hidden = true;
    }

    var rating = Number(song.userRating) || 0;
    var starred = Boolean(song.starred);
    els.btnFav.disabled = false;
    els.btnFav.classList.toggle("active", starred);
    starBtns.forEach(function (b) {
      b.disabled = false;
      b.classList.toggle("lit", Number(b.dataset.star) <= rating);
    });
    els.btnClearStar.hidden = rating === 0;
    if (song.id !== state.waveformSongId) {
      loadWaveformForSong(song);
    }
    renderTransport();
  }

  function renderTransport() {
    els.statePill.textContent = state.isPlaying ? "PLAYING" : (getCurrentSong() ? "PAUSED" : "READY");
    els.statePill.classList.toggle("playing", state.isPlaying);
    els.icoPlay.style.display = state.isPlaying ? "none" : "block";
    els.icoPause.style.display = state.isPlaying ? "block" : "none";
    els.btnShuffle.classList.toggle("active", state.shuffle);
    els.btnRepeat.classList.toggle("active", state.repeat !== "none");
    els.repOne.hidden = state.repeat !== "one";
  }

  function makeFallbackWaveform(songId) {
    var count = 128;
    var arr = new Float32Array(count);
    var seed = dailyHash(String(songId || "idle"));
    for (var i = 0; i < count; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      var rnd = (seed & 0xffff) / 65535;
      var env = 0.35 + 0.55 * Math.sin((i / (count - 1)) * Math.PI);
      arr[i] = Math.max(0.12, Math.min(0.95, env * (0.45 + rnd * 0.55)));
    }
    // Smooth neighboring bars for a natural organic silhouette
    var out = new Float32Array(count);
    for (var j = 0; j < count; j++) {
      var prev = arr[Math.max(0, j - 1)];
      var next = arr[Math.min(count - 1, j + 1)];
      out[j] = prev * 0.25 + arr[j] * 0.5 + next * 0.25;
    }
    return out;
  }

  function loadWaveformForSong(song) {
    if (!song || !song.id) {
      state.waveformSongId = null;
      drawWaveform(0);
      return;
    }
    state.waveformSongId = song.id;
    if (state.waveformCache[song.id]) {
      drawWaveform(state.waveformProgress);
      return;
    }

    // Show deterministic organic placeholder immediately while real audio decodes
    drawWaveform(state.waveformProgress);

    if (state.waveformAbort) {
      try { state.waveformAbort.abort(); } catch (e) {}
      state.waveformAbort = null;
    }

    var songId = song.id;
    var controller = (typeof AbortController !== "undefined") ? new AbortController() : null;
    state.waveformAbort = controller;

    // Fetch a lightweight 64kbps MP3 stream so decoding takes ~100ms even for huge FLACs
    var url = buildSubsonicUrl("stream.view", { id: songId, format: "mp3", maxBitRate: 64 });
    var fetchOpts = controller ? { signal: controller.signal } : {};

    fetch(url, fetchOpts)
      .then(function (resp) {
        if (!resp.ok) throw new Error("HTTP " + resp.status);
        return resp.arrayBuffer();
      })
      .then(function (buf) {
        if (state.waveformSongId !== songId) return null;
        var Ctx = window.AudioContext || window.webkitAudioContext;
        if (!Ctx) return null;
        var decodeCtx = state.audioCtx || new Ctx();
        return decodeCtx.decodeAudioData(buf);
      })
      .then(function (audioBuf) {
        if (!audioBuf || state.waveformSongId !== songId) return;
        var ch = audioBuf.getChannelData(0);
        var count = 128;
        var block = Math.max(1, Math.floor(ch.length / count));
        var raw = new Float32Array(count);
        var sorted = [];

        for (var i = 0; i < count; i++) {
          var start = i * block;
          var end = Math.min(ch.length, start + block);
          var step = Math.max(1, Math.floor((end - start) / 160));
          var sumSq = 0;
          var peak = 0;
          var n = 0;
          for (var j = start; j < end; j += step) {
            var v = Math.abs(ch[j]);
            if (v > peak) peak = v;
            sumSq += v * v;
            n++;
          }
          var rms = n > 0 ? Math.sqrt(sumSq / n) : 0;
          var val = rms * 0.72 + peak * 0.28;
          raw[i] = val;
          sorted.push(val);
        }

        sorted.sort(function (a, b) { return a - b; });
        var p98 = sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * 0.98))] || 1;
        var p10 = sorted[Math.floor(sorted.length * 0.1)] || 0;
        var span = Math.max(0.05, p98 - p10 * 0.35);

        var peaks = new Float32Array(count);
        for (var k = 0; k < count; k++) {
          var norm = (raw[k] - p10 * 0.35) / span;
          // Gentle curve so quiet intros and loud choruses clearly contrast
          peaks[k] = Math.max(0.08, Math.min(1.0, Math.pow(Math.max(0, norm), 0.85)));
        }

        // Cap cache at 50 songs
        var keys = Object.keys(state.waveformCache);
        if (keys.length >= 50) delete state.waveformCache[keys[0]];
        state.waveformCache[songId] = peaks;

        if (state.waveformSongId === songId) {
          drawWaveform(state.waveformProgress);
        }
      })
      .catch(function () {
        // Fallback silhouette remains displayed silently
      });
  }

  function drawWaveform(progress) {
    state.waveformProgress = Math.max(0, Math.min(1, Number(progress) || 0));
    var canvas = els.waveformCanvas;
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var dpr = Math.min(2, window.devicePixelRatio || 1);
    var cssW = canvas.clientWidth || 500;
    var cssH = canvas.clientHeight || 44;
    var targetW = Math.max(100, Math.round(cssW * dpr));
    var targetH = Math.max(24, Math.round(cssH * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }

    ctx.save();
    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, cssW, cssH);

    var midY = cssH / 2;
    var maxHalfH = Math.max(6, midY - 3);
    var playX = state.waveformProgress * cssW;

    // Subtle center baseline
    ctx.fillStyle = "rgba(255, 255, 255, 0.14)";
    ctx.fillRect(0, midY - 0.75, cssW, 1.5);

    var song = getCurrentSong();
    if (!song) {
      ctx.restore();
      return;
    }

    var peaks = state.waveformCache[song.id] || makeFallbackWaveform(song.id);
    var count = peaks.length;
    var accent = getComputedStyle(document.documentElement).getPropertyValue("--accent").trim() || "#38bdf8";

    // Draw mirrored smooth filled waveform envelope (Symfonium / Plexamp style)
    function traceEnvelope() {
      ctx.beginPath();
      ctx.moveTo(0, midY);
      for (var i = 0; i < count; i++) {
        var x = (i / (count - 1)) * cssW;
        var y = midY - peaks[i] * maxHalfH;
        ctx.lineTo(x, y);
      }
      for (var j = count - 1; j >= 0; j--) {
        var x2 = (j / (count - 1)) * cssW;
        var y2 = midY + peaks[j] * maxHalfH;
        ctx.lineTo(x2, y2);
      }
      ctx.closePath();
    }

    // Unplayed portion (subtle translucent gray)
    ctx.save();
    traceEnvelope();
    ctx.fillStyle = "rgba(255, 255, 255, 0.22)";
    ctx.fill();
    ctx.restore();

    // Played portion clipped to playhead (vibrant accent fill)
    if (playX > 0.5) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, playX, cssH);
      ctx.clip();
      traceEnvelope();
      ctx.fillStyle = accent;
      ctx.fill();
      ctx.restore();

      // Subtle brighter center core on played portion
      ctx.save();
      ctx.beginPath();
      ctx.rect(0, 0, playX, cssH);
      ctx.clip();
      ctx.fillStyle = "rgba(255, 255, 255, 0.24)";
      ctx.fillRect(0, midY - 0.75, playX, 1.5);
      ctx.restore();
    }

    // Crisp vertical playhead cursor
    if (playX > 1 && playX < cssW - 1) {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(playX - 1, 3, 2, cssH - 6);
    }

    ctx.restore();
  }

  function renderProgressBar() {
    var song = getCurrentSong();
    var dur = (isFinite(audio.duration) && audio.duration > 0)
      ? audio.duration
      : ((song && Number(song.duration)) || 0);
    var cur = state.isScrubbing
      ? (Number(els.progressSlider.value) || 0)
      : (state.pendingResumeSeekSec > 0 ? state.pendingResumeSeekSec : (audio.currentTime || 0));

    els.timeElapsed.textContent = formatSec(cur);
    if (song && dur > 0) {
      els.progressSlider.disabled = false;
      els.progressSlider.max = dur;
      if (!state.isScrubbing) els.progressSlider.value = cur;
      drawWaveform(Math.min(1, Math.max(0, cur / dur)));
      els.btnTimeTotal.textContent = state.showRemaining
        ? ("-" + formatSec(Math.max(0, dur - cur)))
        : formatSec(dur);
    } else {
      els.progressSlider.disabled = true;
      els.progressSlider.max = 100;
      els.progressSlider.value = 0;
      drawWaveform(0);
      els.btnTimeTotal.textContent = "0:00";
    }
  }

  function renderRightView(opts) {
    els.searchSubbar.hidden = state.activeTab !== "search";
    if (els.librarySubbar) els.librarySubbar.hidden = state.activeTab !== "library";

    if (!config.navidromeUser || !config.navidromePass) {
      els.trackList.hidden = false;
      els.cardGrid.hidden = true;
      els.trackList.innerHTML = "";
      var box = document.createElement("div");
      box.className = "empty-box";
      box.innerHTML = "<h3>Sign in to Navidrome</h3><p>Enter your Navidrome username and password to stream music directly, browse playlists, launch AudioMuse Radio, and rate tracks.</p>";
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "m-btn primary";
      btn.textContent = "Navidrome Login";
      btn.onclick = openNdModal;
      box.appendChild(btn);
      els.trackList.appendChild(box);
      return;
    }

    if (state.ndError) {
      els.trackList.hidden = false;
      els.cardGrid.hidden = true;
      els.trackList.innerHTML = "";
      var errBox = document.createElement("div");
      errBox.className = "empty-box";
      errBox.innerHTML = "<h3>Navidrome Error</h3><p>" + escapeHtml(state.ndError) + "</p>";
      var retry = document.createElement("button");
      retry.type = "button";
      retry.className = "m-btn primary";
      retry.textContent = "Edit Navidrome Login";
      retry.onclick = openNdModal;
      errBox.appendChild(retry);
      els.trackList.appendChild(errBox);
      return;
    }

    if (state.activeTab === "queue") {
      els.trackList.hidden = false;
      els.cardGrid.hidden = true;
      els.lyricsTabView.hidden = true;
      renderQueueRows(Boolean(opts && opts.scrollToCurrent));
    } else if (state.activeTab === "playlists") {
      els.trackList.hidden = true;
      els.cardGrid.hidden = false;
      els.lyricsTabView.hidden = true;
      renderPlaylistsGrid();
    } else if (state.activeTab === "library") {
      els.lyricsTabView.hidden = true;
      renderLibraryView();
    } else if (state.activeTab === "search") {
      els.trackList.hidden = false;
      els.cardGrid.hidden = true;
      els.lyricsTabView.hidden = true;
      renderSearchResults();
    } else if (state.activeTab === "lyrics") {
      els.trackList.hidden = true;
      els.cardGrid.hidden = true;
      els.lyricsTabView.hidden = false;
      renderLyricsContainers();
      updateActiveLyricLine(true);
    }
  }

  function renderQueueRows(scrollToCurrent) {
    var prevScroll = els.trackViewport ? els.trackViewport.scrollTop : 0;
    els.trackList.innerHTML = "";
    if (state.queue.length === 0) {
      els.trackList.innerHTML = '<div class="empty-box"><h3>Queue is Empty</h3><p>Tap <strong>Playlists</strong> or <strong>Search</strong> above to play or start an AudioMuse Radio.</p></div>';
      return;
    }

    var frag = document.createDocumentFragment();
    var currentRow = null;
    for (var i = 0; i < state.queue.length; i++) {
      var row = buildTrackRow(state.queue[i], i, true);
      if (i === state.currentIndex) currentRow = row;
      frag.appendChild(row);
    }
    els.trackList.appendChild(frag);

    if (els.trackViewport) {
      if (scrollToCurrent && currentRow) {
        var targetTop = Math.max(0, currentRow.offsetTop - 8);
        els.trackViewport.scrollTop = targetTop;
      } else {
        els.trackViewport.scrollTop = prevScroll;
      }
    }
  }

  function extractGenres(song) {
    var out = [];
    var seen = {};
    function push(g) {
      var s = String(g || "").trim();
      if (!s) return;
      var k = s.toLowerCase();
      if (seen[k]) return;
      seen[k] = true;
      out.push(s);
    }
    if (song && Array.isArray(song.genres)) {
      song.genres.forEach(function (item) {
        if (typeof item === "string") push(item);
        else if (item && item.name) push(item.name);
      });
    }
    if (song && song.genre) {
      String(song.genre).split(/[;,/]+/).forEach(push);
    }
    return out.slice(0, 5);
  }

  function renderGenreChips(song) {
    if (!els.genreChips) return;
    var genres = extractGenres(song);
    els.genreChips.innerHTML = "";
    if (genres.length === 0) {
      els.genreChips.hidden = true;
      return;
    }
    genres.forEach(function (g) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "genre-chip";
      btn.textContent = g;
      btn.title = "Browse genre: " + g;
      btn.addEventListener("click", function () { openGenreView(g); });
      els.genreChips.appendChild(btn);
    });
    els.genreChips.hidden = false;
  }

  function isoToFlag(code) {
    if (!code || code.length !== 2) return "";
    var up = code.toUpperCase();
    var c1 = up.charCodeAt(0);
    var c2 = up.charCodeAt(1);
    if (c1 < 65 || c1 > 90 || c2 < 65 || c2 > 90) return "";
    try {
      return String.fromCodePoint(0x1F1E6 + (c1 - 65), 0x1F1E6 + (c2 - 65));
    } catch (e) {
      return up;
    }
  }

  function loadCountryCache() {
    try {
      var raw = localStorage.getItem("navidrome_edge_country_v3");
      if (raw) state.countryCache = JSON.parse(raw) || {};
    } catch (e) {}
  }

  function saveCountryCache() {
    try {
      var keys = Object.keys(state.countryCache);
      if (keys.length > 300) delete state.countryCache[keys[0]];
      localStorage.setItem("navidrome_edge_country_v3", JSON.stringify(state.countryCache));
    } catch (e) {}
  }

  function renderCountryChip(entry) {
    if (!els.artistFlag) return;
    if (!entry || !entry.code || entry.code.length !== 2) {
      state.currentCountry = null;
      els.artistFlag.hidden = true;
      return;
    }
    var iso = entry.code.toLowerCase();
    state.currentCountry = { code: entry.code.toUpperCase(), name: entry.name || entry.code.toUpperCase() };
    els.artistFlag.src = "https://flagcdn.com/w40/" + iso + ".png";
    els.artistFlag.alt = state.currentCountry.name;
    els.artistFlag.title = "Browse artists from " + state.currentCountry.name;
    els.artistFlag.hidden = false;
  }

  function extractEmbeddedCountry(song) {
    if (!song || typeof song !== "object") return null;
    var code = song.artistCountryCode || song.artistcountry_code || song.artistcountrycode || "";
    var name = song.artistCountry || song.artistcountry || "";
    // Also check OpenSubsonic/Navidrome nested tags map if present
    var tags = song.tags;
    if (tags && typeof tags === "object") {
      Object.keys(tags).forEach(function (k) {
        var lk = k.toLowerCase().replace(/[^a-z]/g, "");
        var val = Array.isArray(tags[k]) ? tags[k][0] : tags[k];
        if (!val) return;
        if (!code && lk === "artistcountrycode") code = String(val);
        if (!name && lk === "artistcountry") name = String(val);
      });
    }
    code = String(code || "").trim().toUpperCase();
    name = String(name || "").trim();
    if (code.length === 2) return { code: code, name: name || code };
    return null;
  }

  function loadArtistCountry(songOrArtist) {
    if (!els.artistFlag) return;
    var song = (songOrArtist && typeof songOrArtist === "object") ? songOrArtist : null;
    var clean = String(song ? (song.artist || "") : (songOrArtist || "")).trim();
    var key = normalizeArtist(clean);
    if (!key) {
      state.countryArtistKey = null;
      els.artistFlag.hidden = true;
      return;
    }
    state.countryArtistKey = key;

    // 1. Prefer embedded Navidrome ARTISTCOUNTRY_CODE / ARTISTCOUNTRY tags if present
    var embedded = extractEmbeddedCountry(song);
    if (embedded) {
      state.countryCache[key] = embedded;
      saveCountryCache();
      renderCountryChip(embedded);
      return;
    }

    // 2. Cached lookup
    if (Object.prototype.hasOwnProperty.call(state.countryCache, key)) {
      renderCountryChip(state.countryCache[key]);
      return;
    }

    // 3. Populated automatically by the single deduplicated TheAudioDB call in loadArtistLinks()
    els.artistFlag.hidden = true;
  }

  function openGenreView(genreName) {
    if (!genreName) return;
    state.drillAlbum = null;
    state.drillCountry = null;
    state.countryScanToken++;
    state.drillReturnTab = "search";
    switchTab("search");
    els.searchInput.value = genreName;
    subsonicCall("getSongsByGenre.view", { genre: genreName, count: 50 })
      .then(function (sr) {
        var songs = (sr.songsByGenre && sr.songsByGenre.song) || [];
        state.drillGenre = { genre: genreName, tracks: songs };
        renderRightView();
      })
      .catch(function (e) { showToast("Genre error: " + e.message); });
  }

  function renderGenreDrillDown() {
    var gName = state.drillGenre.genre;
    var gTracks = state.drillGenre.tracks || [];
    els.trackList.hidden = false;
    els.cardGrid.hidden = true;
    els.trackList.innerHTML = "";

    var banner = document.createElement("div");
    banner.className = "album-drill-banner";
    banner.innerHTML =
      '<div class="album-drill-meta">' +
        '<div class="t-info"><div class="t-name">' + escapeHtml(gName) + '</div>' +
        '<div class="t-sub">' + gTracks.length + ' tracks in Navidrome</div></div>' +
      '</div>';

    var btns = document.createElement("div");
    btns.className = "album-drill-btns";

    var backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "chip-btn";
    backBtn.textContent = "\u2190 Back";
    backBtn.addEventListener("click", function () {
      state.drillGenre = null;
      renderRightView();
    });

    var playBtn = document.createElement("button");
    playBtn.type = "button";
    playBtn.className = "chip-btn active";
    playBtn.textContent = "Play Genre";
    playBtn.addEventListener("click", function () {
      var shuffled = gTracks.slice();
      for (var i = shuffled.length - 1; i > 0; i--) {
        var j = Math.floor(Math.random() * (i + 1));
        var tmp = shuffled[i]; shuffled[i] = shuffled[j]; shuffled[j] = tmp;
      }
      var spread = spreadByArtistGap(shuffled, config.minArtistGap, [], {}, shuffled.length);
      loadTracksAndPlay(spread, "Genre: " + gName, false);
    });

    btns.appendChild(backBtn);
    btns.appendChild(playBtn);
    banner.appendChild(btns);

    var frag = document.createDocumentFragment();
    frag.appendChild(banner);
    if (gTracks.length === 0) {
      var empty = document.createElement("div");
      empty.className = "empty-box";
      empty.innerHTML = "<h3>No Tracks Found</h3>";
      frag.appendChild(empty);
    } else {
      gTracks.forEach(function (t, i) {
        frag.appendChild(buildTrackRow(t, i, false));
      });
    }
    els.trackList.appendChild(frag);
  }

  function ensureAllArtists() {
    if (state.allArtists.length > 0) return Promise.resolve(state.allArtists);
    return subsonicCall("getArtists.view", {})
      .then(function (sr) {
        var idxList = (sr.artists && sr.artists.index) || [];
        var flat = [];
        idxList.forEach(function (grp) {
          (grp.artist || []).forEach(function (a) {
            if (a && a.name) flat.push(a);
          });
        });
        state.allArtists = flat;
        return flat;
      })
      .catch(function () { return []; });
  }

  function collectCachedCountryArtists(code) {
    var target = String(code || "").toUpperCase();
    var matched = [];
    var seen = {};
    state.allArtists.forEach(function (a) {
      var k = normalizeArtist(a.name);
      var c = state.countryCache[k];
      if (c && c.code && c.code.toUpperCase() === target && !seen[k]) {
        seen[k] = true;
        matched.push(a);
      }
    });
    // Also include cached artists not yet in allArtists (fallback)
    Object.keys(state.countryCache).forEach(function (k) {
      var c = state.countryCache[k];
      if (c && c.code && c.code.toUpperCase() === target && !seen[k]) {
        seen[k] = true;
        matched.push({ id: "", name: c.artistName || k, albumCount: 0 });
      }
    });
    matched.sort(function (a, b) { return String(a.name || "").localeCompare(String(b.name || "")); });
    return matched;
  }

  function openCountryView(code, countryName) {
    if (!code) return;
    var iso = String(code).toUpperCase();
    var label = countryName || iso;
    state.drillAlbum = null;
    state.drillGenre = null;
    state.drillReturnTab = "search";
    state.countryScanToken++;
    var myToken = state.countryScanToken;

    switchTab("search");
    els.searchInput.value = label;
    state.drillCountry = { code: iso, name: label, artists: [], scanning: true };
    renderRightView();

    ensureAllArtists().then(function (all) {
      if (state.countryScanToken !== myToken || !state.drillCountry) return;
      state.drillCountry.artists = collectCachedCountryArtists(iso);
      renderRightView();

      // Prioritize current artist's similar artists first, then remaining uncached library artists (capped at 25 lookups per open)
      var cur = getCurrentSong();
      var simPromise = (cur && cur.artistId)
        ? subsonicCall("getArtistInfo2.view", { id: cur.artistId, count: 30 })
            .then(function (sr) { return (sr.artistInfo2 && sr.artistInfo2.similarArtist) || []; })
            .catch(function () { return []; })
        : Promise.resolve([]);

      simPromise.then(function (simList) {
        if (state.countryScanToken !== myToken || !state.drillCountry) return;
        var toCheck = [];
        var queued = {};
        function addCandidate(a) {
          if (!a || !a.name) return;
          var k = normalizeArtist(a.name);
          if (!k || queued[k] || Object.prototype.hasOwnProperty.call(state.countryCache, k)) return;
          queued[k] = true;
          toCheck.push(a);
        }
        simList.forEach(addCandidate);
        all.forEach(addCandidate);
        toCheck = toCheck.slice(0, 25);

        var idx = 0;
        function step() {
          if (state.countryScanToken !== myToken || !state.drillCountry || state.activeTab !== "search") return;
          if (idx >= toCheck.length) {
            state.drillCountry.scanning = false;
            renderRightView();
            return;
          }
          var art = toCheck[idx++];
          var k = normalizeArtist(art.name);
          fetch("https://www.theaudiodb.com/api/v1/json/123/search.php?s=" + encodeURIComponent(art.name))
            .then(function (r) { return r.ok ? r.json() : null; })
            .then(function (data) {
              if (!data) return;
              var a = data.artists && data.artists[0];
              var cc = a ? String(a.strCountryCode || "").trim().toUpperCase() : "";
              if (cc.length === 2) {
                state.countryCache[k] = { code: cc, name: String(a.strCountry || cc).trim(), artistName: art.name };
              } else {
                state.countryCache[k] = false;
              }
              saveCountryCache();
              if (state.countryScanToken === myToken && state.drillCountry && cc === iso) {
                state.drillCountry.artists = collectCachedCountryArtists(iso);
                renderRightView();
              }
            })
            .catch(function () {})
            .finally(function () {
              setTimeout(step, 550);
            });
        }
        step();
      });
    });
  }

  function renderCountryDrillDown() {
    var dc = state.drillCountry;
    els.trackList.hidden = false;
    els.cardGrid.hidden = true;
    els.trackList.innerHTML = "";

    var banner = document.createElement("div");
    banner.className = "album-drill-banner";
    var flagUrl = "https://flagcdn.com/w40/" + dc.code.toLowerCase() + ".png";
    banner.innerHTML =
      '<div class="album-drill-meta">' +
        '<img class="artist-flag" style="width:36px;height:26px;cursor:default" src="' + flagUrl + '" alt="' + escapeHtml(dc.name) + '" />' +
        '<div class="t-info"><div class="t-name">Artists from ' + escapeHtml(dc.name) + '</div>' +
        '<div class="t-sub">' + dc.artists.length + (dc.artists.length === 1 ? " artist" : " artists") + (dc.scanning ? " \u2022 scanning library..." : " in your library") + '</div></div>' +
      '</div>';

    var btns = document.createElement("div");
    btns.className = "album-drill-btns";

    var backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "chip-btn";
    backBtn.textContent = "\u2190 Back";
    backBtn.addEventListener("click", function () {
      state.countryScanToken++;
      state.drillCountry = null;
      renderRightView();
    });
    btns.appendChild(backBtn);
    banner.appendChild(btns);

    var frag = document.createDocumentFragment();
    frag.appendChild(banner);

    if (dc.artists.length === 0) {
      var empty = document.createElement("div");
      empty.className = "empty-box";
      empty.innerHTML = dc.scanning
        ? "<h3>Scanning Your Library...</h3><p>Finding artists from " + escapeHtml(dc.name) + ".</p>"
        : "<h3>No Other Artists Found Yet</h3><p>Play more artists to build your country index automatically.</p>";
      frag.appendChild(empty);
    } else {
      dc.artists.forEach(function (art) {
        var row = document.createElement("div");
        row.className = "search-entity-row";
        var imgSrc = art.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: art.coverArt, size: 160 }) : "resources/icon.svg";
        row.innerHTML =
          '<img class="entity-art round" loading="lazy" src="' + imgSrc + '" alt="" />' +
          '<div class="t-info"><div class="t-name">' + escapeHtml(art.name) + '</div><div class="t-sub">' + (art.albumCount ? (art.albumCount + " albums") : escapeHtml(dc.name)) + '</div></div>';
        var acts = document.createElement("div");
        acts.className = "entity-actions";
        if (art.id) {
          var rBtn = document.createElement("button");
          rBtn.type = "button";
          rBtn.className = "radio-chip-btn";
          rBtn.textContent = "Artist Radio";
          rBtn.addEventListener("click", function (e) {
            e.stopPropagation();
            startArtistRadio(art);
          });
          acts.appendChild(rBtn);
        }
        row.appendChild(acts);
        row.addEventListener("click", function () {
          state.countryScanToken++;
          state.drillCountry = null;
          els.searchInput.value = art.name;
          runSearch(art.name);
        });
        frag.appendChild(row);
      });
    }
    els.trackList.appendChild(frag);
  }

  function runSearch(query) {
    state.drillAlbum = null;
    state.drillGenre = null;
    state.drillCountry = null;
    state.countryScanToken++;
    if (!query) {
      state.searchArtists = [];
      state.searchAlbums = [];
      state.searchSongs = [];
      renderRightView();
      return;
    }
    subsonicCall("search3.view", { query: query, artistCount: 6, albumCount: 8, songCount: 25 })
      .then(function (sr) {
        var res = sr.searchResult3 || {};
        state.searchArtists = res.artist || [];
        state.searchAlbums = res.album || [];
        state.searchSongs = res.song || [];
        renderRightView();
      })
      .catch(function () {});
  }

  function openAlbumView(albumId, fallbackName, returnTab) {
    if (!albumId) return;
    state.drillGenre = null;
    state.drillCountry = null;
    var targetTab = returnTab || (state.activeTab === "library" ? "library" : "search");
    state.drillReturnTab = targetTab;
    if (targetTab === "search") {
      switchTab("search");
      els.searchInput.value = fallbackName || "";
    } else {
      state.activeTab = targetTab;
      tabBtns.forEach(function (b) { b.classList.toggle("active", b.dataset.tab === targetTab); });
    }
    subsonicCall("getAlbum.view", { id: albumId })
      .then(function (sr) {
        var alb = sr.album;
        if (!alb) return;
        state.drillAlbum = { album: alb, tracks: alb.song || [] };
        renderRightView();
      })
      .catch(function (e) { showToast("Album load error: " + e.message); });
  }

  function renderAlbumDrillDown() {
    var dAlb = state.drillAlbum.album;
    var dTracks = state.drillAlbum.tracks || [];
    els.trackList.hidden = false;
    els.cardGrid.hidden = true;
    els.trackList.innerHTML = "";

    var banner = document.createElement("div");
    banner.className = "album-drill-banner";
    var artSrc = dAlb.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: dAlb.coverArt, size: 160 }) : "resources/icon.svg";
    banner.innerHTML =
      '<div class="album-drill-meta">' +
        '<img class="entity-art" src="' + artSrc + '" alt="" />' +
        '<div class="t-info"><div class="t-name">' + escapeHtml(dAlb.name) + '</div>' +
        '<div class="t-sub">' + escapeHtml(dAlb.artist || "") + (dAlb.year ? (" \u2022 " + dAlb.year) : "") + " \u2022 " + dTracks.length + ' tracks</div></div>' +
      '</div>';

    var btns = document.createElement("div");
    btns.className = "album-drill-btns";

    var backBtn = document.createElement("button");
    backBtn.type = "button";
    backBtn.className = "chip-btn";
    backBtn.textContent = "\u2190 Back";
    backBtn.addEventListener("click", function () {
      state.drillAlbum = null;
      renderRightView();
    });

    var playAll = document.createElement("button");
    playAll.type = "button";
    playAll.className = "chip-btn active";
    playAll.textContent = "Play Album";
    playAll.addEventListener("click", function () {
      loadTracksAndPlay(dTracks, "Album: " + dAlb.name, false);
    });

    var albRad = document.createElement("button");
    albRad.type = "button";
    albRad.className = "radio-chip-btn";
    albRad.textContent = "Album Radio";
    albRad.addEventListener("click", function () {
      startAlbumRadio(dAlb);
    });

    btns.appendChild(backBtn);
    btns.appendChild(playAll);
    btns.appendChild(albRad);
    banner.appendChild(btns);

    var dFrag = document.createDocumentFragment();
    dFrag.appendChild(banner);
    dTracks.forEach(function (t, i) {
      dFrag.appendChild(buildTrackRow(t, i, false));
    });
    els.trackList.appendChild(dFrag);
  }

  function renderSearchResults() {
    els.trackList.innerHTML = "";

    // Album Drill-Down View (triggered by tapping Album on Now Playing or an Album in Search)
    if (state.drillAlbum) {
      renderAlbumDrillDown();
      return;
    }
    if (state.drillGenre) {
      renderGenreDrillDown();
      return;
    }
    if (state.drillCountry) {
      renderCountryDrillDown();
      return;
    }

    var hasAny = state.searchArtists.length > 0 || state.searchAlbums.length > 0 || state.searchSongs.length > 0;
    if (!hasAny) {
      els.trackList.innerHTML = '<div class="empty-box"><h3>Search Artists, Albums &amp; Tracks</h3><p>Type a name above, then tap any result to play or hit <strong>Radio</strong> to start an AudioMuse sonic mix with a ' + config.minArtistGap + '-song artist gap.</p></div>';
      return;
    }

    var frag = document.createDocumentFragment();

    if (state.searchArtists.length > 0) {
      var lblA = document.createElement("div");
      lblA.className = "search-section-label";
      lblA.textContent = "Artists";
      frag.appendChild(lblA);

      state.searchArtists.forEach(function (art) {
        var row = document.createElement("div");
        row.className = "search-entity-row";
        var imgSrc = art.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: art.coverArt, size: 160 }) : "resources/icon.svg";
        row.innerHTML =
          '<img class="entity-art round" loading="lazy" src="' + imgSrc + '" alt="" />' +
          '<div class="t-info"><div class="t-name">' + escapeHtml(art.name) + '</div><div class="t-sub">' + (art.albumCount || 0) + ' albums</div></div>';
        var acts = document.createElement("div");
        acts.className = "entity-actions";
        var rBtn = document.createElement("button");
        rBtn.type = "button";
        rBtn.className = "radio-chip-btn";
        rBtn.textContent = "Artist Radio";
        rBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          startArtistRadio(art);
        });
        acts.appendChild(rBtn);
        row.appendChild(acts);
        row.addEventListener("click", function () { startArtistRadio(art); });
        frag.appendChild(row);
      });
    }

    if (state.searchAlbums.length > 0) {
      var lblB = document.createElement("div");
      lblB.className = "search-section-label";
      lblB.textContent = "Albums";
      frag.appendChild(lblB);

      state.searchAlbums.forEach(function (alb) {
        var row = document.createElement("div");
        row.className = "search-entity-row";
        var imgSrc = alb.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: alb.coverArt, size: 160 }) : "resources/icon.svg";
        row.innerHTML =
          '<img class="entity-art" loading="lazy" src="' + imgSrc + '" alt="" />' +
          '<div class="t-info"><div class="t-name">' + escapeHtml(alb.name) + '</div><div class="t-sub">' + escapeHtml(alb.artist || "") + (alb.year ? (" \u2022 " + alb.year) : "") + '</div></div>';
        var acts = document.createElement("div");
        acts.className = "entity-actions";
        var rBtn = document.createElement("button");
        rBtn.type = "button";
        rBtn.className = "radio-chip-btn";
        rBtn.textContent = "Album Radio";
        rBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          startAlbumRadio(alb);
        });
        acts.appendChild(rBtn);
        row.appendChild(acts);
        row.addEventListener("click", function () {
          openAlbumView(alb.id, alb.name);
        });
        frag.appendChild(row);
      });
    }

    if (state.searchSongs.length > 0) {
      var lblT = document.createElement("div");
      lblT.className = "search-section-label";
      lblT.textContent = "Tracks";
      frag.appendChild(lblT);

      state.searchSongs.forEach(function (t, i) {
        frag.appendChild(buildTrackRow(t, i, false));
      });
    }

    els.trackList.appendChild(frag);
  }

  function buildTrackRow(t, idx, isQueue) {
    var isCurrent = isQueue && idx === state.currentIndex;
    var row = document.createElement("div");
    row.className = "t-row" + (isCurrent ? " current" : "");
    row.dataset.origIndex = String(idx);

    var dragHandle = document.createElement("button");
    dragHandle.type = "button";
    dragHandle.className = "t-drag";
    dragHandle.title = isQueue ? "Drag to reorder" : "Start Track Radio";
    if (isQueue) {
      dragHandle.innerHTML = '<svg viewBox="0 0 24 24"><path d="M9 5h2v2H9V5zm4 0h2v2h-2V5zM9 11h2v2H9v-2zm4 0h2v2h-2v-2zM9 17h2v2H9v-2zm4 0h2v2h-2v-2z" fill="currentColor"/></svg>';
      if (!isCurrent) bindRowDrag(dragHandle, row, idx);
    } else {
      dragHandle.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 10a2 2 0 1 0 2 2 2 2 0 0 0-2-2zm0-6a8 8 0 0 0-8 8c0 2.21.9 4.21 2.35 5.65l1.42-1.42A5.98 5.98 0 0 1 6 12a6 6 0 0 1 12 0c0 1.66-.67 3.16-1.76 4.24l1.41 1.41A7.96 7.96 0 0 0 20 12a8 8 0 0 0-8-8z" fill="#6ee7b7"/></svg>';
      dragHandle.addEventListener("click", function (e) {
        e.stopPropagation();
        startTrackRadio(t, false);
      });
    }

    var num = document.createElement("div");
    num.className = "t-num";
    num.textContent = isCurrent ? "\u25B6" : String(idx + 1);

    var info = document.createElement("div");
    info.className = "t-info";
    var nm = document.createElement("div");
    nm.className = "t-name";
    nm.textContent = t.title || "Untitled";
    var sub = document.createElement("div");
    sub.className = "t-sub";
    sub.textContent = (t.artist || "") + (t.album ? (" \u2022 " + t.album) : "");
    info.appendChild(nm);
    info.appendChild(sub);

    var dur = document.createElement("div");
    dur.className = "t-dur";
    dur.textContent = formatSec(t.duration || 0);

    var rate = document.createElement("div");
    rate.className = "t-rate";
    rate.addEventListener("click", function (e) { e.stopPropagation(); });

    var favBtn = document.createElement("button");
    favBtn.type = "button";
    favBtn.className = "r-fav" + (t.starred ? " active" : "");
    favBtn.innerHTML = "&#9829;";
    favBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleStarSong(t.id, Boolean(t.starred));
    });
    rate.appendChild(favBtn);

    var curRating = Number(t.userRating) || 0;
    for (var s = 1; s <= 5; s++) {
      (function (starVal) {
        var sb = document.createElement("button");
        sb.type = "button";
        sb.className = "r-star" + (starVal <= curRating ? " lit" : "");
        sb.innerHTML = "&#9733;";
        sb.addEventListener("click", function (e) {
          e.stopPropagation();
          rateSong(t.id, curRating === starVal ? 0 : starVal);
        });
        rate.appendChild(sb);
      })(s);
    }

    var actBtn = document.createElement("button");
    actBtn.type = "button";
    actBtn.className = "t-act";
    if (isQueue) {
      actBtn.title = "Remove from queue";
      actBtn.innerHTML = "&times;";
      actBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        removeFromQueue(idx);
      });
    } else {
      actBtn.title = "Queue next";
      actBtn.textContent = "+";
      actBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var insertAt = Math.max(0, state.currentIndex + 1);
        state.queue.splice(insertAt, 0, t);
        els.queueBadge.textContent = String(state.queue.length);
        saveQueueToServer();
        savePlaybackSnapshot(true);
        showToast("Queued next: " + t.title);
      });
    }

    row.appendChild(dragHandle);
    row.appendChild(num);
    row.appendChild(info);
    row.appendChild(dur);
    row.appendChild(rate);
    row.appendChild(actBtn);

    row.addEventListener("click", function () {
      if (isQueue) {
        playTrackAt(idx, true, 0);
      } else {
        var insertAt = Math.max(0, state.currentIndex + 1);
        state.queue.splice(insertAt, 0, t);
        els.queueBadge.textContent = String(state.queue.length);
        switchTab("queue");
        playTrackAt(insertAt, true, 0);
      }
    });

    return row;
  }

  function removeFromQueue(idx) {
    if (idx < 0 || idx >= state.queue.length) return;
    var wasCurrent = idx === state.currentIndex;
    state.queue.splice(idx, 1);
    if (state.queue.length === 0) {
      audio.pause();
      audio.src = "";
      state.currentIndex = -1;
    } else if (wasCurrent) {
      var nextIdx = Math.min(idx, state.queue.length - 1);
      playTrackAt(nextIdx, state.isPlaying, 0);
    } else if (idx < state.currentIndex) {
      state.currentIndex--;
    }
    els.queueBadge.textContent = String(state.queue.length);
    renderNowPlaying();
    renderRightView();
    saveQueueToServer();
    savePlaybackSnapshot(true);
  }

  function bindRowDrag(handle, row, fromIdx) {
    handle.addEventListener("pointerdown", function (ev) {
      if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === "mouse") return;
      ev.preventDefault();
      ev.stopPropagation();
      handle.setPointerCapture(ev.pointerId);
      row.classList.add("dragging");

      var targetRow = null;
      var dropAfter = false;

      function clearMarkers() {
        var rows = els.trackList.querySelectorAll(".t-row");
        for (var i = 0; i < rows.length; i++) rows[i].classList.remove("drop-above", "drop-below");
      }

      function onMove(e) {
        clearMarkers();
        var vpRect = els.trackViewport.getBoundingClientRect();
        if (e.clientY < vpRect.top + 42) els.trackViewport.scrollTop -= 12;
        else if (e.clientY > vpRect.bottom - 42) els.trackViewport.scrollTop += 12;

        var rows = els.trackList.querySelectorAll(".t-row:not(.dragging)");
        targetRow = null;
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i];
          var rect = r.getBoundingClientRect();
          if (e.clientY >= rect.top && e.clientY <= rect.bottom) {
            targetRow = r;
            dropAfter = e.clientY > rect.top + rect.height / 2;
            r.classList.add(dropAfter ? "drop-below" : "drop-above");
            break;
          }
        }
      }

      function onEnd(e) {
        try { handle.releasePointerCapture(e.pointerId); } catch (err) {}
        handle.removeEventListener("pointermove", onMove);
        handle.removeEventListener("pointerup", onEnd);
        handle.removeEventListener("pointercancel", onEnd);
        row.classList.remove("dragging");
        clearMarkers();

        if (!targetRow) return;
        var toIdx = Number(targetRow.dataset.origIndex);
        if (!isFinite(toIdx) || toIdx < 0 || toIdx === fromIdx) return;

        var currentSongRef = getCurrentSong();
        var moved = state.queue.splice(fromIdx, 1)[0];
        var insertAt = (fromIdx < toIdx) ? (dropAfter ? toIdx : toIdx - 1) : (dropAfter ? toIdx + 1 : toIdx);
        insertAt = Math.max(0, Math.min(state.queue.length, insertAt));
        state.queue.splice(insertAt, 0, moved);

        if (currentSongRef) {
          state.currentIndex = state.queue.indexOf(currentSongRef);
        }
        renderRightView();
        saveQueueToServer();
        savePlaybackSnapshot(true);
        showToast("Queue reordered");
      }

      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onEnd);
      handle.addEventListener("pointercancel", onEnd);
    });
  }

  function dailyHash(str) {
    var h = 2166136261;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }

  function getTodayKey() {
    var d = new Date();
    return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
  }

  function ensureLibrarySection(sec) {
    if (!state.ndConnected) return;
    if (state.libLoaded[sec]) return;
    state.libLoaded[sec] = "loading";

    if (sec === "newest") {
      subsonicCall("getAlbumList2.view", { type: "newest", size: 36 })
        .then(function (sr) {
          state.libNewest = (sr.albumList2 && sr.albumList2.album) || [];
          state.libLoaded.newest = true;
          if (state.activeTab === "library" && state.librarySection === "newest") renderRightView();
        })
        .catch(function () { state.libLoaded.newest = false; });
    } else if (sec === "recent") {
      subsonicCall("getAlbumList2.view", { type: "recent", size: 36 })
        .then(function (sr) {
          state.libRecent = (sr.albumList2 && sr.albumList2.album) || [];
          state.libLoaded.recent = true;
          if (state.activeTab === "library" && state.librarySection === "recent") renderRightView();
        })
        .catch(function () { state.libLoaded.recent = false; });
    } else if (sec === "frequent") {
      subsonicCall("getAlbumList2.view", { type: "frequent", size: 36 })
        .then(function (sr) {
          state.libFrequent = (sr.albumList2 && sr.albumList2.album) || [];
          state.libLoaded.frequent = true;
          if (state.activeTab === "library" && state.librarySection === "frequent") renderRightView();
        })
        .catch(function () { state.libLoaded.frequent = false; });
    } else if (sec === "random") {
      subsonicCall("getAlbumList2.view", { type: "random", size: 36 })
        .then(function (sr) {
          state.libRandom = (sr.albumList2 && sr.albumList2.album) || [];
          state.libLoaded.random = true;
          if (state.activeTab === "library" && state.librarySection === "random") renderRightView();
        })
        .catch(function () { state.libLoaded.random = false; });
    } else if (sec === "favorites" || sec === "mixes") {
      Promise.all([
        subsonicCall("getStarred2.view", {}).catch(function () { return {}; }),
        state.libFrequent.length > 0
          ? Promise.resolve({ albumList2: { album: state.libFrequent } })
          : subsonicCall("getAlbumList2.view", { type: "frequent", size: 16 }).catch(function () { return {}; }),
        state.libRecent.length > 0
          ? Promise.resolve({ albumList2: { album: state.libRecent } })
          : subsonicCall("getAlbumList2.view", { type: "recent", size: 16 }).catch(function () { return {}; })
      ]).then(function (res) {
        var st = res[0].starred2 || {};
        state.libStarredAlbums = st.album || [];
        state.libStarredSongs = st.song || [];
        if (state.libFrequent.length === 0) state.libFrequent = (res[1].albumList2 && res[1].albumList2.album) || [];
        if (state.libRecent.length === 0) state.libRecent = (res[2].albumList2 && res[2].albumList2.album) || [];
        state.libLoaded.favorites = true;
        state.libLoaded.mixes = true;
        if (state.activeTab === "library") renderRightView();
      });
    }
  }

  function pickDailyMixSeeds() {
    var today = getTodayKey();
    var candidates = [];
    var seenArtists = {};

    // Prefer starred songs first, then frequent & recent albums
    var starred = state.libStarredSongs.slice();
    starred.sort(function (a, b) {
      return dailyHash(today + ":" + (a.id || "")) - dailyHash(today + ":" + (b.id || ""));
    });
    for (var i = 0; i < starred.length && candidates.length < 3; i++) {
      var s = starred[i];
      var ak = normalizeArtist(s.artist);
      if (!ak || seenArtists[ak]) continue;
      seenArtists[ak] = true;
      candidates.push({ kind: "song", item: s, title: s.artist || s.title, sub: "Inspired by " + (s.title || s.artist), coverArt: s.coverArt });
    }

    var albums = state.libFrequent.concat(state.libRecent);
    albums.sort(function (a, b) {
      return dailyHash(today + ":alb:" + (a.id || "")) - dailyHash(today + ":alb:" + (b.id || ""));
    });
    for (var j = 0; j < albums.length && candidates.length < 3; j++) {
      var alb = albums[j];
      var ak2 = normalizeArtist(alb.artist);
      if (!ak2 || seenArtists[ak2]) continue;
      seenArtists[ak2] = true;
      candidates.push({ kind: "album", item: alb, title: alb.artist || alb.name, sub: "Inspired by " + (alb.name || alb.artist), coverArt: alb.coverArt });
    }
    return candidates;
  }

  function startDailyMix(seed, mixNum) {
    if (!seed) {
      startDiscoveryMix();
      return;
    }
    if (seed.kind === "song" && seed.item && seed.item.id) {
      showToast("Building Daily Mix " + mixNum + "...");
      startTrackRadio(seed.item);
    } else if (seed.kind === "album" && seed.item && seed.item.id) {
      showToast("Building Daily Mix " + mixNum + "...");
      startAlbumRadio(seed.item);
    } else {
      startDiscoveryMix();
    }
  }

  function startFavoritesMix() {
    var songs = state.libStarredSongs.slice();
    if (songs.length === 0) {
      showToast("No favorite tracks yet");
      return;
    }
    // Fisher-Yates shuffle before artist-cooldown spread
    for (var i = songs.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = songs[i]; songs[i] = songs[j]; songs[j] = tmp;
    }
    var spread = spreadByArtistGap(songs, config.minArtistGap, [], {}, songs.length);
    loadTracksAndPlay(spread, "Favorites Mix (" + spread.length + " tracks)", false);
  }

  function startTopRatedMix() {
    showToast("Building Top Rated Mix...");
    subsonicCall("getAlbumList2.view", { type: "highest", size: 12 })
      .then(function (sr) {
        var albs = (sr.albumList2 && sr.albumList2.album) || [];
        var fetches = albs.slice(0, 8).map(function (a) {
          return subsonicCall("getAlbum.view", { id: a.id })
            .then(function (r) { return (r.album && r.album.song) || []; })
            .catch(function () { return []; });
        });
        return Promise.all(fetches);
      })
      .then(function (lists) {
        var pool = [];
        var seen = {};
        lists.forEach(function (arr) {
          arr.forEach(function (t) {
            if (t && t.id && !seen[t.id] && (Number(t.userRating) >= 4 || lists.length <= 2)) {
              seen[t.id] = true;
              pool.push(t);
            }
          });
        });
        if (pool.length < 10) {
          lists.forEach(function (arr) {
            arr.forEach(function (t) {
              if (t && t.id && !seen[t.id]) { seen[t.id] = true; pool.push(t); }
            });
          });
        }
        if (pool.length === 0) {
          showToast("No rated tracks found yet");
          return;
        }
        for (var i = pool.length - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1));
          var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
        }
        var spread = spreadByArtistGap(pool, config.minArtistGap, [], {}, Math.min(40, pool.length));
        loadTracksAndPlay(spread, "Top Rated Mix (" + spread.length + " tracks)", false);
      })
      .catch(function (e) { showToast("Top Rated error: " + e.message); });
  }

  function startDiscoveryMix() {
    showToast("Building Discovery Radio...");
    subsonicCall("getRandomSongs.view", { size: 45 })
      .then(function (sr) {
        var songs = (sr.randomSongs && sr.randomSongs.song) || [];
        if (songs.length === 0) {
          showToast("No tracks found");
          return;
        }
        var spread = spreadByArtistGap(songs, config.minArtistGap, [], {}, Math.min(35, songs.length));
        state.infiniteRadio = true;
        updateRadioPills();
        loadTracksAndPlay(spread, "Discovery Radio (" + spread.length + " tracks)", true);
      })
      .catch(function (e) { showToast("Discovery error: " + e.message); });
  }

  function renderLibraryView() {
    if (state.drillAlbum && state.drillReturnTab === "library") {
      renderAlbumDrillDown();
      return;
    }

    var sec = state.librarySection || "mixes";
    if (!state.libLoaded[sec]) {
      ensureLibrarySection(sec);
      els.trackList.hidden = false;
      els.cardGrid.hidden = true;
      els.trackList.innerHTML = '<div class="empty-box"><h3>Loading Library...</h3></div>';
      return;
    }

    if (sec === "mixes") {
      renderDailyMixes();
    } else if (sec === "newest") {
      renderAlbumGrid(state.libNewest, "No Recently Added Albums");
    } else if (sec === "recent") {
      renderAlbumGrid(state.libRecent, "No Recently Played Albums");
    } else if (sec === "frequent") {
      renderAlbumGrid(state.libFrequent, "No Most Played Albums");
    } else if (sec === "random") {
      renderAlbumGrid(state.libRandom, "No Random Albums");
    } else if (sec === "favorites") {
      renderFavoritesView();
    }
  }

  function renderDailyMixes() {
    els.trackList.hidden = true;
    els.cardGrid.hidden = false;
    els.cardGrid.innerHTML = "";

    var seeds = pickDailyMixSeeds();
    var cards = [
      {
        cls: "mix-1",
        pill: "Daily Mix 1",
        title: seeds[0] ? seeds[0].title : "Sonic Mix 1",
        sub: seeds[0] ? (seeds[0].sub + " \u2022 AudioMuse Radio") : "AudioMuse sonic mix with " + config.minArtistGap + "-song artist gap",
        coverArt: seeds[0] ? seeds[0].coverArt : null,
        onClick: function () { startDailyMix(seeds[0], 1); }
      },
      {
        cls: "mix-2",
        pill: "Daily Mix 2",
        title: seeds[1] ? seeds[1].title : "Sonic Mix 2",
        sub: seeds[1] ? (seeds[1].sub + " \u2022 AudioMuse Radio") : "AudioMuse sonic mix with " + config.minArtistGap + "-song artist gap",
        coverArt: seeds[1] ? seeds[1].coverArt : null,
        onClick: function () { startDailyMix(seeds[1], 2); }
      },
      {
        cls: "mix-3",
        pill: "Daily Mix 3",
        title: seeds[2] ? seeds[2].title : "Sonic Mix 3",
        sub: seeds[2] ? (seeds[2].sub + " \u2022 AudioMuse Radio") : "AudioMuse sonic mix with " + config.minArtistGap + "-song artist gap",
        coverArt: seeds[2] ? seeds[2].coverArt : null,
        onClick: function () { startDailyMix(seeds[2], 3); }
      },
      {
        cls: "mix-fav",
        pill: "Favorites",
        title: "Favorites Mix",
        sub: state.libStarredSongs.length > 0
          ? (state.libStarredSongs.length + " loved tracks shuffled with " + config.minArtistGap + "-song artist gap")
          : "Tap the heart on tracks to build your Favorites Mix",
        coverArt: state.libStarredSongs[0] ? state.libStarredSongs[0].coverArt : null,
        onClick: startFavoritesMix
      },
      {
        cls: "mix-top",
        pill: "Top Rated",
        title: "Top Rated Mix",
        sub: "Your 4\u2605 & 5\u2605 rated music with " + config.minArtistGap + "-song artist gap",
        coverArt: state.libFrequent[0] ? state.libFrequent[0].coverArt : null,
        onClick: startTopRatedMix
      },
      {
        cls: "mix-disc",
        pill: "\u221e Discovery",
        title: "Discovery Radio",
        sub: "Fresh random cuts from your library + infinite AudioMuse Radio",
        coverArt: state.libRecent[0] ? state.libRecent[0].coverArt : null,
        onClick: startDiscoveryMix
      }
    ];

    var frag = document.createDocumentFragment();
    cards.forEach(function (c) {
      var el = document.createElement("div");
      el.className = "mix-card " + c.cls;
      var artHtml = c.coverArt
        ? '<img class="mix-art-mini" loading="lazy" src="' + buildSubsonicUrl("getCoverArt.view", { id: c.coverArt, size: 120 }) + '" alt="" />'
        : "";
      el.innerHTML =
        '<div class="mix-top-row"><span class="mix-pill">' + escapeHtml(c.pill) + '</span>' + artHtml + '</div>' +
        '<div><div class="mix-title">' + escapeHtml(c.title) + '</div><div class="mix-sub">' + escapeHtml(c.sub) + '</div></div>';
      el.addEventListener("click", c.onClick);
      frag.appendChild(el);
    });
    els.cardGrid.appendChild(frag);
  }

  function renderAlbumGrid(albums, emptyTitle) {
    els.trackList.hidden = true;
    els.cardGrid.hidden = false;
    els.cardGrid.innerHTML = "";
    if (!albums || albums.length === 0) {
      els.cardGrid.innerHTML = '<div class="empty-box"><h3>' + escapeHtml(emptyTitle) + '</h3></div>';
      return;
    }
    var frag = document.createDocumentFragment();
    albums.forEach(function (alb) {
      var card = document.createElement("div");
      card.className = "media-card";
      var artSrc = alb.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: alb.coverArt, size: 300 }) : "resources/icon.svg";
      card.innerHTML =
        '<img class="media-card-art" loading="lazy" src="' + artSrc + '" alt="" />' +
        '<div class="media-card-title">' + escapeHtml(alb.name || "Untitled") + '</div>' +
        '<div class="media-card-sub">' + escapeHtml((alb.artist || "") + (alb.year ? (" \u2022 " + alb.year) : "")) + '</div>';
      card.addEventListener("click", function () {
        openAlbumView(alb.id, alb.name, "library");
      });
      frag.appendChild(card);
    });
    els.cardGrid.appendChild(frag);
  }

  function renderFavoritesView() {
    els.trackList.hidden = false;
    els.cardGrid.hidden = true;
    els.trackList.innerHTML = "";

    var songs = state.libStarredSongs || [];
    var albums = state.libStarredAlbums || [];

    if (songs.length === 0 && albums.length === 0) {
      els.trackList.innerHTML = '<div class="empty-box"><h3>No Favorites Yet</h3><p>Tap the heart icon on any track to save it here.</p></div>';
      return;
    }

    var frag = document.createDocumentFragment();

    if (songs.length > 0) {
      var bar = document.createElement("div");
      bar.className = "lib-action-bar";
      bar.innerHTML = '<div class="search-section-label">Favorite Tracks (' + songs.length + ')</div>';
      var btns = document.createElement("div");
      btns.className = "lib-action-btns";

      var playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "chip-btn active";
      playBtn.textContent = "Play Favorites";
      playBtn.addEventListener("click", startFavoritesMix);

      btns.appendChild(playBtn);
      bar.appendChild(btns);
      frag.appendChild(bar);
    }

    if (albums.length > 0) {
      var lblA = document.createElement("div");
      lblA.className = "search-section-label";
      lblA.textContent = "Favorite Albums (" + albums.length + ")";
      frag.appendChild(lblA);

      albums.forEach(function (alb) {
        var row = document.createElement("div");
        row.className = "search-entity-row";
        var imgSrc = alb.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: alb.coverArt, size: 160 }) : "resources/icon.svg";
        row.innerHTML =
          '<img class="entity-art" loading="lazy" src="' + imgSrc + '" alt="" />' +
          '<div class="t-info"><div class="t-name">' + escapeHtml(alb.name) + '</div><div class="t-sub">' + escapeHtml((alb.artist || "") + (alb.year ? (" \u2022 " + alb.year) : "")) + '</div></div>';
        var acts = document.createElement("div");
        acts.className = "entity-actions";
        var rBtn = document.createElement("button");
        rBtn.type = "button";
        rBtn.className = "radio-chip-btn";
        rBtn.textContent = "Album Radio";
        rBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          startAlbumRadio(alb);
        });
        acts.appendChild(rBtn);
        row.appendChild(acts);
        row.addEventListener("click", function () { openAlbumView(alb.id, alb.name, "library"); });
        frag.appendChild(row);
      });
    }

    if (songs.length > 0) {
      songs.forEach(function (t, i) {
        frag.appendChild(buildTrackRow(t, i, false));
      });
    }

    els.trackList.appendChild(frag);
  }

  function renderPlaylistsGrid() {
    els.cardGrid.innerHTML = "";
    if (state.playlists.length === 0) {
      els.cardGrid.innerHTML = '<div class="empty-box"><h3>No Playlists Found</h3></div>';
      return;
    }
    var frag = document.createDocumentFragment();
    state.playlists.forEach(function (pl) {
      var card = document.createElement("div");
      card.className = "media-card";
      var artSrc = pl.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: pl.coverArt, size: 300 }) : "resources/icon.svg";
      card.innerHTML =
        '<img class="media-card-art" loading="lazy" src="' + artSrc + '" alt="" />' +
        '<div class="media-card-title">' + escapeHtml(pl.name) + "</div>" +
        '<div class="media-card-sub">' + (pl.songCount || 0) + " tracks</div>";
      card.addEventListener("click", function () {
        subsonicCall("getPlaylist.view", { id: pl.id })
          .then(function (sr) {
            var tracks = (sr.playlist && sr.playlist.entry) || [];
            // Apply artist-cooldown spreading so smart playlists / mixes don't repeat artists within minArtistGap songs
            var spread = spreadByArtistGap(tracks, config.minArtistGap, [], {}, tracks.length);
            loadTracksAndPlay(spread, "Playlist: " + pl.name, false);
          })
          .catch(function (e) { showToast("Playlist error: " + e.message); });
      });
      frag.appendChild(card);
    });
    els.cardGrid.appendChild(frag);
  }

  function switchTab(tab) {
    if (!tab) return;
    state.activeTab = tab;
    if (tab === "library") {
      state.drillAlbum = null;
      ensureLibrarySection(state.librarySection || "mixes");
    }
    tabBtns.forEach(function (b) { b.classList.toggle("active", b.dataset.tab === tab); });
    renderRightView({ scrollToCurrent: tab === "queue" });
    if (tab === "search") setTimeout(function () { els.searchInput.focus(); }, 60);
  }

  // ---------------- SLEEP TIMER WITH 30s VOLUME FADE ----------------
  function startSleepMinutes(min) {
    cancelSleep(true);
    state.sleepMode = "countdown";
    state.sleepEndsAt = Date.now() + min * 60 * 1000;
    updateSleepUi();
    showToast("Sleep timer: " + min + " min");
  }

  function startSleepEot() {
    cancelSleep(true);
    state.sleepMode = "eot";
    state.sleepEndsAt = 0;
    updateSleepUi();
    showToast("Will pause at end of current track");
  }

  function cancelSleep(silent) {
    if (state.sleepFading && state.sleepPreFadeVol !== null) {
      setVolume(state.sleepPreFadeVol, false);
    }
    state.sleepMode = null;
    state.sleepEndsAt = 0;
    state.sleepFading = false;
    state.sleepPreFadeVol = null;
    updateSleepUi();
    if (!silent) showToast("Sleep timer canceled");
  }

  function triggerSleepPause() {
    var restoreVol = state.sleepPreFadeVol;
    audio.pause();
    state.sleepMode = null;
    state.sleepEndsAt = 0;
    state.sleepFading = false;
    state.sleepPreFadeVol = null;
    updateSleepUi();
    showToast("Sleep timer paused playback");
    if (restoreVol !== null && restoreVol > 0) {
      setTimeout(function () { setVolume(restoreVol, false); }, 1000);
    }
  }

  function updateSleepUi() {
    if (!state.sleepMode) {
      els.btnSleep.classList.remove("active");
      els.sleepLabel.textContent = "Sleep";
      els.sleepBanner.hidden = true;
      return;
    }
    els.btnSleep.classList.add("active");
    els.sleepBanner.hidden = false;
    if (state.sleepMode === "eot") {
      els.sleepLabel.textContent = "After Track";
      els.sleepBigTime.textContent = "Pauses after current track";
      return;
    }
    var remSec = Math.max(0, (state.sleepEndsAt - Date.now()) / 1000);
    if (remSec <= 0.25) {
      triggerSleepPause();
      return;
    }
    if (config.fadeOnSleep && remSec <= 30 && state.isPlaying) {
      if (!state.sleepFading) {
        state.sleepFading = true;
        state.sleepPreFadeVol = config.volume > 0 ? config.volume : state.preMuteVol;
      }
      setVolume(Math.max(1, Math.round((remSec / 30) * state.sleepPreFadeVol)), false);
    }
    var txt = formatSec(Math.ceil(remSec));
    els.sleepLabel.textContent = txt;
    els.sleepBigTime.textContent = txt;
  }

  // ---------------- UI EVENTS ----------------
  function openNdModal() {
    els.inpNdUrl.value = config.navidromeUrl || "http://localhost:4533";
    els.inpNdUser.value = config.navidromeUser || "";
    els.inpNdPass.value = config.navidromePass || "";
    if (els.inpArtistGap) els.inpArtistGap.value = String(config.minArtistGap != null ? config.minArtistGap : 5);
    if (els.inpCrossfade) els.inpCrossfade.value = String(config.crossfadeSec != null ? config.crossfadeSec : 3);
    if (els.inpAccent) els.inpAccent.value = config.accentColor || "#f97316";
    Array.prototype.slice.call(document.querySelectorAll(".theme-swatch")).forEach(function (sw) {
      sw.classList.toggle("active", (sw.dataset.color || "").toLowerCase() === (config.accentColor || "").toLowerCase());
    });
    els.ndErrMsg.textContent = state.ndError || "";
    els.ndModal.hidden = false;
  }

  function bindEvents() {
    els.btnPlay.addEventListener("click", togglePlayPause);
    els.btnPrev.addEventListener("click", playPrev);
    els.btnNext.addEventListener("click", function () { playNext(false); });
    els.btnShuffle.addEventListener("click", function () {
      state.shuffle = !state.shuffle;
      renderTransport();
      savePlaybackSnapshot(true);
      showToast(state.shuffle ? "Shuffle ON" : "Shuffle OFF");
    });
    els.btnRepeat.addEventListener("click", function () {
      state.repeat = state.repeat === "none" ? "all" : (state.repeat === "all" ? "one" : "none");
      renderTransport();
      savePlaybackSnapshot(true);
      showToast("Repeat: " + state.repeat.toUpperCase());
    });

    // Now Playing 1-tap AudioMuse Radio
    els.btnRadio.addEventListener("click", function () {
      var cur = getCurrentSong();
      if (!cur) {
        showToast("Play a track or use Search to start a Radio");
        return;
      }
      startTrackRadio(cur, true);
    });

    els.btnInfRadio.addEventListener("click", function () {
      state.infiniteRadio = !state.infiniteRadio;
      updateRadioPills();
      savePlaybackSnapshot(true);
      showToast(state.infiniteRadio ? "Infinite Radio ON" : "Infinite Radio OFF");
    });

    els.btnFav.addEventListener("click", function () {
      var cur = getCurrentSong();
      if (cur) toggleStarSong(cur.id, Boolean(cur.starred));
    });
    starBtns.forEach(function (btn) {
      btn.addEventListener("click", function () {
        var cur = getCurrentSong();
        if (!cur) return;
        var v = Number(btn.dataset.star);
        rateSong(cur.id, (Number(cur.userRating) || 0) === v ? 0 : v);
      });
    });
    els.btnClearStar.addEventListener("click", function () {
      var cur = getCurrentSong();
      if (cur) rateSong(cur.id, 0);
    });

    // Real Seek Slider
    els.progressSlider.addEventListener("input", function () {
      state.isScrubbing = true;
      renderProgressBar();
    });
    function commitSeek() {
      if (!state.isScrubbing) return;
      var target = Number(els.progressSlider.value) || 0;
      state.isScrubbing = false;
      state.pendingResumeSeekSec = 0;
      if (isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = Math.max(0, Math.min(audio.duration, target));
      }
      renderProgressBar();
      savePlaybackSnapshot(true);
    }
    els.progressSlider.addEventListener("change", commitSeek);
    els.progressSlider.addEventListener("pointerup", commitSeek);
    els.btnTimeTotal.addEventListener("click", function () {
      state.showRemaining = !state.showRemaining;
      renderProgressBar();
    });

    // Tabs
    tabBtns.forEach(function (b) {
      b.addEventListener("click", function () { switchTab(b.dataset.tab); });
    });

    // XL 3rd-panel Lyrics / Visualizer / Related toggle
    libChipBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        var nextSec = b.dataset.lib || "mixes";
        // Tapping Random again re-rolls a fresh set of random albums!
        if (nextSec === "random" && state.librarySection === "random") {
          state.libLoaded.random = false;
        }
        state.librarySection = nextSec;
        state.drillAlbum = null;
        libChipBtns.forEach(function (x) { x.classList.toggle("active", x === b); });
        ensureLibrarySection(state.librarySection);
        renderRightView();
      });
    });

    xlModeBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        setXlMode(b.dataset.xlMode || "lyrics");
      });
    });

    // Visualizer preset chips + tap-canvas-to-cycle
    vizChipBtns.forEach(function (b) {
      b.addEventListener("click", function () {
        setVizPreset(b.dataset.viz, true);
        updateXlHeaderBadge();
      });
    });
    if (els.vizXlCanvas) {
      els.vizXlCanvas.addEventListener("click", function () {
        var idx = VIZ_ORDER.indexOf(config.vizPreset || "winamp");
        var next = VIZ_ORDER[(idx + 1) % VIZ_ORDER.length];
        setVizPreset(next, true);
        updateXlHeaderBadge();
        showToast("Visualizer: " + next.toUpperCase());
      });
    }

    [els.xlLyricsView, els.lyricsTabView].forEach(function (c) {
      if (c) {
        c.addEventListener("scroll", function () {
          state.lastLyricScrollAt = Date.now();
        }, { passive: true });
      }
    });

    // Tap Country Flag to browse artists from that country
    if (els.artistFlag) {
      els.artistFlag.addEventListener("click", function () {
        if (!state.currentCountry || !state.currentCountry.code) return;
        openCountryView(state.currentCountry.code, state.currentCountry.name);
      });
    }

    // Tap Artist or Album on Now Playing to jump straight to their catalog
    els.songArtist.addEventListener("click", function () {
      var cur = getCurrentSong();
      if (!cur || !cur.artist) return;
      switchTab("search");
      els.searchInput.value = cur.artist;
      runSearch(cur.artist);
    });
    els.songAlbum.addEventListener("click", function () {
      var cur = getCurrentSong();
      if (!cur) return;
      if (cur.albumId) {
        openAlbumView(cur.albumId, cur.album || "");
      } else if (cur.album) {
        switchTab("search");
        els.searchInput.value = cur.album;
        runSearch(cur.album);
      }
    });

    // Search Artists + Albums + Tracks
    var searchTimer = null;
    els.searchInput.addEventListener("input", function () {
      if (searchTimer) clearTimeout(searchTimer);
      var q = els.searchInput.value.trim();
      searchTimer = setTimeout(function () { runSearch(q); }, 280);
    });
    els.btnSearchClear.addEventListener("click", function () {
      els.searchInput.value = "";
      runSearch("");
    });

    // Navidrome login & refresh
    els.btnNdStatus.addEventListener("click", openNdModal);
    els.btnRefresh.addEventListener("click", function () {
      connectNavidrome();
      showToast("Refreshed Navidrome");
    });
    els.ndForm.addEventListener("submit", function (e) {
      e.preventDefault();
      config.navidromeUrl = els.inpNdUrl.value.trim() || "http://localhost:4533";
      config.navidromeUser = els.inpNdUser.value.trim();
      config.navidromePass = els.inpNdPass.value;
      if (els.inpArtistGap) config.minArtistGap = Math.max(0, Math.min(10, Number(els.inpArtistGap.value) || 0));
      if (els.inpCrossfade) config.crossfadeSec = Math.max(0, Math.min(8, Number(els.inpCrossfade.value) || 0));
      if (els.inpAccent && els.inpAccent.value) config.accentColor = els.inpAccent.value;
      saveLocal();
      applyTheme();
      drawWaveform(state.waveformProgress);
      els.ndModal.hidden = true;
      connectNavidrome();
    });

    // Live theme color swatches & custom color picker
    Array.prototype.slice.call(document.querySelectorAll(".theme-swatch")).forEach(function (sw) {
      sw.addEventListener("click", function () {
        var col = sw.dataset.color;
        if (!col) return;
        config.accentColor = col;
        if (els.inpAccent) els.inpAccent.value = col;
        Array.prototype.slice.call(document.querySelectorAll(".theme-swatch")).forEach(function (x) {
          x.classList.toggle("active", x === sw);
        });
        saveLocal();
        applyTheme();
        drawWaveform(state.waveformProgress);
      });
    });
    if (els.inpAccent) {
      els.inpAccent.addEventListener("input", function () {
        config.accentColor = els.inpAccent.value;
        Array.prototype.slice.call(document.querySelectorAll(".theme-swatch")).forEach(function (x) {
          x.classList.toggle("active", (x.dataset.color || "").toLowerCase() === (config.accentColor || "").toLowerCase());
        });
        saveLocal();
        applyTheme();
        drawWaveform(state.waveformProgress);
      });
    }

    // Desktop WebView2 window controls & auto-update pill (hidden in iCUE Widget Mode)
    var winCtrls = $("win-ctrls");
    var btnUpdateApp = $("btn-update-app");
    if (winCtrls && window.chrome && window.chrome.webview) {
      winCtrls.hidden = false;
      var bMin = $("btn-win-min");
      var bFs = $("btn-win-fs");
      var bClose = $("btn-win-close");
      if (bMin) bMin.addEventListener("click", function () { window.chrome.webview.postMessage("minimize"); });
      if (bFs) bFs.addEventListener("click", function () { window.chrome.webview.postMessage("toggle-fullscreen"); });
      if (bClose) bClose.addEventListener("click", function () { window.chrome.webview.postMessage("close"); });
    }
    window.__ndEdgeOnUpdateAvailable = function (info) {
      if (!btnUpdateApp || !info || !info.tag) return;
      btnUpdateApp.textContent = "\u2191 " + info.tag;
      btnUpdateApp.dataset.tag = info.tag;
      btnUpdateApp.disabled = false;
      btnUpdateApp.hidden = false;
    };
    if (btnUpdateApp) {
      btnUpdateApp.addEventListener("click", function () {
        var tag = btnUpdateApp.dataset.tag;
        if (!tag || !(window.chrome && window.chrome.webview)) return;
        btnUpdateApp.disabled = true;
        btnUpdateApp.textContent = "Updating...";
        showToast("Downloading " + tag + "...");
        window.chrome.webview.postMessage("install-update:" + tag);
      });
    }

    // Sleep modal
    els.btnSleep.addEventListener("click", function () {
      els.chkSleepFade.checked = Boolean(config.fadeOnSleep);
      updateSleepUi();
      els.sleepModal.hidden = false;
    });
    Array.prototype.slice.call(document.querySelectorAll(".preset-btn[data-min]")).forEach(function (b) {
      b.addEventListener("click", function () {
        startSleepMinutes(Number(b.dataset.min));
        els.sleepModal.hidden = true;
      });
    });
    els.btnSleepEot.addEventListener("click", function () {
      startSleepEot();
      els.sleepModal.hidden = true;
    });
    els.btnSleepPlus10.addEventListener("click", function () {
      if (state.sleepMode === "countdown") state.sleepEndsAt += 10 * 60 * 1000;
      else startSleepMinutes(10);
      updateSleepUi();
    });
    els.btnSleepStop.addEventListener("click", function () { cancelSleep(false); });
    els.chkSleepFade.addEventListener("change", function () {
      config.fadeOnSleep = els.chkSleepFade.checked;
      saveLocal();
    });

    Array.prototype.slice.call(document.querySelectorAll("[data-close]")).forEach(function (b) {
      b.addEventListener("click", function () {
        var el = $(b.dataset.close);
        if (el) el.hidden = true;
      });
    });
    [els.sleepModal, els.ndModal].forEach(function (m) {
      m.addEventListener("click", function (e) {
        if (e.target === m) m.hidden = true;
      });
    });
  }

  // ---------------- iCUE LEXICAL GLOBALS ----------------
  function applyIcueProps(payloadSettings, isLiveUpdate) {
    var merged = {};
    try { if (typeof navidromeUrl !== "undefined") merged.navidromeUrl = navidromeUrl; } catch (e) {}
    try { if (typeof navidromeUser !== "undefined") merged.navidromeUser = navidromeUser; } catch (e) {}
    try { if (typeof navidromePass !== "undefined") merged.navidromePass = navidromePass; } catch (e) {}
    try { if (typeof accentColor !== "undefined") merged.accentColor = accentColor; } catch (e) {}
    try { if (typeof bgOpacity !== "undefined") merged.bgOpacity = bgOpacity; } catch (e) {}
    try { if (typeof minArtistGap !== "undefined") merged.minArtistGap = minArtistGap; } catch (e) {}
    try { if (typeof crossfadeSec !== "undefined") merged.crossfadeSec = crossfadeSec; } catch (e) {}
    if (payloadSettings && typeof payloadSettings === "object") Object.assign(merged, payloadSettings);

    var changedCreds = false;
    if (typeof merged.navidromeUrl === "string" && merged.navidromeUrl.trim()) {
      if (merged.navidromeUrl.trim() !== config.navidromeUrl) changedCreds = true;
      config.navidromeUrl = merged.navidromeUrl.trim();
    }
    if (typeof merged.navidromeUser === "string" && (isLiveUpdate || merged.navidromeUser.trim() !== "")) {
      if (merged.navidromeUser.trim() !== config.navidromeUser) changedCreds = true;
      config.navidromeUser = merged.navidromeUser.trim();
    }
    if (typeof merged.navidromePass === "string" && (isLiveUpdate || merged.navidromePass !== "")) {
      if (merged.navidromePass !== config.navidromePass) changedCreds = true;
      config.navidromePass = merged.navidromePass;
    }
    if (typeof merged.accentColor === "string" && merged.accentColor) config.accentColor = merged.accentColor;
    if (typeof merged.bgOpacity === "number" && isFinite(merged.bgOpacity)) config.bgOpacity = merged.bgOpacity;
    if (typeof merged.minArtistGap === "number" && isFinite(merged.minArtistGap)) config.minArtistGap = merged.minArtistGap;
    if (typeof merged.crossfadeSec === "number" && isFinite(merged.crossfadeSec)) config.crossfadeSec = merged.crossfadeSec;

    saveLocal();
    applyTheme();
    drawWaveform(state.waveformProgress);
    if (changedCreds || !state.ndConnected) connectNavidrome();
  }

  window.__ndEdgeApplyIcue = applyIcueProps;

  // ---------------- BOOTSTRAP ----------------
  loadLocal();
  loadCountryCache();
  applyTheme();
  setVizPreset(config.vizPreset || "winamp", false);
  setVolume(100, false);
  bindEvents();
  renderNowPlaying();
  renderRightView();

  applyIcueProps(typeof iCUE_settings !== "undefined" ? iCUE_settings : null, false);
  connectNavidrome();
  requestAnimationFrame(vizAnimationLoop);

  window.addEventListener("resize", function () {
    drawWaveform(state.waveformProgress);
  });

  setInterval(function () {
    if (state.sleepMode === "countdown") updateSleepUi();
  }, 500);
})();
