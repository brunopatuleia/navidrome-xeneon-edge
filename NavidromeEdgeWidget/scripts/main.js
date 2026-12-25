/* Navidrome Edge v2.0 - Direct Navidrome Audio Player for Corsair XENEON EDGE */
(function () {
  "use strict";

  var STORAGE_KEY = "navidrome_edge_v2";

  var config = {
    navidromeUrl: "http://localhost:4533",
    navidromeUser: "",
    navidromePass: "",
    accentColor: "#38bdf8",
    bgOpacity: 94,
    volume: 80,
    fadeOnSleep: true
  };

  var audio = new Audio();
  audio.preload = "auto";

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
    // Library tabs
    activeTab: "queue", // 'queue' | 'playlists' | 'albums' | 'search'
    albumSort: "recent",
    playlists: [],
    albums: [],
    searchSongs: [],
    // Sleep timer
    sleepMode: null, // null | 'countdown' | 'eot'
    sleepEndsAt: 0,
    sleepFading: false,
    sleepPreFadeVol: null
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
    songTitle: $("song-title"),
    songArtist: $("song-artist"),
    songAlbum: $("song-album"),
    btnFav: $("btn-fav"),
    btnClearStar: $("btn-clear-star"),
    timeElapsed: $("time-elapsed"),
    progressSlider: $("progress-slider"),
    progressFill: $("progress-fill"),
    btnTimeTotal: $("btn-time-total"),
    btnShuffle: $("btn-shuffle"),
    btnPrev: $("btn-prev"),
    btnPlay: $("btn-play"),
    icoPlay: $("ico-play"),
    icoPause: $("ico-pause"),
    btnNext: $("btn-next"),
    btnRepeat: $("btn-repeat"),
    repOne: $("rep-one"),
    btnSleep: $("btn-sleep"),
    sleepLabel: $("sleep-label"),
    btnMute: $("btn-mute"),
    icoVolOn: $("ico-vol-on"),
    icoVolOff: $("ico-vol-off"),
    volSlider: $("vol-slider"),
    volFill: $("vol-fill"),
    volPct: $("vol-pct"),
    queueBadge: $("queue-badge"),
    playlistsBadge: $("playlists-badge"),
    btnNdStatus: $("btn-nd-status"),
    ndDot: $("nd-dot"),
    ndStatusText: $("nd-status-text"),
    btnRefresh: $("btn-refresh"),
    searchSubbar: $("search-subbar"),
    searchInput: $("search-input"),
    btnSearchClear: $("btn-search-clear"),
    trackViewport: $("track-viewport"),
    trackList: $("track-list"),
    cardGrid: $("card-grid"),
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
    ndErrMsg: $("nd-err-msg"),
    toast: $("toast")
  };

  var starBtns = Array.prototype.slice.call(document.querySelectorAll(".stars-strip .star-btn"));
  var tabBtns = Array.prototype.slice.call(document.querySelectorAll(".tab-group .tab-btn"));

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

  // ---------------- HELPERS ----------------
  function loadLocal() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY) || localStorage.getItem("navidrome_edge_widget_v1");
      if (raw) Object.assign(config, JSON.parse(raw));
    } catch (e) {}
  }

  function saveLocal() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); } catch (e) {}
  }

  var toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.hidden = true; }, 2200);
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
    subsonicCall("getPlaylists.view", {})
      .then(function (sr) {
        state.playlists = (sr.playlists && sr.playlists.playlist) || [];
        els.playlistsBadge.textContent = String(state.playlists.length);
        if (state.activeTab === "playlists") renderRightView();
      })
      .catch(function () {});

    if (state.queue.length === 0) {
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
            // If no saved queue, show Playlists tab so user can tap something right away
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

  function loadAlbums(sortType) {
    state.albumSort = sortType || "recent";
    subsonicCall("getAlbumList2.view", { type: state.albumSort, size: 40 })
      .then(function (sr) {
        state.albums = (sr.albumList2 && sr.albumList2.album) || [];
        if (state.activeTab === "albums") renderRightView();
      })
      .catch(function () {});
  }

  function saveQueueToServer() {
    if (!state.ndConnected || state.queue.length === 0) return;
    var ids = state.queue.map(function (t) { return t.id; }).filter(Boolean);
    var cur = getCurrentSong();
    var params = { id: ids };
    if (cur && cur.id) params.current = cur.id;
    subsonicCall("savePlayQueue.view", params).catch(function () {});
  }

  // ---------------- DIRECT AUDIO PLAYBACK ENGINE ----------------
  function setVolume(volPercent, save) {
    var v = Math.max(0, Math.min(100, Math.round(Number(volPercent) || 0)));
    audio.volume = v / 100;
    config.volume = v;
    if (v > 0 && !state.sleepFading) state.preMuteVol = v;
    els.volSlider.value = v;
    els.volFill.style.width = v + "%";
    els.volPct.textContent = v + "%";
    els.icoVolOn.style.display = v === 0 ? "none" : "block";
    els.icoVolOff.style.display = v === 0 ? "block" : "none";
    if (save) saveLocal();
  }

  function playTrackAt(index, autoplay) {
    if (index < 0 || index >= state.queue.length) return;
    state.currentIndex = index;
    state.scrobbledCurrent = false;
    var song = state.queue[index];
    var streamUrl = buildSubsonicUrl("stream.view", { id: song.id });

    audio.src = streamUrl;
    audio.currentTime = 0;

    if (autoplay !== false) {
      audio.play().catch(function (err) {
        showToast("Audio playback error: " + (err.message || "check speaker permission"));
      });
      subsonicCall("scrobble.view", { id: song.id, submission: "false" }).catch(function () {});
    }

    renderNowPlaying();
    renderProgressBar();
    if (state.activeTab === "queue") renderRightView();
    saveQueueToServer();
  }

  function loadTracksAndPlay(tracks, label) {
    if (!tracks || tracks.length === 0) {
      showToast("No tracks found");
      return;
    }
    state.queue = tracks.slice();
    els.queueBadge.textContent = String(state.queue.length);
    var startIdx = state.shuffle ? Math.floor(Math.random() * state.queue.length) : 0;
    switchTab("queue");
    playTrackAt(startIdx, true);
    if (label) showToast("Playing: " + label);
  }

  function togglePlayPause() {
    var cur = getCurrentSong();
    if (!cur) {
      if (state.queue.length > 0) playTrackAt(0, true);
      else showToast("Pick a playlist or album first");
      return;
    }
    if (!audio.src) {
      playTrackAt(state.currentIndex, true);
      return;
    }
    if (audio.paused) {
      audio.play().catch(function () {});
    } else {
      audio.pause();
    }
  }

  function playNext(fromEnded) {
    if (state.queue.length === 0) return;

    // Exact End-of-Track Sleep Timer: pause cleanly instead of advancing!
    if (fromEnded && state.sleepMode === "eot") {
      state.sleepMode = null;
      state.sleepEndsAt = 0;
      updateSleepUi();
      audio.pause();
      showToast("Sleep timer paused at end of track");
      return;
    }

    if (fromEnded && state.repeat === "one") {
      audio.currentTime = 0;
      audio.play().catch(function () {});
      return;
    }

    var nextIdx;
    if (state.shuffle && state.queue.length > 1) {
      do {
        nextIdx = Math.floor(Math.random() * state.queue.length);
      } while (nextIdx === state.currentIndex);
    } else {
      nextIdx = state.currentIndex + 1;
      if (nextIdx >= state.queue.length) {
        if (state.repeat === "all") nextIdx = 0;
        else {
          audio.pause();
          state.isPlaying = false;
          renderTransport();
          return;
        }
      }
    }
    playTrackAt(nextIdx, true);
  }

  function playPrev() {
    if (state.queue.length === 0) return;
    if (audio.currentTime > 4) {
      audio.currentTime = 0;
      renderProgressBar();
      return;
    }
    var prevIdx = state.currentIndex - 1;
    if (prevIdx < 0) prevIdx = state.repeat === "all" ? (state.queue.length - 1) : 0;
    playTrackAt(prevIdx, true);
  }

  audio.addEventListener("play", function () {
    state.isPlaying = true;
    renderTransport();
  });

  audio.addEventListener("pause", function () {
    state.isPlaying = false;
    renderTransport();
  });

  audio.addEventListener("ended", function () {
    playNext(true);
  });

  audio.addEventListener("timeupdate", function () {
    if (!state.isScrubbing) renderProgressBar();
    var cur = getCurrentSong();
    if (cur && !state.scrobbledCurrent && audio.duration > 10) {
      if (audio.currentTime >= Math.min(240, audio.duration * 0.5)) {
        state.scrobbledCurrent = true;
        subsonicCall("scrobble.view", { id: cur.id, submission: "true" }).catch(function () {});
      }
    }
  });

  audio.addEventListener("loadedmetadata", function () {
    renderProgressBar();
  });

  // ---------------- RATINGS & FAVORITES ----------------
  function rateSong(songId, rating) {
    if (!songId) return;
    var val = Math.max(0, Math.min(5, Number(rating) || 0));
    updateSongField(songId, "userRating", val);
    renderNowPlaying();
    if (state.activeTab === "queue" || state.activeTab === "search") renderRightView();
    subsonicCall("setRating.view", { id: songId, rating: val })
      .then(function () { showToast(val > 0 ? ("Rated " + val + " / 5 stars") : "Rating cleared"); })
      .catch(function (e) { showToast("Rating error: " + e.message); });
  }

  function toggleStarSong(songId, currentlyStarred) {
    if (!songId) return;
    var next = !currentlyStarred;
    updateSongField(songId, "starred", next ? new Date().toISOString() : undefined);
    renderNowPlaying();
    if (state.activeTab === "queue" || state.activeTab === "search") renderRightView();
    subsonicCall(next ? "star.view" : "unstar.view", { id: songId })
      .then(function () { showToast(next ? "Added to Favorites" : "Removed from Favorites"); })
      .catch(function (e) { showToast("Favorite error: " + e.message); });
  }

  function updateSongField(songId, field, value) {
    [state.queue, state.searchSongs].forEach(function (list) {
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
      els.songTitle.textContent = state.ndConnected ? "Select a playlist or album" : "Sign in to Navidrome";
      els.songArtist.textContent = state.ndConnected ? "Direct Navidrome Player" : "Tap Navidrome to connect";
      els.songAlbum.textContent = "";
      els.coverImg.hidden = true;
      els.coverPlaceholder.hidden = false;
      els.ambientBg.style.backgroundImage = "none";
      els.yearChip.hidden = true;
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

  function renderProgressBar() {
    var song = getCurrentSong();
    var dur = (isFinite(audio.duration) && audio.duration > 0)
      ? audio.duration
      : ((song && Number(song.duration)) || 0);
    var cur = state.isScrubbing ? (Number(els.progressSlider.value) || 0) : (audio.currentTime || 0);

    els.timeElapsed.textContent = formatSec(cur);
    if (song && dur > 0) {
      els.progressSlider.disabled = false;
      els.progressSlider.max = dur;
      if (!state.isScrubbing) els.progressSlider.value = cur;
      els.progressFill.style.width = Math.min(100, (cur / dur) * 100).toFixed(2) + "%";
      els.btnTimeTotal.textContent = state.showRemaining
        ? ("-" + formatSec(Math.max(0, dur - cur)))
        : formatSec(dur);
    } else {
      els.progressSlider.disabled = true;
      els.progressSlider.max = 100;
      els.progressSlider.value = 0;
      els.progressFill.style.width = "0%";
      els.btnTimeTotal.textContent = "0:00";
    }
  }

  function renderRightView() {
    els.searchSubbar.hidden = state.activeTab !== "search";

    if (!config.navidromeUser || !config.navidromePass) {
      els.trackList.hidden = false;
      els.cardGrid.hidden = true;
      els.trackList.innerHTML = "";
      var box = document.createElement("div");
      box.className = "empty-box";
      box.innerHTML = "<h3>Sign in to Navidrome</h3><p>Enter your Navidrome username and password to stream music directly, browse playlists/albums, and rate tracks.</p>";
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
      renderQueueRows();
    } else if (state.activeTab === "playlists") {
      els.trackList.hidden = true;
      els.cardGrid.hidden = false;
      renderPlaylistsGrid();
    } else if (state.activeTab === "search") {
      els.trackList.hidden = false;
      els.cardGrid.hidden = true;
      renderSearchRows();
    }
  }

  function renderQueueRows() {
    els.trackList.innerHTML = "";
    if (state.queue.length === 0) {
      els.trackList.innerHTML = '<div class="empty-box"><h3>Queue is Empty</h3><p>Tap <strong>Playlists</strong>, <strong>Albums</strong>, or <strong>Search</strong> above to start listening directly from Navidrome.</p></div>';
      return;
    }

    // Pin active track at top, then the rest in live playback order
    var ordered = [];
    for (var i = 0; i < state.queue.length; i++) {
      if (i === state.currentIndex) ordered.unshift({ t: state.queue[i], idx: i });
      else ordered.push({ t: state.queue[i], idx: i });
    }

    var frag = document.createDocumentFragment();
    ordered.forEach(function (entry) {
      frag.appendChild(buildTrackRow(entry.t, entry.idx, true));
    });
    els.trackList.appendChild(frag);
  }

  function renderSearchRows() {
    els.trackList.innerHTML = "";
    if (state.searchSongs.length === 0) {
      els.trackList.innerHTML = '<div class="empty-box"><h3>Search Navidrome</h3><p>Type an artist, song, or album above. Tap a track to play now, or + to queue next.</p></div>';
      return;
    }
    var frag = document.createDocumentFragment();
    state.searchSongs.forEach(function (t, i) {
      frag.appendChild(buildTrackRow(t, i, false));
    });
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
    dragHandle.title = isQueue ? "Drag to reorder" : "";
    dragHandle.innerHTML = isQueue
      ? '<svg viewBox="0 0 24 24"><path d="M9 5h2v2H9V5zm4 0h2v2h-2V5zM9 11h2v2H9v-2zm4 0h2v2h-2v-2zM9 17h2v2H9v-2zm4 0h2v2h-2v-2z" fill="currentColor"/></svg>'
      : "";
    if (isQueue && !isCurrent) bindRowDrag(dragHandle, row, idx);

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

    // Duration BEFORE ratings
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
      actBtn.title = "Add to queue next";
      actBtn.textContent = "+";
      actBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        var insertAt = Math.max(0, state.currentIndex + 1);
        state.queue.splice(insertAt, 0, t);
        els.queueBadge.textContent = String(state.queue.length);
        saveQueueToServer();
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
        playTrackAt(idx, true);
      } else {
        var insertAt = Math.max(0, state.currentIndex + 1);
        state.queue.splice(insertAt, 0, t);
        els.queueBadge.textContent = String(state.queue.length);
        switchTab("queue");
        playTrackAt(insertAt, true);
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
      playTrackAt(nextIdx, state.isPlaying);
    } else if (idx < state.currentIndex) {
      state.currentIndex--;
    }
    els.queueBadge.textContent = String(state.queue.length);
    renderNowPlaying();
    renderRightView();
    saveQueueToServer();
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

        var rows = els.trackList.querySelectorAll(".t-row:not(.current):not(.dragging)");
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

        // Keep currentIndex pointing to the active playing song!
        if (currentSongRef) {
          state.currentIndex = state.queue.indexOf(currentSongRef);
        }
        renderRightView();
        saveQueueToServer();
        showToast("Queue reordered");
      }

      handle.addEventListener("pointermove", onMove);
      handle.addEventListener("pointerup", onEnd);
      handle.addEventListener("pointercancel", onEnd);
    });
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
            loadTracksAndPlay(tracks, pl.name);
          })
          .catch(function (e) { showToast("Playlist error: " + e.message); });
      });
      frag.appendChild(card);
    });
    els.cardGrid.appendChild(frag);
  }

  function renderAlbumsGrid() {
    els.cardGrid.innerHTML = "";
    if (state.albums.length === 0) {
      els.cardGrid.innerHTML = '<div class="empty-box"><h3>Loading Albums...</h3></div>';
      return;
    }
    var frag = document.createDocumentFragment();
    state.albums.forEach(function (alb) {
      var card = document.createElement("div");
      card.className = "media-card";
      var artSrc = alb.coverArt ? buildSubsonicUrl("getCoverArt.view", { id: alb.coverArt, size: 300 }) : "resources/icon.svg";
      card.innerHTML =
        '<img class="media-card-art" loading="lazy" src="' + artSrc + '" alt="" />' +
        '<div class="media-card-title">' + escapeHtml(alb.name) + "</div>" +
        '<div class="media-card-sub">' + escapeHtml(alb.artist || "") + (alb.year ? (" \u2022 " + alb.year) : "") + "</div>";
      card.addEventListener("click", function () {
        subsonicCall("getAlbum.view", { id: alb.id })
          .then(function (sr) {
            var tracks = (sr.album && sr.album.song) || [];
            loadTracksAndPlay(tracks, alb.name);
          })
          .catch(function (e) { showToast("Album error: " + e.message); });
      });
      frag.appendChild(card);
    });
    els.cardGrid.appendChild(frag);
  }

  function switchTab(tab) {
    state.activeTab = tab;
    tabBtns.forEach(function (b) { b.classList.toggle("active", b.dataset.tab === tab); });
    renderRightView();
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
      showToast(state.shuffle ? "Shuffle ON" : "Shuffle OFF");
    });
    els.btnRepeat.addEventListener("click", function () {
      state.repeat = state.repeat === "none" ? "all" : (state.repeat === "all" ? "one" : "none");
      renderTransport();
      showToast("Repeat: " + state.repeat.toUpperCase());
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
      if (isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = Math.max(0, Math.min(audio.duration, target));
      }
      renderProgressBar();
    }
    els.progressSlider.addEventListener("change", commitSeek);
    els.progressSlider.addEventListener("pointerup", commitSeek);
    els.btnTimeTotal.addEventListener("click", function () {
      state.showRemaining = !state.showRemaining;
      renderProgressBar();
    });

    // Volume Slider & Mute
    els.volSlider.addEventListener("input", function () {
      setVolume(els.volSlider.value, false);
    });
    els.volSlider.addEventListener("change", function () {
      setVolume(els.volSlider.value, true);
    });
    els.btnMute.addEventListener("click", function () {
      setVolume(config.volume > 0 ? 0 : (state.preMuteVol || 70), true);
    });

    // Tabs
    tabBtns.forEach(function (b) {
      b.addEventListener("click", function () { switchTab(b.dataset.tab); });
    });

    // Search
    var searchTimer = null;
    els.searchInput.addEventListener("input", function () {
      if (searchTimer) clearTimeout(searchTimer);
      var q = els.searchInput.value.trim();
      searchTimer = setTimeout(function () {
        if (!q) {
          state.searchSongs = [];
          renderRightView();
          return;
        }
        subsonicCall("search3.view", { query: q, songCount: 35, albumCount: 0, artistCount: 0 })
          .then(function (sr) {
            state.searchSongs = (sr.searchResult3 && sr.searchResult3.song) || [];
            renderRightView();
          })
          .catch(function () {});
      }, 280);
    });
    els.btnSearchClear.addEventListener("click", function () {
      els.searchInput.value = "";
      state.searchSongs = [];
      renderRightView();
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
      saveLocal();
      els.ndModal.hidden = true;
      connectNavidrome();
    });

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

    saveLocal();
    applyTheme();
    if (changedCreds || !state.ndConnected) connectNavidrome();
  }

  window.__ndEdgeApplyIcue = applyIcueProps;

  // ---------------- BOOTSTRAP ----------------
  loadLocal();
  applyTheme();
  setVolume(config.volume, false);
  bindEvents();
  renderNowPlaying();
  renderRightView();

  applyIcueProps(typeof iCUE_settings !== "undefined" ? iCUE_settings : null, false);
  connectNavidrome();

  setInterval(function () {
    if (state.sleepMode === "countdown") updateSleepUi();
  }, 500);
})();
