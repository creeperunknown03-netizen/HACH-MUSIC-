class YouTubeAudioPlayer {
  constructor() {
    this.queue = [];
    this.queueIndex = -1;
    this.currentTrack = null;
    this.isPlaying = false;
    this.shuffle = false;
    this.repeatMode = 'off';
    this.volume = 80;
    this.duration = 0;
    this.player = null;
    this.standbyPlayer = null;
    this.players = [];
    this.activePlayerIndex = 0;
    this.ready = false;
    this.playerGeneration = 0;
    this.playerReady = false;
    this.timer = null;
    this.deckReady = [false, false];
    this.preloadedTrackId = null;
    this.fadePending = null;
    this.activeFade = null;
    this.fadeTimer = null;
    this.pendingLoad = null;
    this.currentPosition = 0;
    this.mediaSessionInitialized = false;
    this.onTimeUpdate = null;
    this.onTrackChange = null;
    this.onTrackEnd = null;
    this.onError = null;
    this.onStateChange = null;
    this.isCrossfadeEnabled = false;
    this.crossfadeDuration = 3;
    this.eqPresets = {
      Flat: { bass: 0, lowMid: 0, mid: 0, highMid: 0, treble: 0 },
      'Bass Boost': { bass: 6, lowMid: 2, mid: 0, highMid: 0, treble: 0 },
      Rock: { bass: 4, lowMid: 1, mid: -1, highMid: 3, treble: 4 },
      Pop: { bass: 1, lowMid: 2, mid: 3, highMid: 2, treble: 1 },
    };
    this.eqValues = { ...this.eqPresets.Flat };
    this.currentPreset = 'Flat';
    this.supportsEQ = true;
    this.eqAudio = null;
    this.eqContext = null;
    this.eqFilters = {};
    this.eqGainNode = null;
    this.eqActive = false;
  }

  init() {
    this.setupMediaSession();
    if (this.ready || window.YT?.Player) {
      this.createPlayer();
      return;
    }
    window.onYouTubeIframeAPIReady = () => this.createPlayer();
  }

  createPlayer() {
    if (this.ready || !window.YT?.Player) return;
    this.ready = true;
    this.ensurePlayerHosts();
    const generation = ++this.playerGeneration;
    this.players = ['youtube-player', 'youtube-player-standby'].map((elementId, index) => (
      new YT.Player(elementId, {
        width: '1',
        height: '1',
        playerVars: { autoplay: 0, playsinline: 1, origin: window.location.origin },
        events: {
          onReady: () => {
            if (generation !== this.playerGeneration) return;
            this.deckReady[index] = true;
            this.players[index].setVolume(index === this.activePlayerIndex ? this.volume : 0);
            this.syncActivePlayers();
            this.startTimer();
            this.flushPendingLoad();
          },
          onStateChange: event => {
            if (generation === this.playerGeneration) this.handlePlayerState(index, event);
          },
          onError: event => {
            if (generation === this.playerGeneration) this.handlePlayerError(index, event);
          },
        },
      })
    ));
    this.syncActivePlayers();
  }

  ensurePlayerHosts() {
    ['youtube-player', 'youtube-player-standby'].forEach(id => {
      const current = document.getElementById(id);
      if (current?.tagName === 'DIV') return;
      const host = document.createElement('div');
      host.id = id;
      host.className = 'youtube-audio-deck';
      host.setAttribute('aria-hidden', 'true');
      if (current) current.replaceWith(host);
      else document.body.appendChild(host);
    });
  }

  syncActivePlayers() {
    this.player = this.players[this.activePlayerIndex] || null;
    this.standbyPlayer = this.players[1 - this.activePlayerIndex] || null;
    this.playerReady = Boolean(this.deckReady[this.activePlayerIndex]);
  }

  handlePlayerState(index, event) {
    const active = index === this.activePlayerIndex;
    const isPlaying = event.data === YT.PlayerState.PLAYING;

    if (!active && isPlaying && this.fadePending) {
      this.activeFade = {
        ...this.fadePending,
        startedAt: performance.now(),
        duration: Math.max(0.5, this.fadePending.duration),
      };
      this.fadePending = null;
      if (this.fadeTimer) clearInterval(this.fadeTimer);
      this.fadeTimer = setInterval(() => this.updateCrossfade(), 50);
    }

    if (!active) return;
    if (isPlaying) {
      this.isPlaying = true;
      this.updateMediaSessionPlaybackState();
      if (this.onStateChange) this.onStateChange({ isPlaying: true });
    } else if (event.data === YT.PlayerState.PAUSED) {
      this.isPlaying = false;
      this.updateMediaSessionPlaybackState();
      if (this.onStateChange) this.onStateChange({ isPlaying: false });
    } else if (event.data === YT.PlayerState.ENDED) {
      if (this.activeFade) {
        this.completeCrossfade();
        return;
      }
      this.isPlaying = false;
      this.updateMediaSessionPlaybackState();
      if (this.repeatMode === 'one') {
        this.play();
      } else if (this.onTrackEnd) {
        this.onTrackEnd();
      }
    }
  }

  handlePlayerError(index, event) {
    if (index !== this.activePlayerIndex) {
      if (this.fadePending || this.activeFade) this.cancelCrossfade();
      this.preloadedTrackId = null;
    }
    const message = event.data === 101 || event.data === 150
      ? 'This video cannot be embedded or is region-blocked.'
      : 'This video could not be played. It may be unavailable or region-blocked.';
    if (this.onError) this.onError(message);
  }

  nextQueueIndex() {
    if (!this.queue.length || this.queueIndex < 0) return -1;
    const index = this.queueIndex + 1;
    return index < this.queue.length ? index : 0;
  }

  prepareCrossfade(current, duration) {
    const nextIndex = this.nextQueueIndex();
    if (nextIndex < 0 || !this.standbyPlayer || !this.deckReady[1 - this.activePlayerIndex]) return;
    const nextTrack = this.queue[nextIndex];
    if (this.preloadedTrackId !== nextTrack.id) {
      this.standbyPlayer.setVolume(0);
      this.standbyPlayer.cueVideoById({ videoId: nextTrack.id });
      this.preloadedTrackId = nextTrack.id;
      return;
    }
    if (!this.fadePending && !this.activeFade && duration - current <= this.crossfadeDuration) {
      const fadeDuration = Math.max(0.5, Math.min(this.crossfadeDuration, duration - current));
      this.fadePending = { track: nextTrack, queueIndex: nextIndex, duration: fadeDuration };
      this.standbyPlayer.setVolume(0);
      this.standbyPlayer.playVideo();
    }
  }

  updateCrossfade() {
    if (!this.activeFade) return;
    const progress = Math.min(1, (performance.now() - this.activeFade.startedAt) / (this.activeFade.duration * 1000));
    this.player?.setVolume(Math.round(this.volume * (1 - progress)));
    this.standbyPlayer?.setVolume(Math.round(this.volume * progress));
    if (progress < 1) return;

    this.completeCrossfade();
  }

  completeCrossfade() {
    if (!this.activeFade) return;
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    this.fadeTimer = null;
    const outgoing = this.player;
    outgoing?.pauseVideo();
    outgoing?.setVolume(0);
    this.activePlayerIndex = 1 - this.activePlayerIndex;
    this.syncActivePlayers();
    this.player?.setVolume(this.volume);
    this.currentTrack = this.activeFade.track;
    this.queueIndex = this.activeFade.queueIndex;
    this.currentPosition = this.player?.getCurrentTime?.() || 0;
    this.duration = this.player?.getDuration?.() || 0;
    this.activeFade = null;
    this.preloadedTrackId = null;
    this.updateMediaSessionMetadata(this.currentTrack);
    if (this.onTrackChange) this.onTrackChange(this.currentTrack);
    if (this.onStateChange) this.onStateChange({ isPlaying: true });
  }

  resume() {
    if (this.isPlaying) this.play();
  }

  startTimer() {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => {
      if (!this.playerReady || !this.currentTrack) return;
      const current = this.getCurrentTime();
      const duration = this.player.getDuration?.() || this.duration || 0;
      this.currentPosition = current;
      this.duration = duration;
      this.updateCrossfade();
      if (this.isCrossfadeEnabled && this.isPlaying && duration > current && this.repeatMode !== 'one') {
        this.prepareCrossfade(current, duration);
      }
      this.updateMediaSessionPosition(current, duration);
      if (this.onTimeUpdate) this.onTimeUpdate(current, duration);
    }, 200);
  }

  getCurrentTime() {
    try {
      return this.playerReady ? (this.player.getCurrentTime() || 0) : this.currentPosition;
    } catch (error) {
      console.warn('Could not read the current playback position:', error);
      return this.currentPosition;
    }
  }

  setupMediaSession() {
    if (this.mediaSessionInitialized || !navigator.mediaSession) return;
    const session = navigator.mediaSession;
    const actions = [
      ['play', () => this.play()],
      ['pause', () => this.pause()],
      ['previoustrack', () => this.previous()],
      ['nexttrack', () => this.next()],
      ['seekto', details => this.seek(details.seekTime)],
      ['seekbackward', details => this.seek(this.getCurrentTime() - (details.seekOffset || 10))],
      ['seekforward', details => this.seek(this.getCurrentTime() + (details.seekOffset || 10))],
    ];
    actions.forEach(([action, handler]) => {
      try {
        session.setActionHandler(action, handler);
      } catch (error) {
        console.debug(`Media session action "${action}" is unavailable:`, error);
      }
    });
    this.mediaSessionInitialized = true;
  }

  updateMediaSessionMetadata(track) {
    if (!navigator.mediaSession || !track) return;
    if ('MediaMetadata' in window) {
      const artwork = track.artwork
        || `https://i.ytimg.com/vi/${encodeURIComponent(track.id)}/hqdefault.jpg`;
      navigator.mediaSession.metadata = new MediaMetadata({
        title: track.name || 'Unknown track',
        artist: track.artist_name || 'Unknown artist',
        album: track.album_name || '',
        artwork: [{ src: artwork, sizes: '512x512', type: 'image/jpeg' }],
      });
    }
    this.updateMediaSessionPlaybackState();
  }

  updateMediaSessionPlaybackState() {
    if (navigator.mediaSession) {
      navigator.mediaSession.playbackState = this.isPlaying ? 'playing' : 'paused';
    }
  }

  updateMediaSessionPosition(position, duration) {
    if (!navigator.mediaSession?.setPositionState || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(position, duration),
      });
    } catch (error) {
      console.debug('Could not update media session position:', error);
    }
  }

  setQueue(tracks, startIndex = 0) {
    this.queue = Array.isArray(tracks) ? tracks : [];
    this.queueIndex = Number.isInteger(startIndex) ? startIndex : 0;
  }

  async loadTrack(track, startAt = 0) {
    this.prepareTrack(track, startAt, true);
  }

  async restoreTrack(track, startAt = 0) {
    this.prepareTrack(track, startAt, false);
  }

  prepareTrack(track, startAt, autoplay) {
    if (!track?.id) return;
    this.cancelCrossfade();
    this.currentTrack = track;
    this.queueIndex = this.queue.findIndex(item => item.id === track.id);
    if (this.queueIndex < 0) {
      this.queue = [track];
      this.queueIndex = 0;
    }
    this.currentPosition = Math.max(0, Number(startAt) || 0);
    this.duration = 0;
    this.pendingLoad = { track, startAt: this.currentPosition, autoplay };
    this.updateMediaSessionMetadata(track);
    if (this.onTrackChange) this.onTrackChange(track);
    this.init();
    this.flushPendingLoad();
    if (this.supportsEQ && this.eqActive) {
      this.startEQAudio(track);
    }
  }

  cancelCrossfade() {
    this.fadePending = null;
    this.activeFade = null;
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    this.fadeTimer = null;
    this.preloadedTrackId = null;
    if (this.standbyPlayer && this.deckReady[1 - this.activePlayerIndex]) {
      this.standbyPlayer.pauseVideo();
      this.standbyPlayer.setVolume(0);
    }
    this.player?.setVolume(this.volume);
  }

  shutdown() {
    const position = this.getCurrentTime();
    this.currentPosition = Number.isFinite(position) ? Math.max(0, position) : this.currentPosition;
    this.cancelCrossfade();
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    if (this.fadeTimer) clearInterval(this.fadeTimer);
    this.fadeTimer = null;

    const mediaSession = navigator.mediaSession;
    if (mediaSession) {
      ['play', 'pause', 'previoustrack', 'nexttrack', 'seekto', 'seekbackward', 'seekforward']
        .forEach(action => {
          try {
            mediaSession.setActionHandler(action, null);
          } catch (error) {
            console.debug(`Could not release media session action "${action}":`, error);
          }
        });
      mediaSession.playbackState = 'none';
      mediaSession.metadata = null;
    }
    this.mediaSessionInitialized = false;

    this.isPlaying = false;
    this.pendingLoad = this.currentTrack
      ? { track: this.currentTrack, startAt: this.currentPosition, autoplay: false }
      : null;
    this.playerGeneration += 1;
    this.players.forEach(player => {
      if (!player) return;
      try {
        player.stopVideo?.();
        player.destroy?.();
      } catch (error) {
        console.warn('Could not fully release a YouTube playback deck:', error);
      }
    });

    this.players = [];
    this.deckReady = [false, false];
    this.player = null;
    this.standbyPlayer = null;
    this.playerReady = false;
    this.ready = false;
    this.activePlayerIndex = 0;
    this.stopEQAudio();
  }

  reinitializePaused() {
    this.isPlaying = false;
    if (this.currentTrack) {
      this.pendingLoad = {
        track: this.currentTrack,
        startAt: this.currentPosition,
        autoplay: false,
      };
    }
    this.init();
  }

  flushPendingLoad() {
    if (!this.playerReady || !this.pendingLoad) return;
    const { track, startAt, autoplay } = this.pendingLoad;
    this.pendingLoad = null;
    const video = { videoId: track.id, startSeconds: startAt };
    if (autoplay) this.player.loadVideoById(video);
    else this.player.cueVideoById(video);
    this.player.setVolume(this.volume);
    if (autoplay && this.supportsEQ && this.eqActive) {
      this.startEQAudio(track);
    }
  }

  play() {
    if (this.pendingLoad) {
      this.pendingLoad.autoplay = true;
      this.flushPendingLoad();
      return;
    }
    if (!this.playerReady || !this.player?.playVideo) return;
    this.player.playVideo();
    if (this.eqActive && this.eqAudio) {
      this.eqAudio.play().catch(() => {});
    }
  }

  pause() {
    if (this.activeFade || this.fadePending) this.cancelCrossfade();
    if (!this.playerReady || !this.player?.pauseVideo) return;
    this.player.pauseVideo();
    if (this.eqAudio) {
      this.eqAudio.pause();
    }
  }

  async next() {
    if (!this.queue.length) return;
    let nextIndex = this.queueIndex + 1;
    if (nextIndex >= this.queue.length) nextIndex = 0;
    await this.loadTrack(this.queue[nextIndex]);
  }

  async previous() {
    if (!this.queue.length) return;
    let previousIndex = this.queueIndex - 1;
    if (previousIndex < 0) previousIndex = this.queue.length - 1;
    await this.loadTrack(this.queue[previousIndex]);
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(100, Number(value) * 100));
    if (this.player?.setVolume) this.player.setVolume(this.volume);
    if (this.activeFade) this.standbyPlayer?.setVolume(this.volume);
  }

  seek(seconds) {
    const target = Math.max(0, Math.min(this.duration || Infinity, Number(seconds) || 0));
    this.currentPosition = target;
    if (this.playerReady && this.player?.seekTo) this.player.seekTo(target, true);
    if (this.onTimeUpdate) this.onTimeUpdate(target, this.duration);
  }

  setShuffle(value) {
    this.shuffle = Boolean(value);
  }

  setRepeat(mode) {
    this.repeatMode = ['off', 'all', 'one'].includes(mode) ? mode : 'off';
  }

  setCrossfade(enabled, duration = this.crossfadeDuration) {
    this.isCrossfadeEnabled = Boolean(enabled);
    this.crossfadeDuration = Math.max(0.5, Math.min(12, Number(duration) || 0.5));
    if (!this.isCrossfadeEnabled) this.cancelCrossfade();
  }

  // ===== Equalizer (Web Audio API) =====

  initEQ() {
    if (this.eqContext) return;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) {
        console.warn('Web Audio API not supported');
        return;
      }
      this.eqContext = new AudioContext();
      this.eqGainNode = this.eqContext.createGain();
      this.eqGainNode.connect(this.eqContext.destination);

      const bands = ['bass', 'lowMid', 'mid', 'highMid', 'treble'];
      const frequencies = { bass: 320, lowMid: 1000, mid: 2500, highMid: 6000, treble: 3200 };
      const types = { bass: 'lowshelf', lowMid: 'peaking', mid: 'peaking', highMid: 'peaking', treble: 'highshelf' };

      let prev = this.eqContext.createGain();
      bands.forEach(band => {
        const filter = this.eqContext.createBiquadFilter();
        filter.type = types[band];
        filter.frequency.value = frequencies[band];
        filter.Q.value = 1;
        filter.gain.value = this.eqValues[band] || 0;
        this.eqFilters[band] = filter;
        prev.connect(filter);
        prev = filter;
      });
      prev.connect(this.eqGainNode);
    } catch (error) {
      console.warn('Could not initialize EQ:', error);
    }
  }

  applyEQ() {
    if (!this.eqContext || !this.eqFilters) return;
    const bands = ['bass', 'lowMid', 'mid', 'highMid', 'treble'];
    bands.forEach(band => {
      if (this.eqFilters[band]) {
        this.eqFilters[band].gain.value = this.eqValues[band] || 0;
      }
    });
  }

  async startEQAudio(track) {
    if (!this.supportsEQ || !track?.id) return;
    this.stopEQAudio();
    try {
      this.initEQ();
      this.eqAudio = new Audio();
      this.eqAudio.crossOrigin = 'anonymous';
      this.eqAudio.src = `https://www.youtube.com/watch?v=${encodeURIComponent(track.id)}`;
      this.eqAudio.volume = this.volume / 100;

      const source = this.eqContext.createMediaElementSource(this.eqAudio);
      source.connect(this.eqGainNode);
      this.applyEQ();

      await this.eqAudio.play();
      this.eqActive = true;
    } catch (error) {
      console.warn('EQ audio playback failed:', error);
      this.stopEQAudio();
    }
  }

  stopEQAudio() {
    this.eqActive = false;
    if (this.eqAudio) {
      try { this.eqAudio.pause(); } catch (e) {}
      this.eqAudio.src = '';
      this.eqAudio = null;
    }
    if (this.eqContext && this.eqContext.state !== 'closed') {
      try { this.eqContext.close(); } catch (e) {}
      this.eqContext = null;
    }
    this.eqFilters = {};
    this.eqGainNode = null;
  }

  setVolume(value) {
    this.volume = Math.max(0, Math.min(100, Number(value) * 100));
    if (this.player?.setVolume) this.player.setVolume(this.volume);
    if (this.activeFade) this.standbyPlayer?.setVolume(this.volume);
    if (this.eqAudio) this.eqAudio.volume = this.volume / 100;
  }

  applyEQPreset(name) {
    if (!this.supportsEQ) return false;
    const preset = this.eqPresets[name];
    if (!preset) return;
    this.eqValues = { ...preset };
    this.currentPreset = name;
    return false;
  }

  resetEQ() {
    this.applyEQPreset('Flat');
  }

  setEQBand(band, value) {
    if (!this.supportsEQ) return false;
    if (!Object.hasOwn(this.eqValues, band)) return;
    this.eqValues[band] = Math.max(-12, Math.min(12, Number(value) || 0));
    this.currentPreset = 'Custom';
    this.applyEQ();
    return false;
  }

  enableEQ(enabled) {
    if (enabled && !this.eqActive) {
      this.eqActive = true;
      if (this.currentTrack) {
        this.startEQAudio(this.currentTrack);
      }
    } else if (!enabled) {
      this.stopEQAudio();
    }
  }

  isFavourite() { return false; }
}

const audioPlayer = new YouTubeAudioPlayer();
