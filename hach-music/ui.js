/* ==========================================================================
   HACH MUSIC — UI Module
   ========================================================================== */

const UI = {
  // Elements
  els: {},

  init() {
    this.cacheElements();
    this.bindGlobalEvents();
  },

  cacheElements() {
    this.els = {
      views: document.querySelectorAll('.view'),
      navItems: document.querySelectorAll('.nav-item'),
      sidebar: document.getElementById('sidebar'),
      mainContent: document.getElementById('main-content'),
      viewContainer: document.getElementById('view-container'),
      bottomPlayer: document.getElementById('bottom-player'),
      playerCollapsed: document.getElementById('player-collapsed'),
      playerExpandedBar: document.getElementById('player-expanded-bar'),
      immersivePlayer: document.getElementById('immersive-player'),
      queuePanel: document.getElementById('queue-panel'),
      queueList: document.getElementById('queue-list'),
      queueCount: document.getElementById('queue-count'),
      queueBackdrop: document.getElementById('queue-backdrop'),
      toastContainer: document.getElementById('toast-container'),

      // Player controls
      btnPlayPauseMini: document.getElementById('btn-play-pause-mini'),
      btnPrevMini: document.getElementById('btn-prev-mini'),
      btnNextMini: document.getElementById('btn-next-mini'),
      btnQueueMini: document.getElementById('btn-queue-mini'),
      btnExpandPlayer: document.getElementById('btn-expand-player'),
      btnCloseImmersive: document.getElementById('btn-close-immersive'),
      btnMinimizeImmersive: document.getElementById('btn-minimize-immersive'),
      btnShowLyrics: document.getElementById('btn-show-lyrics'),
      immersiveLyrics: document.getElementById('immersive-lyrics'),
      btnPlayPauseBar: document.getElementById('btn-play-pause-bar'),
      btnPrevBar: document.getElementById('btn-prev-bar'),
      btnNextBar: document.getElementById('btn-next-bar'),
      btnShuffleBar: document.getElementById('btn-shuffle-bar'),
      btnRepeatBar: document.getElementById('btn-repeat-bar'),
      btnFavouriteBar: document.getElementById('btn-favourite-bar'),
      btnQueueBar: document.getElementById('btn-queue-bar'),
      btnCloseQueue: document.getElementById('btn-close-queue'),
      btnClearQueue: document.getElementById('btn-clear-queue'),
      btnVolumeBar: document.getElementById('btn-volume-bar'),
      volumeSliderBar: document.getElementById('volume-slider-bar'),
      expandedSeek: document.getElementById('expanded-seek'),
      expandedTimeCurrent: document.getElementById('expanded-time-current'),
      expandedTimeDuration: document.getElementById('expanded-time-duration'),

      // Download
      btnDownloadBar: document.getElementById('btn-download-bar'),
      btnDownloadImmersive: document.getElementById('btn-download-immersive'),

      // Immersive controls
      immersiveBtnPlayPause: document.getElementById('immersive-btn-play-pause'),
      immersiveBtnPrev: document.getElementById('immersive-btn-prev'),
      immersiveBtnNext: document.getElementById('immersive-btn-next'),
      immersiveBtnShuffle: document.getElementById('immersive-btn-shuffle'),
      immersiveBtnRepeat: document.getElementById('immersive-btn-repeat'),
      immersiveBtnFavourite: document.getElementById('immersive-btn-favourite'),
      immersiveBtnShuffle: document.getElementById('immersive-btn-shuffle'),
      immersiveBtnRepeat: document.getElementById('immersive-btn-repeat'),
      immersiveBtnFavourite: document.getElementById('immersive-btn-favourite'),
      immersiveSeek: document.getElementById('immersive-seek'),
      immersiveTimeCurrent: document.getElementById('immersive-time-current'),
      immersiveTimeDuration: document.getElementById('immersive-time-duration'),
      immersiveArtwork: document.getElementById('immersive-artwork'),
      immersiveSongTitle: document.getElementById('immersive-song-title'),
      immersiveSongArtist: document.getElementById('immersive-song-artist'),
      immersiveSongAlbum: document.getElementById('immersive-song-album'),
      immersiveGlow: document.getElementById('immersive-glow'),
      btnToggleLyrics: document.getElementById('btn-toggle-lyrics'),
      lyricsContainer: document.getElementById('lyrics-container'),
      lyricsPlaceholder: document.getElementById('lyrics-placeholder'),
      lyricsLines: document.getElementById('lyrics-lines'),

      // Bottom player info
      playerArtworkImg: document.getElementById('player-artwork-img'),
      playerSongTitle: document.getElementById('player-song-title'),
      playerSongArtist: document.getElementById('player-song-artist'),
      expandedArtworkImg: document.getElementById('expanded-artwork-img'),
      expandedSongTitle: document.getElementById('expanded-song-title'),
      expandedSongArtist: document.getElementById('expanded-song-artist'),

      // Search
      searchInput: document.getElementById('search-input'),
      btnClearSearch: document.getElementById('btn-clear-search'),
      searchSuggestions: document.getElementById('search-suggestions'),
      searchHistory: document.getElementById('search-history'),
      searchResults: document.getElementById('search-results'),
      resultsGrid: document.getElementById('results-grid'),
      resultsTitle: document.getElementById('results-title'),
      resultsCount: document.getElementById('results-count'),
      searchLoadMoreContainer: document.getElementById('search-load-more-container'),
      btnLoadMoreResults: document.getElementById('btn-load-more-results'),
      resultsEmpty: document.getElementById('results-empty'),
      resultsLoading: document.getElementById('results-loading'),
      historyList: document.getElementById('history-list'),
      btnClearHistory: document.getElementById('btn-clear-history'),

      // API status
      apiStatus: document.getElementById('api-status'),
      apiStatusText: document.getElementById('api-status-text'),
    };
  },

  bindGlobalEvents() {
    // Nav items
    this.els.navItems.forEach(item => {
      item.addEventListener('click', () => {
        const view = item.dataset.view;
        if (view) App.router.navigate(view);
      });
    });

    // Bottom player
    this.els.btnPlayPauseMini.addEventListener('click', () => App.togglePlayPause());
    this.els.btnPrevMini.addEventListener('click', () => App.previousTrack());
    this.els.btnNextMini.addEventListener('click', () => App.nextTrack());
    this.els.btnQueueMini.addEventListener('click', () => this.openQueue());
    this.els.btnExpandPlayer.addEventListener('click', () => App.openImmersivePlayer());

    // Immersive player
    this.els.btnCloseImmersive.addEventListener('click', () => App.closeImmersivePlayer());
    this.els.btnMinimizeImmersive.addEventListener('click', () => App.closeImmersivePlayer());
    this.els.immersiveBtnPlayPause.addEventListener('click', () => App.togglePlayPause());
    this.els.immersiveBtnPrev.addEventListener('click', () => App.previousTrack());
    this.els.immersiveBtnNext.addEventListener('click', () => App.nextTrack());
    this.els.immersiveBtnShuffle.addEventListener('click', () => App.toggleShuffle());
    this.els.immersiveBtnRepeat.addEventListener('click', () => App.toggleRepeat());
    this.els.immersiveBtnFavourite.addEventListener('click', () => App.toggleFavorite());
    this.els.btnShowLyrics.addEventListener('click', () => this.toggleLyrics());
    this.els.btnToggleLyrics.addEventListener('click', () => this.toggleLyrics());
    this.els.immersivePlayer.addEventListener('touchstart', event => {
      if (event.target.closest('button, input, .lyrics-container')) return;
      this.immersiveTouchStartY = event.changedTouches[0]?.clientY;
    }, { passive: true });
    this.els.immersivePlayer.addEventListener('touchend', event => {
      if (!Number.isFinite(this.immersiveTouchStartY)) return;
      const distance = event.changedTouches[0]?.clientY - this.immersiveTouchStartY;
      this.immersiveTouchStartY = null;
      if (distance > 100) App.closeImmersivePlayer();
    }, { passive: true });

    // Expanded bar controls
    this.els.btnPlayPauseBar.addEventListener('click', () => App.togglePlayPause());
    this.els.btnPrevBar.addEventListener('click', () => App.previousTrack());
    this.els.btnNextBar.addEventListener('click', () => App.nextTrack());
    this.els.btnShuffleBar.addEventListener('click', () => App.toggleShuffle());
    this.els.btnRepeatBar.addEventListener('click', () => App.toggleRepeat());
    this.els.btnFavouriteBar.addEventListener('click', () => App.toggleFavorite());
    this.els.btnQueueBar.addEventListener('click', () => this.openQueue());
    this.els.btnCloseQueue.addEventListener('click', () => this.closeQueue());
    this.els.queueBackdrop.addEventListener('click', () => this.closeQueue());
    this.els.btnClearQueue.addEventListener('click', () => App.clearQueue());
    this.els.btnVolumeBar.addEventListener('click', () => App.toggleMute());

    // Download buttons
    if (this.els.btnDownloadBar) {
      this.els.btnDownloadBar.addEventListener('click', () => App.downloadCurrentTrack());
    }
    if (this.els.btnDownloadImmersive) {
      this.els.btnDownloadImmersive.addEventListener('click', () => App.downloadCurrentTrack());
    }

    document.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape') return;
      this.closeQueue();
      if (this.els.immersivePlayer.classList.contains('active')) App.closeImmersivePlayer();
    });

    // Volume slider
    this.els.volumeSliderBar.addEventListener('input', (e) => {
      App.setVolume(parseFloat(e.target.value));
    });

    // Commit seeks only when the user releases the timeline, not on every drag frame.
    [this.els.expandedSeek, this.els.immersiveSeek].forEach(input => {
      input.addEventListener('pointerdown', () => { input.dataset.dragging = 'true'; });
      input.addEventListener('input', () => this.updateSeekPreview(input));
      input.addEventListener('change', () => {
        input.dataset.dragging = 'false';
        App.seek(Number(input.value));
      });
      input.addEventListener('pointercancel', () => {
        input.dataset.dragging = 'false';
        this.updateTimeUI(audioPlayer.getCurrentTime(), audioPlayer.duration);
      });
    });

    // Search
    this.els.searchInput.addEventListener('input', (e) => {
      App.handleSearchInput(e.target.value);
    });
    this.els.btnLoadMoreResults.addEventListener('click', () => App.loadMoreSearchResults());
    this.els.btnClearSearch.addEventListener('click', () => {
      this.els.searchInput.value = '';
      this.els.btnClearSearch.classList.remove('visible');
      this.els.searchSuggestions.style.display = 'none';
      App.handleSearchInput('');
    });

    // Clear history
    if (this.els.btnClearHistory) {
      this.els.btnClearHistory.addEventListener('click', () => {
        App.searchHistory = [];
        UI.renderHistory([]);
      });
    }
  },

  // Navigation
  navigateTo(viewName) {
    // Update nav items
    this.els.navItems.forEach(item => {
      item.classList.toggle('active', item.dataset.view === viewName);
    });

    // Update views
    this.els.views.forEach(view => {
      view.classList.toggle('active', view.id === `view-${viewName}`);
    });

    // Scroll to top
    this.els.mainContent.scrollTop = 0;
  },

  // Player UI
  setTrackArtwork(image, track) {
    const youtubeThumbnail = track?.id
      ? `https://i.ytimg.com/vi/${encodeURIComponent(track.id)}/hqdefault.jpg`
      : '';
    const defaultArtwork = 'assets/icons/hach-music-192.png';
    let tryingYoutubeThumbnail = false;

    image.onerror = () => {
      if (!tryingYoutubeThumbnail && youtubeThumbnail) {
        tryingYoutubeThumbnail = true;
        image.src = youtubeThumbnail;
        return;
      }
      image.onerror = null;
      image.src = defaultArtwork;
    };
    image.src = track?.artwork || youtubeThumbnail || defaultArtwork;
  },

  updatePlayerUI(track) {
    if (!track) {
      this.els.playerSongTitle.textContent = 'Select a song';
      this.els.playerSongArtist.textContent = '';
      this.els.playerArtworkImg.src = '';
      this.els.expandedSongTitle.textContent = '';
      this.els.expandedSongArtist.textContent = '';
      this.els.expandedArtworkImg.src = '';
      return;
    }

    const artwork = track.artwork || '';

    // Bottom player
    this.els.playerSongTitle.textContent = track.name;
    this.els.playerSongArtist.textContent = track.artist_name;
    this.setTrackArtwork(this.els.playerArtworkImg, track);

    // Expanded bar
    this.els.expandedSongTitle.textContent = track.name;
    this.els.expandedSongArtist.textContent = track.artist_name;
    this.setTrackArtwork(this.els.expandedArtworkImg, track);

    // Immersive player
    this.els.immersiveSongTitle.textContent = track.name;
    this.els.immersiveSongArtist.textContent = track.artist_name;
    this.els.immersiveSongAlbum.textContent = track.album_name || '';
    this.setTrackArtwork(this.els.immersiveArtwork, track);

    // Ambient glow based on artwork
    if (artwork) {
      this.els.immersiveGlow.style.background = `radial-gradient(circle at 50% 50%, rgba(13, 110, 253, 0.25) 0%, transparent 60%)`;
      document.documentElement.style.setProperty('--immersive-glow-color', artwork);
    } else {
      this.els.immersiveGlow.style.background = `radial-gradient(circle at 50% 50%, rgba(13, 110, 253, 0.15) 0%, transparent 60%)`;
    }

    // Update favourite state
    const isFav = App.isFavorite(track.id);
    this.updateFavouriteUI(isFav);
  },

  updateFavouriteUI(isFavourite) {
    const fill = isFavourite ? 'var(--text-primary)' : 'none';
    const stroke = isFavourite ? 'var(--text-primary)' : 'var(--text-muted)';

    const favSvgBar = this.els.btnFavouriteBar.querySelector('svg');
    if (favSvgBar) {
      favSvgBar.style.fill = fill;
      favSvgBar.style.stroke = stroke;
    }

    const favSvgImm = this.els.immersiveBtnFavourite.querySelector('svg');
    if (favSvgImm) {
      favSvgImm.style.fill = fill;
      favSvgImm.style.stroke = stroke;
    }
  },

  updatePlayPauseUI(isPlaying) {
    const icon = isPlaying
      ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg>'
      : '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="5 3 19 12 5 21 5 3"/></svg>';

    [this.els.btnPlayPauseMini, this.els.btnPlayPauseBar, this.els.immersiveBtnPlayPause].forEach(btn => {
      if (btn) btn.innerHTML = icon;
    });
  },

  updateTimeUI(currentTime, duration) {
    const formatTime = (sec) => {
      if (!sec || isNaN(sec)) return '00:00';
      const m = Math.floor(sec / 60);
      const s = Math.floor(sec % 60).toString().padStart(2, '0');
      return `${m.toString().padStart(2, '0')}:${s}`;
    };

    const safeDuration = Number.isFinite(duration) ? Math.max(0, duration) : 0;
    const safeCurrent = Number.isFinite(currentTime) ? Math.max(0, currentTime) : 0;
    [this.els.expandedSeek, this.els.immersiveSeek].forEach(input => {
      input.max = String(safeDuration);
      if (input.dataset.dragging !== 'true') {
        input.value = String(Math.min(safeCurrent, safeDuration || safeCurrent));
      }
    });
    if (this.els.expandedSeek.dataset.dragging !== 'true') {
      this.els.expandedTimeCurrent.textContent = formatTime(safeCurrent);
    }
    this.els.expandedTimeDuration.textContent = formatTime(safeDuration);
    if (this.els.immersiveSeek.dataset.dragging !== 'true') {
      this.els.immersiveTimeCurrent.textContent = formatTime(safeCurrent);
    }
    this.els.immersiveTimeDuration.textContent = formatTime(safeDuration);
  },

  updateSeekPreview(input) {
    const currentTime = Math.max(0, Number(input.value) || 0);
    const formatTime = sec => `${Math.floor(sec / 60).toString().padStart(2, '0')}:${Math.floor(sec % 60).toString().padStart(2, '0')}`;
    const target = input === this.els.expandedSeek ? this.els.expandedTimeCurrent : this.els.immersiveTimeCurrent;
    target.textContent = formatTime(currentTime);
  },

  // Immersive player
  openImmersive() {
    clearTimeout(this.immersiveCloseTimer);
    this.els.immersivePlayer.style.display = 'flex';
    document.body.classList.add('immersive-open');
    requestAnimationFrame(() => {
      this.els.immersivePlayer.classList.add('active');
    });
    document.body.style.overflow = 'hidden';
  },

  closeImmersive() {
    this.els.immersivePlayer.classList.remove('active');
    this.els.immersiveLyrics.classList.remove('visible');
    this.els.btnShowLyrics.setAttribute('aria-expanded', 'false');
    this.els.btnShowLyrics.textContent = 'Lyrics';
    document.body.classList.remove('immersive-open');
    this.immersiveCloseTimer = setTimeout(() => {
      if (!this.els.immersivePlayer.classList.contains('active')) {
        this.els.immersivePlayer.style.display = 'none';
      }
    }, 400);
    document.body.style.overflow = '';
  },

  toggleLyrics() {
    const visible = this.els.immersiveLyrics.classList.toggle('visible');
    this.els.btnShowLyrics.setAttribute('aria-expanded', String(visible));
    this.els.btnShowLyrics.textContent = visible ? 'Hide Lyrics' : 'Lyrics';
    if (visible) {
      this.els.lyricsLines.querySelector('.lyric-line.active')
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  },

  renderLyrics(lines) {
    this.els.lyricsLines.innerHTML = '';
    if (!lines || lines.length === 0) {
      this.els.lyricsPlaceholder.style.display = 'flex';
      this.els.lyricsLines.style.display = 'none';
      this.hasSyncedLyrics = false;
      this.lastActiveLyricIndex = -1;
      return;
    }
    this.els.lyricsPlaceholder.style.display = 'none';
    this.els.lyricsLines.style.display = 'flex';
    lines.forEach((line, idx) => {
      const el = document.createElement('div');
      el.className = 'lyric-line';
      el.textContent = line.text;
      if (Number.isFinite(line.start)) el.dataset.start = String(line.start);
      el.dataset.index = idx;
      if (Number.isFinite(line.start)) {
        el.addEventListener('click', () => App.seek(line.start));
      }
      this.els.lyricsLines.appendChild(el);
    });
    this.hasSyncedLyrics = lines.some(line => Number.isFinite(line.start));
    this.lastActiveLyricIndex = -1;
  },

  updateLyricLine(currentTime) {
    if (!this.hasSyncedLyrics) return;
    const lines = this.els.lyricsLines.children;
    let low = 0;
    let high = lines.length - 1;
    let activeIdx = -1;
    while (low <= high) {
      const middle = (low + high) >> 1;
      if (Number(lines[middle].dataset.start) <= currentTime) {
        activeIdx = middle;
        low = middle + 1;
      } else {
        high = middle - 1;
      }
    }
    if (this.lastActiveLyricIndex === activeIdx) return;
    if (this.lastActiveLyricIndex >= 0) {
      lines[this.lastActiveLyricIndex]?.classList.remove('active');
    }
    if (activeIdx < 0) {
      this.lastActiveLyricIndex = -1;
      return;
    }
    lines[activeIdx].classList.add('active');
    this.lastActiveLyricIndex = activeIdx;
    if (this.els.immersiveLyrics.classList.contains('visible')) {
      lines[activeIdx].scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  },

  // Queue
  openQueue() {
    this.renderQueue(audioPlayer.queue, audioPlayer.queueIndex);
    this.els.queuePanel.style.display = 'flex';
  },
  closeQueue() {
    this.els.queuePanel.style.display = 'none';
  },
  renderQueue(queue, currentIndex) {
    const list = this.els.queueList;
    list.innerHTML = '';
    const firstIndex = currentIndex >= 0 ? currentIndex : 0;
    const upcomingCount = currentIndex >= 0
      ? Math.max(0, queue.length - currentIndex - 1)
      : queue.length;
    this.els.queueCount.textContent = `${upcomingCount} ${upcomingCount === 1 ? 'track' : 'tracks'} up next`;

    if (queue.length === 0 || firstIndex >= queue.length) {
      const empty = document.createElement('div');
      empty.className = 'queue-empty';
      empty.textContent = 'Your queue is empty. Add a song or album to get started.';
      list.appendChild(empty);
      return;
    }

    queue.slice(firstIndex).forEach((track, offset) => {
      const idx = firstIndex + offset;
      const item = document.createElement('div');
      item.className = `queue-item ${idx === currentIndex ? 'active' : ''}`;
      const artwork = document.createElement('div');
      artwork.className = 'queue-item-artwork';
      const image = document.createElement('img');
      image.alt = '';
      image.loading = 'lazy';
      this.setTrackArtwork(image, track);
      artwork.appendChild(image);

      const info = document.createElement('div');
      info.className = 'queue-item-info';
      const title = document.createElement('div');
      title.className = 'queue-item-title';
      title.textContent = track.name || 'Unknown track';
      const artist = document.createElement('div');
      artist.className = 'queue-item-artist';
      artist.textContent = track.artist_name || 'Unknown artist';
      info.append(title, artist);

      item.append(artwork, info);
      if (idx === currentIndex) {
        const nowPlaying = document.createElement('span');
        nowPlaying.className = 'queue-now-playing';
        nowPlaying.textContent = 'Playing';
        item.appendChild(nowPlaying);
      } else {
        const remove = document.createElement('button');
        remove.className = 'btn-icon queue-remove';
        remove.type = 'button';
        remove.title = 'Remove from queue';
        remove.setAttribute('aria-label', 'Remove from queue');
        remove.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M5 12h14"/></svg>';
        remove.addEventListener('click', (event) => {
          event.stopPropagation();
          App.removeQueueItem(idx);
        });
        item.appendChild(remove);
      }

      item.addEventListener('click', () => App.playQueueIndex(idx));
      list.appendChild(item);
    });
  },

  // Search
  showSearchResults() {
    this.els.searchHistory.style.display = 'none';
    this.els.searchSuggestions.style.display = 'none';
    this.els.searchResults.style.display = 'block';
  },
  showSearchHistory() {
    this.setSearchMoreState(false);
    this.els.searchHistory.style.display = 'block';
    this.els.searchSuggestions.style.display = 'none';
    this.els.searchResults.style.display = 'none';
  },
  setSearchLoading(loading) {
    this.els.resultsLoading.style.display = loading ? 'flex' : 'none';
    this.els.resultsGrid.style.display = loading ? 'none' : 'grid';
    this.els.resultsEmpty.style.display = 'none';
  },
  setSearchEmpty(show) {
    this.els.resultsEmpty.style.display = show ? 'flex' : 'none';
    this.els.resultsGrid.style.display = show ? 'none' : 'grid';
  },
  setSearchMoreState(show, loading = false) {
    const button = this.els.btnLoadMoreResults;
    this.els.searchLoadMoreContainer.style.display = show ? 'flex' : 'none';
    button.disabled = loading;
    button.setAttribute('aria-busy', loading ? 'true' : 'false');
    button.textContent = loading ? 'Loading...' : 'Load more results';
  },
  renderSearchResults(results) {
    this.els.resultsGrid.innerHTML = '';
    const queueTracks = results.filter(item => item.type === 'song');
    results.forEach(item => {
      const card = this.createResultCard(item, queueTracks);
      this.els.resultsGrid.appendChild(card);
    });
  },
  createResultCard(item, queueTracks = []) {
    const cardItem = item.type ? item : { ...item, type: 'song' };
    const isSong = cardItem.type === 'song';
    const artwork = cardItem.artwork || '';
    const card = document.createElement('div');
      card.className = 'card glass-card glass-lift';
    card.innerHTML = `
      <div class="card-glow"></div>
      <img class="card-artwork" src="${artwork}" alt="${cardItem.name}" loading="lazy">
      <div class="card-info">
        <div class="card-title">${cardItem.name}</div>
        <div class="card-subtitle">${isSong ? cardItem.artist_name : (cardItem.curator_name || cardItem.artist_name || '')}</div>
      </div>
        <button class="card-play glass-btn glass-btn-primary" title="Play">
        <svg viewBox="0 0 24 24" fill="white" width="16" height="16"><polygon points="5 3 19 12 5 21 5 3"/></svg>
      </button>
        ${isSong ? '<button class="card-queue glass-btn glass-btn-ghost" type="button" title="Add to queue" aria-label="Add to queue"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg></button>' : ''}
        ${isSong ? '<button class="card-download glass-btn glass-btn-ghost" type="button" title="Download" aria-label="Download"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg></button>' : ''}
    `;
    this.setTrackArtwork(card.querySelector('.card-artwork'), cardItem);
    card.addEventListener('click', (e) => {
      if (e.target.closest('.card-play, .card-queue, .card-download')) return;
      if (isSong) App.playTrack(cardItem, queueTracks);
      else App.openItemDetail(cardItem);
    });
    card.querySelector('.card-play').addEventListener('click', (e) => {
      e.stopPropagation();
      if (isSong) App.playTrack(cardItem, queueTracks);
    });
    const queueButton = card.querySelector('.card-queue');
    if (queueButton) {
      queueButton.addEventListener('click', (e) => {
        e.stopPropagation();
        App.addTrackToQueue(cardItem);
      });
    }
    const downloadButton = card.querySelector('.card-download');
    if (downloadButton) {
      downloadButton.addEventListener('click', (e) => {
        e.stopPropagation();
        App.downloadTrack(cardItem);
      });
    }
    return card;
  },

  renderSearchSuggestions(suggestions) {
    this.els.searchSuggestions.innerHTML = '';
    suggestions.forEach(s => {
      const div = document.createElement('div');
        div.className = 'history-item glass-btn glass-btn-ghost';
      div.textContent = s;
      div.addEventListener('click', () => {
        this.els.searchInput.value = s;
        App.performSearch(s);
      });
      this.els.searchSuggestions.appendChild(div);
    });
    this.els.searchSuggestions.style.display = suggestions.length ? 'block' : 'none';
  },

  renderHistory(history) {
    this.els.historyList.innerHTML = '';
    history.forEach(s => {
      const div = document.createElement('div');
        div.className = 'history-item glass-btn glass-btn-ghost';
      div.textContent = s;
      div.addEventListener('click', () => {
        this.els.searchInput.value = s;
        App.performSearch(s);
      });
      this.els.historyList.appendChild(div);
    });
  },

  // Home sections
  renderHomeSection(sectionId, items, type = 'song') {
    const container = document.getElementById(sectionId);
    if (!container) return;
    container.innerHTML = '';
    const typedItems = items.map(item => item.type ? item : { ...item, type });
    const queueTracks = type === 'song' ? typedItems : [];
    typedItems.forEach(item => {
      const card = this.createResultCard(item, queueTracks);
      container.appendChild(card);
    });
  },

  // Artists
    renderArtists(artists) {
      const container = document.getElementById('artists-content');
      if (!container) return;
      container.innerHTML = '';
      if (!artists || artists.length === 0) {
        container.innerHTML = `
          <div class="empty-state glass-section">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>
            <p>No artists found</p>
          </div>
        `;
        return;
      }
      const grid = document.createElement('div');
      grid.className = 'glass-grid glass-grid-auto';
      artists.forEach(artist => {
        const card = this.createArtistCard(artist);
        grid.appendChild(card);
      });
      container.appendChild(grid);
    },

    createArtistCard(artist) {
      const artwork = artist.artwork || '';
      const card = document.createElement('div');
      card.className = 'glass-artist-card';
      card.innerHTML = `
        <img class="artist-avatar" src="${artwork}" alt="${artist.name}" loading="lazy">
        <div class="artist-info">
          <div class="artist-name">${artist.name}</div>
          <div class="artist-meta">
            <span>${artist.subscribers ? this.formatCount(artist.subscribers) + ' listeners' : 'Artist'}</span>
          </div>
        </div>
      `;
      card.addEventListener('click', () => App.openArtistDetail(artist.id));
      return card;
    },

    renderArtistDetail(artist) {
      const container = document.getElementById('artist-detail-content');
      if (!container) return;
      document.getElementById('artist-detail-title').textContent = artist.name;

      const topTracks = artist.topTracks || [];
      const albums = artist.albums || [];
      const relatedArtists = artist.relatedArtists || [];

      container.innerHTML = `
        <div class="glass-artist-header">
          ${artist.banner ? `<img class="artist-cover" src="${artist.banner}" alt="" loading="lazy">` : ''}
          <div class="artist-content">
            <img class="artist-avatar-large" src="${artist.artwork || ''}" alt="${artist.name}" loading="lazy">
            <div class="artist-details">
              <h1>${artist.name}</h1>
              <div class="artist-stats">
                <span>${artist.subscribers ? this.formatCount(artist.subscribers) + ' listeners' : ''}</span>
                ${artist.description ? `<span>${artist.description}</span>` : ''}
              </div>
            </div>
            <div class="artist-actions">
              <button class="glass-btn glass-btn-primary" onclick="App.playArtistTopTracks('${artist.id}')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><polygon points="5 3 19 12 5 21 5 3"/></svg>
                <span>Play</span>
              </button>
              <button class="glass-btn glass-btn-ghost" onclick="App.shuffleArtistTopTracks('${artist.id}')">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" width="18" height="18"><path d="M19 20H9M15 4H5"/><path d="M10 4v16M20 4v16"/></svg>
                <span>Shuffle</span>
              </button>
            </div>
          </div>
        </div>

        ${topTracks.length > 0 ? `
          <div class="glass-section">
            <div class="section-header">
              <h2>Popular Tracks</h2>
                        <a href="#" class="view-all glass-btn glass-btn-ghost" onclick="App.viewAllArtistTracks('${artist.id}'); return false;">View All</a>
            </div>
            <div class="horizontal-scroll glass-scrollbar" id="artist-top-tracks">
              ${topTracks.slice(0, 20).map((track, idx) => this.createTrackListItem(track, idx + 1)).join('')}
            </div>
          </div>
        ` : ''}

        ${albums.length > 0 ? `
          <div class="glass-section">
            <div class="section-header">
              <h2>Albums</h2>
                        <a href="#" class="view-all glass-btn glass-btn-ghost" onclick="App.viewAllArtistAlbums('${artist.id}'); return false;">View All</a>
            </div>
            <div class="horizontal-scroll glass-scrollbar" id="artist-albums">
              ${albums.slice(0, 10).map(album => this.createAlbumCard(album)).join('')}
            </div>
          </div>
        ` : ''}

        ${relatedArtists.length > 0 ? `
          <div class="glass-section">
            <div class="section-header">
              <h2>Related Artists</h2>
            </div>
            <div class="horizontal-scroll glass-scrollbar" id="artist-related">
              ${relatedArtists.slice(0, 10).map(related => this.createArtistCard(related).outerHTML).join('')}
            </div>
          </div>
        ` : ''}
      `;
    },

    createTrackListItem(track, index) {
      const artwork = track.artwork || '';
      const duration = track.duration ? this.formatDuration(track.duration) : '';
      return `
        <div class="glass-list-item" data-track-id="${track.id}" style="width: 300px; flex-shrink: 0;">
          <div class="queue-item-artwork" style="width: 40px; height: 40px;">
            <img src="${artwork}" alt="" loading="lazy">
          </div>
          <div class="queue-item-info" style="flex: 1; min-width: 0;">
            <div style="display: flex; align-items: center; gap: 8px;">
              <span style="color: var(--text-muted); font-size: 0.8rem; width: 24px; text-align: right;">${index}</span>
              <div class="queue-item-title" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${track.title || track.name}</div>
            </div>
            <div class="queue-item-artist" style="white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${track.artist}</div>
          </div>
          <span style="color: var(--text-muted); font-size: 0.75rem;">${duration}</span>
        </div>
      `;
    },

    createAlbumCard(album) {
      const artwork = album.artwork || '';
      return `
            <div class="card glass-card glass-lift" style="width: 160px; height: 200px;" data-album-id="${album.id}">
          <div class="card-glow"></div>
          <img class="card-artwork" src="${artwork}" alt="${album.title}" loading="lazy">
          <div class="card-info">
            <div class="card-title">${album.title}</div>
            <div class="card-subtitle">${album.year || ''}</div>
          </div>
              <button class="card-play glass-btn glass-btn-primary" title="Play">
            <svg viewBox="0 0 24 24" fill="white" width="16" height="16"><polygon points="5 3 19 12 5 21 5 3"/></svg>
          </button>
        </div>
      `;
    },

    formatCount(count) {
      if (count >= 1000000) return (count / 1000000).toFixed(1) + 'M';
      if (count >= 1000) return (count / 1000).toFixed(1) + 'K';
      return count.toString();
    },

    formatDuration(seconds) {
      const mins = Math.floor(seconds / 60);
      const secs = Math.floor(seconds % 60).toString().padStart(2, '0');
      return `${mins}:${secs}`;
    },

    // Toast
  toast(message, type = 'info') {
    const el = document.createElement('div');
        el.className = 'toast glass-toast';
    el.textContent = message;
    this.els.toastContainer.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      setTimeout(() => el.remove(), 300);
    }, 3000);
  },

  setAPIStatus(connected) {
    const indicator = this.els.apiStatus;
    const text = this.els.apiStatusText;
    if (connected) {
      indicator.classList.add('connected');
      text.textContent = 'Connected';
    } else {
      indicator.classList.remove('connected');
      text.textContent = 'Disconnected';
    }
  },
};

window.UI = UI;
