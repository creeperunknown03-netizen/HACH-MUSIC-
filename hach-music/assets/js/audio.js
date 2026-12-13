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
    this.ready = false;
    this.playerReady = false;
    this.timer = null;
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
    if (this.player || !window.YT?.Player) return;
    this.ready = true;
    this.player = new YT.Player('youtube-player', {
      width: '1',
      height: '1',
      playerVars: { autoplay: 0, playsinline: 1, origin: window.location.origin },
      events: {
        onReady: () => {
          this.playerReady = true;
          this.player.setVolume(this.volume);
          this.startTimer();
          this.flushPendingLoad();
        },
        onStateChange: event => {
          if (event.data === YT.PlayerState.PLAYING) {
            this.isPlaying = true;
            this.updateMediaSessionPlaybackState();
            if (this.onStateChange) this.onStateChange({ isPlaying: true });
          } else if (event.data === YT.PlayerState.PAUSED) {
            this.isPlaying = false;
            this.updateMediaSessionPlaybackState();
            if (this.onStateChange) this.onStateChange({ isPlaying: false });
          } else if (event.data === YT.PlayerState.ENDED) {
            this.isPlaying = false;
            this.updateMediaSessionPlaybackState();
            if (this.repeatMode === 'one') {
              this.play();
            } else if (this.onTrackEnd) {
              this.onTrackEnd();
            }
          }
        },
        onError: event => {
          const message = event.data === 101 || event.data === 150
            ? 'This video cannot be embedded or is region-blocked.'
            : 'This video could not be played. It may be unavailable or region-blocked.';
          if (this.onError) this.onError(message);
        },
      },
    });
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
      this.updateMediaSessionPosition(current, duration);
      if (this.onTimeUpdate) this.onTimeUpdate(current, duration);
    }, 500);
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
  }

  flushPendingLoad() {
    if (!this.playerReady || !this.pendingLoad) return;
    const { track, startAt, autoplay } = this.pendingLoad;
    this.pendingLoad = null;
    const video = { videoId: track.id, startSeconds: startAt };
    if (autoplay) this.player.loadVideoById(video);
    else this.player.cueVideoById(video);
    this.player.setVolume(this.volume);
  }

  play() {
    if (this.pendingLoad) {
      this.pendingLoad.autoplay = true;
      this.flushPendingLoad();
      return;
    }
    if (!this.playerReady || !this.player?.playVideo) return;
    this.player.playVideo();
  }

  pause() {
    if (!this.playerReady || !this.player?.pauseVideo) return;
    this.player.pauseVideo();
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
  }

  seek(seconds) {
    this.currentPosition = Math.max(0, Number(seconds) || 0);
    if (this.playerReady && this.player?.seekTo) this.player.seekTo(this.currentPosition, true);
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
  }

  applyEQPreset(name) {
    const preset = this.eqPresets[name];
    if (!preset) return;
    this.eqValues = { ...preset };
    this.currentPreset = name;
  }

  resetEQ() {
    this.applyEQPreset('Flat');
  }

  setEQBand(band, value) {
    if (!Object.hasOwn(this.eqValues, band)) return;
    this.eqValues[band] = Math.max(-12, Math.min(12, Number(value) || 0));
    this.currentPreset = 'Custom';
  }

  isFavourite() { return false; }
}

const audioPlayer = new YouTubeAudioPlayer();
