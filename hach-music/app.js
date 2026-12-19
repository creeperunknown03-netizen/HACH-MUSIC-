/* ==========================================================================
   HACH MUSIC — Main Application
   ytmusicapi-backed YouTube catalogue integration
   ========================================================================== */

const App = {
  searchHistory: [],
  searchDebounceTimer: null,
  searchRequestId: 0,
  searchTerm: '',
  searchResults: [],
  searchPagesByType: {},
  searchHasMoreByType: {},
  searchLoadingMore: false,
  // Request a larger batch where the upstream API permits it.
  // Pagination below still works if the server caps the batch size.
  searchPageSize: 40,
  isSearchResultsVisible: false,
  isInitialized: false,
  isPageExiting: false,
  lastPlaybackSaveAt: 0,

  init() {
    if (this.isInitialized) return;
    this.isInitialized = true;
    UI.init();
    this.bindAudioEvents();
    this.restorePlaybackState();
    window.addEventListener('pagehide', () => this.handlePageExit());
    window.addEventListener('beforeunload', () => this.handlePageExit());
    window.addEventListener('pageshow', event => {
      if (!event.persisted || !this.isPageExiting) return;
      this.isPageExiting = false;
      audioPlayer.reinitializePaused();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') this.savePlaybackState();
    });
    this.checkApiStatus();
    this.loadHome();

    // Unlock audio on first user interaction (browser requirement)
    const unlockAudio = () => {
      audioPlayer.init();
      audioPlayer.resume();
      document.removeEventListener('click', unlockAudio);
      document.removeEventListener('keydown', unlockAudio);
    };
    document.addEventListener('click', unlockAudio, { once: true });
    document.addEventListener('keydown', unlockAudio, { once: true });
  },

  async checkApiStatus() {
    try {
      await api.health();
      UI.setAPIStatus(true);
    } catch (error) {
      console.error('Music API health check failed:', error);
      UI.setAPIStatus(false);
      UI.toast('The music service is unavailable. Try again later.', 'error');
    }
  },

  storageKey(key) {
    return `hach_${key}`;
  },

  readStored(key) {
    const localKey = this.storageKey(key);
    const localValue = localStorage.getItem(localKey);
    if (localValue !== null) return localValue;

    const previousGuestValue = localStorage.getItem(`hach:guest:${key}`);
    if (previousGuestValue !== null) {
      localStorage.setItem(localKey, previousGuestValue);
      return previousGuestValue;
    }
    return '[]';
  },

  writeStored(key, value) {
    localStorage.setItem(this.storageKey(key), value);
  },

  savePlaybackState(position = audioPlayer.getCurrentTime(), { wasPlaying = audioPlayer.isPlaying } = {}) {
    if (!audioPlayer.currentTrack) return;
    try {
      const state = {
        currentTrack: audioPlayer.currentTrack,
        queue: audioPlayer.queue,
        queueIndex: audioPlayer.queueIndex,
        position: Math.max(0, Number(position) || 0),
        wasPlaying,
      };
      localStorage.setItem(this.storageKey('playback_state'), JSON.stringify(state));
      this.lastPlaybackSaveAt = Date.now();
    } catch (error) {
      console.error('Could not save playback state:', error);
    }
  },

  handlePageExit() {
    if (this.isPageExiting) return;
    this.isPageExiting = true;
    this.savePlaybackState(undefined, { wasPlaying: false });
    audioPlayer.shutdown();
  },

  restorePlaybackState() {
    let state;
    try {
      const stored = localStorage.getItem(this.storageKey('playback_state'));
      if (!stored) return;
      state = JSON.parse(stored);
    } catch (error) {
      console.error('Could not restore playback state:', error);
      return;
    }

    const track = state?.currentTrack;
    if (!track || typeof track.id !== 'string' || !track.id) return;

    const queue = Array.isArray(state.queue)
      ? state.queue.filter(item => item && typeof item.id === 'string' && item.id)
      : [];
    if (!queue.some(item => item.id === track.id)) queue.unshift(track);
    const queueIndex = queue.findIndex(item => item.id === track.id);
    audioPlayer.setQueue(queue, queueIndex);
    audioPlayer.restoreTrack(track, Math.max(0, Number(state.position) || 0));
    UI.toast(
      state.wasPlaying
        ? 'Playback was paused when the app closed. Tap Play to resume.'
        : 'Your last track is ready. Tap Play to continue.',
      'info',
    );
  },

  // Audio events
  bindAudioEvents() {
    audioPlayer.onTimeUpdate = (currentTime, duration) => {
      UI.updateTimeUI(currentTime, duration);
      UI.updateLyricLine(currentTime);
      if (Date.now() - this.lastPlaybackSaveAt >= 5000) {
        this.savePlaybackState(currentTime);
      }
      // Auto-scroll active lyric line with HDR highlight on supported devices
      const hdrSupported = window.matchMedia('(dynamic-range: high)').matches;
      if (hdrSupported) {
        const activeLine = document.querySelector('.lyric-line.active');
        if (activeLine) {
          activeLine.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' });
        }
      }
    };

    audioPlayer.onTrackChange = (track) => {
      UI.updatePlayerUI(track);
      UI.updatePlayPauseUI(audioPlayer.isPlaying);
      UI.renderQueue(audioPlayer.queue, audioPlayer.queueIndex);
      this.loadLyrics(track);
      this.savePlaybackState(audioPlayer.currentPosition);
    };

    audioPlayer.onTrackEnd = () => {
      this.nextTrack();
    };

    audioPlayer.onError = (msg) => {
      UI.toast(`Audio: ${msg}`, 'error');
      console.error('Audio error:', msg);
      // Keep the failed track visible so the user can inspect the error.
      if (audioPlayer.currentTrack) {
        UI.updatePlayerUI(audioPlayer.currentTrack);
        UI.updatePlayPauseUI(false);
      }
    };

    audioPlayer.onStateChange = (state) => {
      UI.updatePlayPauseUI(state.isPlaying);
      this.savePlaybackState();
    };
  },

  // Navigation
  navigate(viewName) {
    UI.navigateTo(viewName);
    switch (viewName) {
      case 'home': this.loadHome(); break;
      case 'search': UI.showSearchHistory(); break;
      case 'explore': this.loadExplore(); break;
      case 'library': this.loadLibrary(); break;
      case 'playlists': this.loadPlaylists(); break;
      case 'recently-played': this.loadRecentlyPlayed(); break;
      case 'favorites': this.loadFavorites(); break;
        case 'artists': this.loadArtists(); break;
      case 'settings': this.loadSettings(); break;
    }
  },

  router: {
    navigate(viewName) { App.navigate(viewName); },
  },

  // Normalize a song object into the UI track format
  normalizeTrack(song) {
    if (!song) return null;
    if (song.title && song.artist) {
      return {
        id: song.id,
        name: song.title,
        artist_name: song.artist,
        artist: song.artist,
        album_name: '',
        album_id: '',
        artwork: song.artwork || song.thumbnail || '',
        duration: song.duration || 0,
        type: 'song',
        hasLyrics: true,
      };
    }
    const primaryArtist = song.artists?.primary?.[0];
    const artistName = primaryArtist ? primaryArtist.name : (song.artists?.all?.[0]?.name || 'Unknown Artist');
    const allArtists = song.artists?.primary?.map(a => a.name).filter(Boolean).join(', ') || artistName;
    const artwork = song.image?.find(i => i.quality === '500x500')
      || song.image?.find(i => i.quality === '150x150')
      || song.image?.[0]
      || { url: '' };
    return {
      id: song.id,
      name: song.name,
      artist_name: artistName,
      artist: allArtists,
      album_name: song.album?.name || '',
      album_id: song.album?.id || '',
      artwork: artwork.url || '',
      duration: song.duration || 0,
      year: song.year || '',
      language: song.language || '',
      explicit: song.explicitContent || false,
      hasLyrics: song.hasLyrics || false,
      lyricsId: song.lyricsId || null,
      url: song.url || '',
      playCount: song.playCount || 0,
    };
  },

  // Normalize an array of songs
  normalizeTracks(songs) {
    return (songs || []).map(s => this.normalizeTrack(s)).filter(Boolean);
  },

  // Get best artwork URL from image array
  getArtworkUrl(song, size = '500x500') {
    if (!song || !song.image) return '';
    const img = song.image.find(i => i.quality === size) || song.image?.[0];
    return img ? img.url : '';
  },

  // ===== Home =====
  async loadHome() {
    try {
      const result = await api.trendingSongs(20);
      const tracks = this.normalizeTracks(result.data?.results || []);
      if (tracks.length === 0) {
        UI.toast('The catalogue did not answer. Retry in a moment.', 'error');
        return;
      }
      UI.renderHomeSection('scroll-trending', tracks, 'song');
      UI.renderHomeSection('scroll-new-releases', tracks, 'song');
      UI.renderHomeSection('scroll-latest-releases', tracks, 'song');
      UI.renderHomeSection('scroll-bollywood', tracks.slice(0, 10), 'song');
      UI.renderHomeSection('scroll-pop-hindi', tracks.slice(2, 12), 'song');
      UI.renderHomeSection('scroll-punjabi', tracks.slice(4, 14), 'song');
      UI.renderHomeSection('scroll-tamil', tracks.slice(6, 16), 'song');
    } catch (err) {
      console.error('Home load error:', err);
      UI.toast('Failed to load home content', 'error');
    }
  },

  async loadGenreSection(sectionId, genreQuery) {
    try {
      const result = await api.searchSongs(genreQuery, 0, 40);
      const tracks = this.normalizeTracks(result.data?.results || []);
      UI.renderHomeSection(sectionId, tracks, 'song');
    } catch (err) {
      console.error(`Genre section ${sectionId} error:`, err);
    }
  },

  loadExplore() {
    const grid = document.getElementById('explore-grid');
    const categories = [
      { name: 'Today\'s Hits', desc: 'The biggest songs right now', color: '#0d6efd' },
      { name: 'Chill Vibes', desc: 'Relaxed and mellow', color: '#0d6efd' },
      { name: 'Workout', desc: 'High energy training', color: '#0d6efd' },
      { name: 'Focus', desc: 'Deep concentration', color: '#0d6efd' },
      { name: 'Party', desc: 'Celebration anthems', color: '#0d6efd' },
      { name: 'Late Night', desc: 'Smooth evening tracks', color: '#0d6efd' },
      { name: 'Discover', desc: 'New music recommendations', color: '#0d6efd' },
      { name: 'Classical', desc: 'Timeless masterpieces', color: '#0d6efd' },
    ];
    grid.innerHTML = categories.map(cat => `
      <div class="explore-card" style="border-top: 3px solid ${cat.color};">
        <h3>${cat.name}</h3>
        <p>${cat.desc}</p>
      </div>
    `).join('');
  },

  // ===== Library (localStorage-backed) =====
  loadLibrary() {
    const songs = JSON.parse(this.readStored('library_songs'));
    const content = document.getElementById('library-content');
    content.innerHTML = '';
    if (songs.length === 0) {
      content.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M5 19H4c-1.1 0-2-.9-2-2V5c0-1.1.9-2 2-2h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2h-1"/></svg>
          <p>Your library is empty. Start adding songs!</p>
        </div>
      `;
      return;
    }
    songs.forEach(song => {
      const card = UI.createResultCard(song);
      content.appendChild(card);
    });
  },

  loadRecentlyPlayed() {
    const recent = JSON.parse(this.readStored('recently_played'));
    const content = document.getElementById('recent-content');
    content.innerHTML = '';
    if (recent.length === 0) {
      content.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M14.24 14.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M19.07 19.07l-2.83-2.83M19.07 4.93l-2.83 2.83M14.24 9.76l2.83-2.83"/></svg>
          <p>No recently played tracks</p>
        </div>
      `;
      return;
    }
    recent.forEach(song => {
      const card = UI.createResultCard(song);
      content.appendChild(card);
    });
  },

  loadFavorites() {
    const favs = JSON.parse(this.readStored('favorites'));
    const content = document.getElementById('fav-content');
    content.innerHTML = '';
    if (favs.length === 0) {
      content.innerHTML = `
        <div class="empty-state">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z"/></svg>
          <p>No favourite songs yet</p>
        </div>
      `;
      return;
    }
    favs.forEach(song => {
      const card = UI.createResultCard(song);
      content.appendChild(card);
    });
  },

    // ===== Artists =====
    async loadArtists() {
      try {
        // Popular artists to display
        const popularArtists = [
          'Arijit Singh', 'Alan Walker', 'Pritam', 'A.R. Rahman', 'Atif Aslam',
          'Shreya Ghoshal', 'Sonu Nigam', 'Neha Kakkar', 'Badshah', 'Honey Singh',
          'Jubin Nautiyal', 'Darshan Raval', 'Guru Randhawa', 'AP Dhillon', 'Karan Aujla',
          'Sidhu Moose Wala', 'Diljit Dosanjh', 'Ammy Virk', 'B Praak', 'Harrdy Sandhu',
          'The Weeknd', 'Ed Sheeran', 'Taylor Swift', 'Drake', 'Billie Eilish',
          'Justin Bieber', 'Adele', 'Coldplay', 'Imagine Dragons', 'Post Malone'
        ];

        // Fetch multiple artists in parallel (limit to avoid rate limits)
        const searchPromises = popularArtists.slice(0, 15).map(name => 
          api.searchArtists(name, 0, 3).catch(() => ({ artists: [] }))
        );
      
        const results = await Promise.all(searchPromises);
        const allArtists = results.flatMap(r => r.artists || []);
      
        // Deduplicate by name
        const seen = new Set();
        const uniqueArtists = allArtists.filter(a => {
          const key = a.name.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        }).slice(0, 20);

        UI.renderArtists(uniqueArtists);
      } catch (err) {
        console.error('Artists load error:', err);
        UI.toast('Failed to load artists', 'error');
      }
    },

    async openArtistDetail(id) {
      try {
        const artist = await api.getArtist(id);
        if (!artist) {
          UI.toast('Artist not found', 'error');
          return;
        }
      
        // Show the artist detail view
        const view = document.getElementById('view-artist-detail');
        view.style.display = 'block';
        view.classList.add('active');
      
        // Hide other views
        document.querySelectorAll('.view').forEach(v => {
          if (v.id !== 'view-artist-detail') {
            v.classList.remove('active');
          }
        });
      
        UI.renderArtistDetail(artist);
      } catch (err) {
        console.error('Artist detail error:', err);
        UI.toast('Failed to load artist', 'error');
      }
    },

    async playArtistTopTracks(artistId) {
      try {
        const result = await api.getArtistTopTracks(artistId, 20);
        const tracks = result.tracks || [];
        if (tracks.length > 0) {
          audioPlayer.setQueue(tracks, 0);
          await this.playTrack(tracks[0], tracks);
          UI.toast(`Playing top tracks`);
        }
      } catch (err) {
        console.error('Play artist top tracks error:', err);
      }
    },

    async shuffleArtistTopTracks(artistId) {
      try {
        const result = await api.getArtistTopTracks(artistId, 20);
        const tracks = result.tracks || [];
        if (tracks.length > 0) {
          // Shuffle the tracks
          const shuffled = [...tracks].sort(() => Math.random() - 0.5);
          audioPlayer.setQueue(shuffled, 0);
          await this.playTrack(shuffled[0], shuffled);
          UI.toast(`Shuffling top tracks`);
        }
      } catch (err) {
        console.error('Shuffle artist top tracks error:', err);
      }
    },

    async viewAllArtistTracks(artistId) {
      try {
        const result = await api.getArtistTopTracks(artistId, 50);
        const tracks = result.tracks || [];
        // Navigate to a view showing all tracks
        UI.toast(`Loading all tracks...`);
      } catch (err) {
        console.error('View all artist tracks error:', err);
      }
    },

    async viewAllArtistAlbums(artistId) {
      try {
        const result = await api.getArtistAlbums(artistId, 50);
        const albums = result.albums || [];
        UI.toast(`Loading all albums...`);
      } catch (err) {
        console.error('View all artist albums error:', err);
      }
    },

  addToLibrary(track) {
    const songs = JSON.parse(this.readStored('library_songs'));
    if (!songs.find(s => s.id === track.id)) {
      songs.push(track);
      this.writeStored('library_songs', JSON.stringify(songs));
    }
  },

  addToRecentlyPlayed(track) {
    let recent = JSON.parse(this.readStored('recently_played'));
    recent = recent.filter(s => s.id !== track.id);
    recent.unshift(track);
    if (recent.length > 50) recent = recent.slice(0, 50);
    this.writeStored('recently_played', JSON.stringify(recent));
  },

  toggleFavoriteTrack(track) {
    const favs = JSON.parse(this.readStored('favorites'));
    const idx = favs.findIndex(s => s.id === track.id);
    let isFav;
    if (idx >= 0) {
      favs.splice(idx, 1);
      isFav = false;
    } else {
      favs.push(track);
      isFav = true;
    }
    this.writeStored('favorites', JSON.stringify(favs));
    return isFav;
  },

  isFavorite(trackId) {
    const favs = JSON.parse(this.readStored('favorites'));
    return favs.some(s => s.id === trackId);
  },

  loadSettings() {
    const panel = document.getElementById('settings-panel');
    const bands = [
      { key: 'bass', label: 'Bass boost', detail: 'Low shelf · 320 Hz' },
      { key: 'lowMid', label: 'Low mid', detail: '1 kHz' },
      { key: 'mid', label: 'Midrange', detail: '2.5 kHz' },
      { key: 'highMid', label: 'High mid', detail: '6 kHz' },
      { key: 'treble', label: 'Treble', detail: 'High shelf · 3.2 kHz' },
    ];

    panel.innerHTML = `
          <section class="settings-group glass-section">
        <h3>Track transitions</h3>
        <div class="setting-row">
          <div>
            <div class="setting-label">Crossfade</div>
            <div class="setting-description">Overlap the outgoing and incoming tracks with independent volume fades.</div>
          </div>
          <input id="crossfade-enabled" type="checkbox" aria-label="Enable crossfade">
        </div>
        <div class="audio-setting-field">
          <div class="audio-setting-heading">
            <label for="crossfade-duration">Transition duration</label>
            <span class="audio-setting-value" id="crossfade-duration-value"></span>
          </div>
              <input class="audio-setting-range glass-progress" id="crossfade-duration" type="range" min="0.5" max="12" step="0.5">
        </div>
      </section>
          <section class="settings-group glass-section">
        <h3>Equalizer</h3>
        <div class="setting-row">
          <div>
            <div class="setting-label">Enable EQ</div>
            <div class="setting-description">Apply bass, mid, and treble adjustments to the audio output.</div>
          </div>
          <input id="eq-enabled" type="checkbox" aria-label="Enable equalizer">
        </div>
        <div class="eq-presets" role="group" aria-label="Equalizer presets">
          ${Object.keys(audioPlayer.eqPresets).map(name => `
                <button class="eq-btn glass-btn glass-btn-ghost" type="button" data-eq-preset="${name}">${name}</button>
          `).join('')}
        </div>
        <div class="eq-bands">
          ${bands.map(band => `
            <div class="audio-setting-field">
              <div class="audio-setting-heading">
                <label for="eq-${band.key}">${band.label}<span class="setting-description"> · ${band.detail}</span></label>
                <span class="audio-setting-value" id="eq-${band.key}-value"></span>
              </div>
                  <input class="audio-setting-range glass-progress" id="eq-${band.key}" type="range" min="-12" max="12" step="0.5" data-eq-band="${band.key}">
            </div>
          `).join('')}
        </div>
            <button class="btn-secondary glass-btn glass-btn-ghost eq-reset" id="eq-reset" type="button">Reset equalizer</button>
        <p class="settings-note">Equalizer uses the Web Audio API. Works best when the browser can access the audio stream directly. Some YouTube tracks may not support EQ due to playback restrictions.</p>
      </section>
    `;

    const crossfadeEnabled = panel.querySelector('#crossfade-enabled');
    const crossfadeDuration = panel.querySelector('#crossfade-duration');
    const crossfadeValue = panel.querySelector('#crossfade-duration-value');
    const updateCrossfade = () => {
      const duration = Number(crossfadeDuration.value);
      audioPlayer.setCrossfade(crossfadeEnabled.checked, duration);
      crossfadeDuration.disabled = !crossfadeEnabled.checked;
      crossfadeValue.textContent = `${duration.toFixed(1)} sec`;
    };
    crossfadeEnabled.checked = audioPlayer.isCrossfadeEnabled;
    crossfadeDuration.value = String(audioPlayer.crossfadeDuration);
    crossfadeEnabled.addEventListener('change', updateCrossfade);
    crossfadeDuration.addEventListener('input', updateCrossfade);
    updateCrossfade();

    const eqEnabled = panel.querySelector('#eq-enabled');
    const updateEQ = () => {
      audioPlayer.enableEQ(eqEnabled.checked);
      panel.querySelectorAll('[data-eq-band], [data-eq-preset], #eq-reset').forEach(el => {
        el.disabled = !eqEnabled.checked;
      });
    };
    eqEnabled.checked = audioPlayer.eqActive;
    eqEnabled.addEventListener('change', updateEQ);
    updateEQ();

    const syncEqualizer = () => {
      panel.querySelectorAll('[data-eq-band]').forEach(input => {
        const band = input.dataset.eqBand;
        const value = audioPlayer.eqValues[band];
        input.value = String(value);
        const formatted = value > 0 ? `+${value}` : String(value);
        panel.querySelector(`#eq-${band}-value`).textContent = `${formatted} dB`;
      });
      panel.querySelectorAll('[data-eq-preset]').forEach(button => {
        const active = button.dataset.eqPreset === audioPlayer.currentPreset;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      });
    };

    panel.querySelectorAll('[data-eq-preset]').forEach(button => {
      button.addEventListener('click', () => {
        audioPlayer.applyEQPreset(button.dataset.eqPreset);
        syncEqualizer();
      });
    });
    panel.querySelectorAll('[data-eq-band]').forEach(input => {
      input.addEventListener('input', () => {
        audioPlayer.setEQBand(input.dataset.eqBand, Number(input.value));
        syncEqualizer();
      });
    });
    panel.querySelector('#eq-reset').addEventListener('click', () => {
      audioPlayer.resetEQ();
      syncEqualizer();
    });
    syncEqualizer();
  },

  // ===== Mood Playlists =====
    moodPlaylists: [
      { id: 'workout', name: 'Workout Bangers', query: 'workout gym music hits', desc: 'High energy tracks to push your limits', icon: '💪' },
      { id: 'gaming', name: 'Gaming Sessions', query: 'gaming music epic electronic', desc: 'Epic beats for intense gameplay', icon: '🎮' },
      { id: 'relax', name: 'Relax & Chill', query: 'relaxing chill lofi music', desc: 'Calm down and unwind', icon: '😌' },
      { id: 'party', name: 'Party Anthems', query: 'party dance hits club', desc: 'Get the party started', icon: '🎉' },
      { id: 'focus', name: 'Deep Focus', query: 'focus concentration study music', desc: 'Block out noise, stay productive', icon: '🎯' },
      { id: 'lovesongs', name: 'Love Songs', query: 'romantic love songs', desc: 'Heartfelt melodies for two', icon: '❤️' },
      { id: 'sad', name: 'Sad Moments', query: 'sad emotional songs', desc: 'For those rainy day feelings', icon: '🌧️' },
      { id: 'roadtrip', name: 'Road Trip', query: 'road trip travel songs sing along', desc: 'Perfect drives with windows down', icon: '🚗' },
      { id: 'morning', name: 'Morning Boost', query: 'morning upbeat happy music', desc: 'Start your day right', icon: '🌅' },
      { id: 'sleep', name: 'Sleep & Dream', query: 'sleep calm peaceful music', desc: 'Drift away peacefully', icon: '😴' },
      { id: 'desi', name: 'Desi Beats', query: 'bollywood punjabi hit songs', desc: 'The best of Indian music', icon: '🇮🇳' },
      { id: 'edm', name: 'EDM Drop', query: 'EDM electronic dance festival', desc: 'Hands up, bass drop', icon: '🔊' },
    ],

  async loadPlaylists() {
      const content = document.getElementById('playlists-content');
      if (!content) return;
      content.innerHTML = '';

      const header = document.createElement('div');
      header.className = 'view-header';
      header.innerHTML = '<p class="subtitle">Pick a vibe — each playlist opens with dozens of songs you can play in order or shuffle</p>';
      content.appendChild(header);

      const grid = document.createElement('div');
      grid.className = 'glass-grid glass-grid-auto';
      this.moodPlaylists.forEach(mood => {
        const card = document.createElement('div');
        card.className = 'glass-artist-card';
        card.innerHTML = `
          <div style="height: 140px; display:flex; align-items:center; justify-content:center; font-size: 3.5rem; background: var(--gradient-radial-glow);">${mood.icon}</div>
          <div class="artist-info">
            <div class="artist-name">${mood.name}</div>
            <div class="artist-meta"><span>${mood.desc}</span></div>
          </div>
        `;
        card.addEventListener('click', () => this.openMoodPlaylist(mood));
        grid.appendChild(card);
      });
      content.appendChild(grid);
    },

    async openMoodPlaylist(mood) {
      const container = document.getElementById('playlist-detail-content');
      const detailView = document.getElementById('view-playlist-detail');
      if (!container || !detailView) return;

      // Switch to the playlist detail view
      document.querySelectorAll('.view').forEach(v => v.classList.remove('active'));
      detailView.style.display = 'block';
      detailView.classList.add('active');
      document.getElementById('playlist-detail-title').textContent = `${mood.icon} ${mood.name}`;

      container.innerHTML = `
        <div class="loading-state" id="mood-loading">
          <div class="spinner"></div>
          <p>Loading songs for ${mood.name}...</p>
        </div>
      `;

    try {
        const result = await api.searchSongs(mood.query, 0, 50);
        const tracks = this.normalizeTracks(result.tracks || []);
        this.currentMood = { ...mood, tracks };

        if (tracks.length === 0) {
          container.innerHTML = `<div class="empty-state"><p>No songs found for this mood. Try again later.</p></div>`;
        return;
      }

        container.innerHTML = `
          <div class="glass-artist-header">
            <div class="artist-content">
              <div style="width:120px;height:120px;border-radius:var(--border-radius-lg);display:flex;align-items:center;justify-content:center;font-size:3.5rem;background:var(--gradient-radial-glow);border:2px solid var(--glass-border-strong);">${mood.icon}</div>
              <div class="artist-details">
                <h1 style="font-size:1.8rem;">${mood.name}</h1>
                <div class="artist-stats"><span>${tracks.length} songs</span><span>${mood.desc}</span></div>
              </div>
              <div class="artist-actions">
                <button class="glass-btn glass-btn-primary" id="btn-mood-play">▶ Play</button>
                <button class="glass-btn glass-btn-ghost" id="btn-mood-shuffle">🔀 Shuffle</button>
              </div>
            </div>
          </div>
          <div class="glass-section">
            <div id="mood-track-list"></div>
          </div>
        `;

        const list = document.getElementById('mood-track-list');
        tracks.forEach((track, idx) => {
          const row = document.createElement('div');
          row.className = 'glass-list-item';
          row.style.marginBottom = '8px';
          row.innerHTML = `
            <span style="color: var(--text-muted); font-size: 0.8rem; width: 24px; text-align: right;">${idx + 1}</span>
            <div class="queue-item-artwork" style="width:44px;height:44px;">
              <img src="${track.artwork || ''}" alt="" loading="lazy">
            </div>
            <div style="flex:1;min-width:0;">
              <div class="queue-item-title">${track.name}</div>
              <div class="queue-item-artist">${track.artist_name}</div>
          </div>
        `;
          row.addEventListener('click', () => this.playMoodTracks(false, idx));
          list.appendChild(row);
      });

        document.getElementById('btn-mood-play').addEventListener('click', () => this.playMoodTracks(false, 0));
        document.getElementById('btn-mood-shuffle').addEventListener('click', () => this.playMoodTracks(true, 0));
    } catch (err) {
        console.error('Mood playlist error:', err);
        container.innerHTML = `<div class="empty-state"><p>Failed to load songs. Please try again.</p></div>`;
      }
    },

    playMoodTracks(shuffle, startIndex) {
      const mood = this.currentMood;
      if (!mood || !mood.tracks?.length) return;

      let tracks = mood.tracks.slice();
      if (shuffle) {
        tracks = tracks.sort(() => Math.random() - 0.5);
    }

      // Build the queue starting from the clicked track
      const startIdx = shuffle ? 0 : startIndex;
      const ordered = shuffle ? tracks : [tracks[startIdx], ...tracks.slice(0, startIdx), ...tracks.slice(startIdx + 1)];
      audioPlayer.setQueue(ordered, 0);
      audioPlayer.shuffle = shuffle;
      if (UI.els.btnShuffleBar) UI.els.btnShuffleBar.classList.toggle('active', shuffle);
      if (UI.els.immersiveBtnShuffle) UI.els.immersiveBtnShuffle.classList.toggle('active', shuffle);

      const first = ordered[0];
      this.addToRecentlyPlayed(first);
      UI.updatePlayerUI(first);
      UI.updatePlayPauseUI(false);
      UI.renderQueue(audioPlayer.queue, 0);
      const loading = audioPlayer.loadTrack(first);
      this.openImmersivePlayer();
      loading.then(() => {
        UI.toast(shuffle ? `Shuffling ${mood.name}` : `Playing ${mood.name}`);
      }).catch(() => {});
  },

  // ===== Search =====
  handleSearchInput(term) {
    clearTimeout(this.searchDebounceTimer);
    this.searchRequestId += 1;
    this.searchLoadingMore = false;
    UI.setSearchMoreState(false);

    const query = String(term || '').trim();
    if (!query) {
      this.searchTerm = '';
      this.searchResults = [];
      this.searchPagesByType = {};
      this.searchHasMoreByType = {};
      UI.setSearchLoading(false);
      UI.showSearchHistory();
      return;
    }

    this.searchDebounceTimer = setTimeout(() => {
      this.performSearch(query);
      this.addToHistory(query);
    }, 300);
  },

  async performSearch(term) {
    const query = String(term || '').trim();
    if (!query) return;

    clearTimeout(this.searchDebounceTimer);
    const requestId = ++this.searchRequestId;
    this.searchTerm = query;
    this.searchResults = [];
    this.searchPagesByType = { song: 0, album: 0, artist: 0, playlist: 0 };
    this.searchHasMoreByType = { song: true, album: true, artist: true, playlist: true };
    this.searchLoadingMore = false;
    UI.setSearchMoreState(false);
    UI.showSearchResults();
    UI.setSearchLoading(true);

    try {
      const page = await this.fetchSearchPage(query);
      if (requestId !== this.searchRequestId) return;

      this.searchPagesByType = page.pagesByType;
      this.searchHasMoreByType = page.hasMoreByType;
      this.searchResults = this.mergeSearchResults([], page.results).results;
      this.renderSearchResults();

      if (page.requestedCount > 0 && page.failedCount === page.requestedCount) {
        UI.toast('Search could not be completed. Please try again.', 'error');
      } else if (page.failedCount > 0) {
        UI.toast('Some search results could not be loaded. You can retry with Load more results.', 'error');
      }
    } catch (err) {
      if (requestId !== this.searchRequestId) return;
      UI.setSearchLoading(false);
      UI.setSearchEmpty(true);
      UI.setSearchMoreState(false);
      console.error('Search error:', err);
      UI.toast('Search could not be completed. Please try again.', 'error');
    }
  },

  async fetchSearchPage(term) {
    const page = await api.searchSongs(term, this.searchPagesByType.song || 0, this.searchPageSize);
    const results = this.normalizeTracks(page.data?.results || []).map(track => ({ ...track, type: 'song' }));
    const pagesByType = { ...this.searchPagesByType, song: (this.searchPagesByType.song || 0) + 1 };
    const hasMoreByType = { ...this.searchHasMoreByType, song: false };
    return {
      results,
      pagesByType,
      hasMoreByType,
      failedCount: 0,
      requestedCount: 1,
    };
  },

  hasMoreSearchResults(pageData, page) {
    const items = Array.isArray(pageData?.results) ? pageData.results : [];
    if (items.length === 0) return false;

    // Prefer the API's authoritative total when it supplies one.
    const rawTotal = pageData?.total;
    const total = rawTotal === null || rawTotal === undefined || rawTotal === ''
      ? NaN
      : Number(rawTotal);

    if (Number.isFinite(total) && total >= 0) {
      const rawStart = pageData?.start;
      const start = rawStart === null || rawStart === undefined || rawStart === ''
        ? NaN
        : Number(rawStart);
      const nextOffset = Number.isFinite(start) && start >= 0
        ? start + items.length
        : (page + 1) * this.searchPageSize;
      return nextOffset < total;
    }

    // Some API responses omit `total` or return fewer results than requested
    // because the upstream service applies its own page-size cap. In that
    // case, keep pagination available until an actually empty page arrives.
    // This can cause one harmless extra request at the end of the catalogue.
    return true;
  },

  searchResultKey(item) {
    const id = item.id === undefined || item.id === null || item.id === ''
      ? `${item.name || ''}\u0000${item.artist_name || ''}`
      : String(item.id);
    return `${item.type}:${id.toLocaleLowerCase()}`;
  },

  mergeSearchResults(existing, incoming) {
    const merged = existing.slice();
    const seen = new Set(merged.map(item => this.searchResultKey(item)));
    let added = 0;

    incoming.forEach(item => {
      const key = this.searchResultKey(item);
      if (seen.has(key)) return;
      seen.add(key);
      merged.push(item);
      added += 1;
    });

    return { results: merged, added };
  },

  renderSearchResults() {
    UI.showSearchResults();
    UI.setSearchLoading(false);
    if (UI.resultsTitle) UI.resultsTitle.textContent = `Results for "${this.searchTerm}"`;
    if (UI.resultsCount) UI.resultsCount.textContent = `${this.searchResults.length} results`;
    UI.renderSearchResults(this.searchResults);
    UI.setSearchEmpty(this.searchResults.length === 0);
    UI.setSearchMoreState(
      Object.values(this.searchHasMoreByType).some(Boolean),
      this.searchLoadingMore,
    );
  },

  async loadMoreSearchResults() {
    if (
      !this.searchTerm
      || this.searchLoadingMore
      || !Object.values(this.searchHasMoreByType).some(Boolean)
    ) return;

    const requestId = this.searchRequestId;
    this.searchLoadingMore = true;
    UI.setSearchMoreState(true, true);

    try {
      const page = await this.fetchSearchPage(this.searchTerm);
      if (requestId !== this.searchRequestId) return;

      this.searchPagesByType = page.pagesByType;
      this.searchHasMoreByType = page.hasMoreByType;
      this.searchResults = this.mergeSearchResults(this.searchResults, page.results).results;
      this.searchLoadingMore = false;
      this.renderSearchResults();

      if (page.failedCount > 0) {
        UI.toast('Some additional results could not be loaded. Try again.', 'error');
      }
    } catch (err) {
      if (requestId !== this.searchRequestId) return;
      this.searchLoadingMore = false;
      UI.setSearchMoreState(
        Object.values(this.searchHasMoreByType).some(Boolean),
        false,
      );
      console.error('Loading more search results failed:', err);
      UI.toast('Could not load more results. Please try again.', 'error');
    }
  },

  addToHistory(term) {
    if (!term || this.searchHistory.includes(term)) return;
    this.searchHistory.unshift(term);
    if (this.searchHistory.length > 10) this.searchHistory.pop();
    UI.renderHistory(this.searchHistory);
  },

  async loadLyrics(track) {
    const placeholder = document.getElementById('lyrics-placeholder-text');
    const lyricsLines = document.getElementById('lyrics-lines');
    const immersiveLyrics = document.getElementById('immersive-lyrics');

    // HDR support detection for lyrics highlighting
    const hdrSupported = window.matchMedia('(dynamic-range: high)').matches;
    if (lyricsLines) {
      lyricsLines.classList.toggle('lyrics-hdr', hdrSupported);
    }
    if (immersiveLyrics) {
      immersiveLyrics.classList.toggle('lyrics-hdr', hdrSupported);
    }

    if (placeholder) placeholder.textContent = 'Loading lyrics...';
    try {
      const lyrics = await api.getLyrics(track.id);
      if (audioPlayer.currentTrack?.id !== track.id) return;
      if (lyrics) {
        const rawLines = lyrics.split(/\r?\n/).filter(Boolean);
        const timestampPattern = /^\[(\d{1,2}):(\d{2})(?:\.(\d{1,3}))?\]\s*(.*)$/;
        const syncedLines = rawLines.flatMap(text => {
          const match = text.match(timestampPattern);
          if (!match) return [];
          const fraction = match[3] ? Number(`0.${match[3]}`) : 0;
          return [{
            text: match[4],
            start: Number(match[1]) * 60 + Number(match[2]) + fraction,
          }];
        }).filter(line => line.text);
        const lines = syncedLines.length
          ? syncedLines.sort((a, b) => a.start - b.start)
          : rawLines.map(text => ({ text, start: null }));
        UI.renderLyrics(lines);
      } else {
        if (placeholder) placeholder.textContent = 'No lyrics available for this track';
        UI.renderLyrics([]);
      }
    } catch (_) {
      if (audioPlayer.currentTrack?.id !== track.id) return;
      if (placeholder) placeholder.textContent = 'No lyrics available for this track';
      UI.renderLyrics([]);
    }
  },

  // ===== Playback =====
  playTrack(track, queueTracks = null) {
    const trackWithAudio = { ...track };

    if (Array.isArray(queueTracks) && queueTracks.length > 0) {
      const playbackQueue = queueTracks.map(item => item.id === trackWithAudio.id ? trackWithAudio : item);
      const startIndex = playbackQueue.findIndex(item => item.id === trackWithAudio.id);
      audioPlayer.setQueue(playbackQueue, startIndex);
    } else {
      const existingIndex = audioPlayer.queue.findIndex(item => item.id === trackWithAudio.id);
      if (existingIndex >= 0) {
        audioPlayer.queue[existingIndex] = trackWithAudio;
        audioPlayer.queueIndex = existingIndex;
      } else {
        audioPlayer.setQueue([trackWithAudio], 0);
      }
    }
    UI.renderQueue(audioPlayer.queue, audioPlayer.queueIndex);
    this.addToRecentlyPlayed(trackWithAudio);
    UI.updatePlayerUI(trackWithAudio);
    UI.updatePlayPauseUI(false);

    // Start loading synchronously in the click handler so the browser keeps
    // the user's playback permission while the media request is in flight.
    const loading = audioPlayer.loadTrack(trackWithAudio);
    this.openImmersivePlayer();
    return loading.then(() => {
      if (audioPlayer.isPlaying && audioPlayer.currentTrack?.id === trackWithAudio.id) {
        UI.toast(`Now playing: ${trackWithAudio.name}`);
      }
    });
  },

  async nextTrack() {
    await audioPlayer.next();
  },

  async previousTrack() {
    await audioPlayer.previous();
  },

  async togglePlayPause() {
    if (!audioPlayer.currentTrack) return;
    if (audioPlayer.isPlaying) {
      audioPlayer.pause();
    } else {
      await audioPlayer.play();
    }
    UI.updatePlayPauseUI(audioPlayer.isPlaying);
  },

  async toggleFavorite() {
    if (!audioPlayer.currentTrack) return;
    const isFav = this.toggleFavoriteTrack(audioPlayer.currentTrack);
    UI.updateFavouriteUI(isFav);
    UI.toast(isFav ? 'Added to favourites' : 'Removed from favourites');
  },

  async downloadTrack(track) {
    if (!track?.id) return;
    try {
      const data = await api.download(track.id);
      if (data?.url) {
        window.open(data.url, '_blank');
        UI.toast('Opening download page...');
      } else {
        UI.toast('Download not available for this track', 'error');
      }
    } catch (err) {
      console.error('Download error:', err);
      UI.toast('Download failed', 'error');
    }
  },

  async downloadCurrentTrack() {
    if (!audioPlayer.currentTrack) return;
    this.downloadTrack(audioPlayer.currentTrack);
  },

  async toggleShuffle() {
    audioPlayer.setShuffle(!audioPlayer.shuffle);
    UI.els.btnShuffleBar.classList.toggle('active', audioPlayer.shuffle);
    UI.els.immersiveBtnShuffle.classList.toggle('active', audioPlayer.shuffle);
    UI.toast(`Shuffle ${audioPlayer.shuffle ? 'on' : 'off'}`);
  },

  async toggleRepeat() {
    const modes = ['off', 'all', 'one'];
    const curr = modes.indexOf(audioPlayer.repeatMode);
    const next = modes[(curr + 1) % modes.length];
    audioPlayer.setRepeat(next);
    UI.els.btnRepeatBar.classList.toggle('active', next !== 'off');
    UI.els.immersiveBtnRepeat.classList.toggle('active', next !== 'off');
    UI.toast(`Repeat: ${next}`);
  },

  setVolume(vol) {
    audioPlayer.setVolume(Number(vol));
    UI.els.volumeSliderBar.value = vol;
  },

  toggleMute() {
    // Simple mute toggle
  },

  seek(time) {
    audioPlayer.seek(time);
  },

  playQueueIndex(idx) {
    if (idx >= 0 && idx < audioPlayer.queue.length) {
      audioPlayer.queueIndex = idx;
      audioPlayer.loadTrack(audioPlayer.queue[idx]);
      UI.renderQueue(audioPlayer.queue, audioPlayer.queueIndex);
      UI.closeQueue();
    }
  },

  addTrackToQueue(track) {
    if (!track) return;
    audioPlayer.queue.push(track);
    UI.renderQueue(audioPlayer.queue, audioPlayer.queueIndex);
    this.savePlaybackState();
    UI.toast(`Added to queue: ${track.name}`);
  },

  addTracksToQueue(tracks, label) {
    if (!tracks.length) {
      UI.toast(`No tracks available for ${label}`, 'error');
      return;
    }
    audioPlayer.queue.push(...tracks);
    UI.renderQueue(audioPlayer.queue, audioPlayer.queueIndex);
    this.savePlaybackState();
    UI.toast(`Added ${tracks.length} tracks from ${label} to queue`);
  },

  clearQueue() {
    const currentTrack = audioPlayer.currentTrack;
    audioPlayer.setQueue(currentTrack ? [currentTrack] : [], currentTrack ? 0 : -1);
    UI.renderQueue(audioPlayer.queue, audioPlayer.queueIndex);
    this.savePlaybackState();
    UI.toast('Up next queue cleared');
  },

  removeQueueItem(index) {
    if (index < 0 || index >= audioPlayer.queue.length || index === audioPlayer.queueIndex) return;
    audioPlayer.queue.splice(index, 1);
    if (index < audioPlayer.queueIndex) audioPlayer.queueIndex -= 1;
    UI.renderQueue(audioPlayer.queue, audioPlayer.queueIndex);
    this.savePlaybackState();
    UI.toast('Removed from queue');
  },

  // ===== Item Detail =====
  async openItemDetail(item) {
    if (item.type === 'album') {
      await this.openAlbumDetail(item.id);
    } else if (item.type === 'artist') {
      await this.openArtistDetail(item.id);
    } else if (item.type === 'playlist') {
      await this.openPlaylistDetail(item.id);
    }
  },

  async openAlbumDetail(id) {
    try {
      const data = await api.getAlbum(id);
      const album = data.data;
      document.getElementById('view-album-detail').style.display = 'block';
      document.getElementById('view-album-detail').classList.add('active');
      document.getElementById('album-detail-title').textContent = album.name;

      const artwork = album.image?.[0]?.url || '';
      const artistName = album.artists?.primary?.[0]?.name || 'Unknown Artist';

      document.getElementById('album-detail-content').innerHTML = `
        <div style="padding-bottom:24px;">
          <div class="detail-artwork">
            <img src="${artwork}" alt="${album.name}" style="width:100%; height:100%; object-fit:cover; border-radius:24px; border:1px solid var(--glass-border);">
          </div>
          <div style="margin-top:24px;">
            <h2 style="font-size:1.75rem; font-weight:700; margin-bottom:8px; letter-spacing:-0.02em; background: var(--text-gradient); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">${album.name}</h2>
            <p style="color:var(--text-secondary); margin-bottom:4px;">${artistName}</p>
            <p style="color:var(--text-muted); font-size:0.85rem;">${album.year} • ${album.songCount || 0} songs • ${album.language}</p>
          </div>
          <div class="detail-actions" style="margin-top:24px; display:flex; gap:12px;">
            <button class="btn-primary" onclick="App.playAlbum('${id}')">Play Album</button>
            <button class="btn-secondary" onclick="App.addAlbumToQueue('${id}')">Add to Queue</button>
          </div>
        </div>
        <div style="padding-top:24px;">
          <h3 style="margin-bottom:16px; color:var(--text-primary);">Tracks</h3>
          <div id="album-tracks" class="library-content"></div>
        </div>
      `;

      // Load tracks
      const tracksContainer = document.getElementById('album-tracks');
      tracksContainer.innerHTML = '';
      const albumTracks = this.normalizeTracks(album.songs || []);
      albumTracks.forEach((track, idx) => {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '12px';
        row.style.padding = '12px';
        row.style.borderBottom = '1px solid var(--glass-border)';
        row.innerHTML = `
          <div style="width:44px; height:44px; border-radius:8px; overflow:hidden; background:#000; flex-shrink:0;">
            <img src="${track.artwork || api.getArtwork('', 200, 200)}" style="width:100%; height:100%; object-fit:cover;">
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-weight:600; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${track.name}</div>
            <div style="font-size:0.8rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${track.artist_name}</div>
          </div>
          <div style="font-size:0.8rem; color:var(--text-muted);">${idx + 1}</div>
        `;
        row.addEventListener('click', () => this.playTrack(track, albumTracks));
        tracksContainer.appendChild(row);
      });
    } catch (err) {
      console.error('Album detail error:', err);
      UI.toast('Failed to load album', 'error');
    }
  },

  async openArtistDetail(id) {
    try {
      const data = await api.getArtist(id);
      const artist = data.data;
      document.getElementById('view-artist-detail').style.display = 'block';
      document.getElementById('view-artist-detail').classList.add('active');
      document.getElementById('artist-detail-title').textContent = artist.name;

      const artwork = artist.image?.[0]?.url || '';

      document.getElementById('artist-detail-content').innerHTML = `
        <div style="padding-bottom:24px;">
          <div style="text-align:center;">
            <div style="width:200px; height:200px; border-radius:24px; overflow:hidden; margin:0 auto 16px; background:#000; border:1px solid var(--glass-border);">
              <img src="${artwork}" alt="${artist.name}" style="width:100%; height:100%; object-fit:cover;">
            </div>
            <h2 style="font-size:1.75rem; font-weight:700; margin-bottom:8px; letter-spacing:-0.02em; background: var(--text-gradient); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">${artist.name}</h2>
            <p style="color:var(--text-secondary);">${artist.dominantLanguage || 'Artist'} • ${artist.followerCount ? this.formatNumber(artist.followerCount) + ' followers' : ''}</p>
          </div>
          <div class="detail-actions" style="margin-top:24px; display:flex; gap:12px; justify-content:center;">
            <button class="btn-primary" onclick="App.playArtistSongs('${id}')">Play Top Songs</button>
          </div>
        </div>
        <div style="padding-top:24px;">
          <h3 style="margin-bottom:16px; color:var(--text-primary);">Top Songs</h3>
          <div id="artist-songs" class="library-content"></div>
        </div>
      `;

      // Load top songs
      const topSongs = artist.topSongs || [];
      const tracksContainer = document.getElementById('artist-songs');
      tracksContainer.innerHTML = '';
      const artistTracks = this.normalizeTracks(topSongs.slice(0, 20));
      artistTracks.forEach((track, idx) => {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '12px';
        row.style.padding = '12px';
        row.style.borderBottom = '1px solid var(--glass-border)';
        row.innerHTML = `
          <div style="width:44px; height:44px; border-radius:8px; overflow:hidden; background:#000; flex-shrink:0;">
            <img src="${track.artwork || ''}" style="width:100%; height:100%; object-fit:cover;">
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-weight:600; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${track.name}</div>
            <div style="font-size:0.8rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${track.artist_name}</div>
          </div>
          <div style="font-size:0.8rem; color:var(--text-muted);">${idx + 1}</div>
        `;
        row.addEventListener('click', () => this.playTrack(track, artistTracks));
        tracksContainer.appendChild(row);
      });
    } catch (err) {
      console.error('Artist detail error:', err);
      UI.toast('Failed to load artist', 'error');
    }
  },

  async playArtistSongs(id) {
    try {
      const data = await api.getArtistById(id, 0, 20, 0);
      const artist = data.data;
      const topSongs = artist.topSongs || [];
      if (topSongs.length > 0) {
        const tracks = this.normalizeTracks(topSongs);
        audioPlayer.setQueue(tracks, 0);
        await this.playTrack(tracks[0], tracks);
        UI.toast(`Playing ${artist.name}`);
      }
    } catch (err) {
      console.error('Play artist songs error:', err);
    }
  },

  async openPlaylistDetail(id) {
    try {
      const data = await api.getPlaylist(id, 0, 50);
      const playlist = data.data;
      document.getElementById('view-playlist-detail').style.display = 'block';
      document.getElementById('view-playlist-detail').classList.add('active');
      document.getElementById('playlist-detail-title').textContent = playlist.name;

      const artwork = playlist.image?.[0]?.url || '';

      document.getElementById('playlist-detail-content').innerHTML = `
        <div style="padding-bottom:24px; display:flex; gap:32px; align-items:flex-start;">
          <div style="flex-shrink:0;">
            <div style="width:240px; height:240px; border-radius:24px; overflow:hidden; background:#000; border:1px solid var(--glass-border);">
              <img src="${artwork}" alt="${playlist.name}" style="width:100%; height:100%; object-fit:cover;">
            </div>
          </div>
          <div style="flex:1;">
            <h2 style="font-size:2rem; font-weight:700; margin-bottom:8px; letter-spacing:-0.02em; background: var(--text-gradient); -webkit-background-clip: text; -webkit-text-fill-color: transparent;">${playlist.name}</h2>
            <p style="color:var(--text-secondary); margin-bottom:16px;">${playlist.description || 'Playlist'}</p>
            <p style="color:var(--text-muted); font-size:0.85rem; margin-bottom:24px;">${playlist.songCount || 0} songs • ${playlist.language || ''}</p>
            <div style="display:flex; gap:12px; margin-bottom:24px;">
              <button class="btn-primary" onclick="App.playPlaylist('${id}')">Play Playlist</button>
              <button class="btn-secondary" onclick="App.addPlaylistToQueue('${id}')">Add to Queue</button>
            </div>
            <h3 style="margin-bottom:16px; color:var(--text-primary);">Tracks (${playlist.songCount || 0})</h3>
            <div id="playlist-tracks" class="library-content"></div>
          </div>
        </div>
      `;

      const tracksContainer = document.getElementById('playlist-tracks');
      tracksContainer.innerHTML = '';
      const playlistTracks = this.normalizeTracks(playlist.songs || []);
      playlistTracks.forEach((track, idx) => {
        const row = document.createElement('div');
        row.style.display = 'flex';
        row.style.alignItems = 'center';
        row.style.gap = '12px';
        row.style.padding = '12px';
        row.style.borderBottom = '1px solid var(--glass-border)';
        row.innerHTML = `
          <div style="width:44px; height:44px; border-radius:8px; overflow:hidden; background:#000; flex-shrink:0;">
            <img src="${track.artwork || ''}" style="width:100%; height:100%; object-fit:cover;">
          </div>
          <div style="flex:1; min-width:0;">
            <div style="font-weight:600; color:var(--text-primary); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${track.name}</div>
            <div style="font-size:0.8rem; color:var(--text-muted); white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">${track.artist_name}</div>
          </div>
          <div style="font-size:0.8rem; color:var(--text-muted);">${idx + 1}</div>
        `;
        row.addEventListener('click', () => this.playTrack(track, playlistTracks));
        tracksContainer.appendChild(row);
      });
    } catch (err) {
      console.error('Playlist detail error:', err);
      UI.toast('Failed to load playlist', 'error');
    }
  },

  async playAlbum(id) {
    try {
      const data = await api.getAlbum(id);
      const album = data.data;
      const tracks = this.normalizeTracks(album.songs || []);
      if (tracks.length > 0) {
        audioPlayer.setQueue(tracks, 0);
        await this.playTrack(tracks[0], tracks);
        UI.toast(`Playing album: ${album.name}`);
      }
    } catch (err) {
      console.error('Play album error:', err);
    }
  },

  async playPlaylist(id) {
    try {
      const data = await api.getPlaylist(id, 0, 50);
      const playlist = data.data;
      const tracks = this.normalizeTracks(playlist.songs || []);
      if (tracks.length > 0) {
        audioPlayer.setQueue(tracks, 0);
        await this.playTrack(tracks[0], tracks);
        UI.toast(`Playing playlist: ${playlist.name}`);
      }
    } catch (err) {
      console.error('Play playlist error:', err);
    }
  },

  async addAlbumToQueue(id) {
    try {
      const data = await api.getAlbum(id);
      const album = data.data;
      const tracks = this.normalizeTracks(album.songs || []);
      this.addTracksToQueue(tracks, album.name || 'album');
    } catch (err) {
      console.error('Add to queue error:', err);
      UI.toast('Failed to add album to queue', 'error');
    }
  },

  async addPlaylistToQueue(id) {
    try {
      const data = await api.getPlaylist(id, 0, 50);
      const playlist = data.data;
      const tracks = this.normalizeTracks(playlist.songs || []);
      this.addTracksToQueue(tracks, playlist.name || 'playlist');
    } catch (err) {
      console.error('Add playlist to queue error:', err);
      UI.toast('Failed to add playlist to queue', 'error');
    }
  },

  formatNumber(num) {
    if (num >= 1000000) return (num / 1000000).toFixed(1) + 'M';
    if (num >= 1000) return (num / 1000).toFixed(1) + 'K';
    return num.toString();
  },

  // ===== Immersive player =====
  openImmersivePlayer() {
    if (!audioPlayer.currentTrack) return;
    UI.openImmersive();
  },
  closeImmersivePlayer() {
    UI.closeImmersive();
  },
};

window.App = App;

// Start app when DOM ready
document.addEventListener('DOMContentLoaded', () => App.init());
