const API_BASE = String(window.HACH_CONFIG?.apiBaseUrl || '').replace(/\/+$/, '');

const api = {
  async request(endpoint, options = {}) {
    const resp = await fetch(`${API_BASE}${endpoint}`, options);
    const data = await resp.json().catch(() => null);
    if (!resp.ok) {
      throw new Error(data?.error || `API error: ${resp.status}`);
    }
    return data;
  },

  async health() {
    return this.request('/api/health');
  },

  async searchSongs(query, page = 0, limit = 20) {
    const data = await this.request(`/api/search?q=${encodeURIComponent(query)}`);
    const tracks = (data?.tracks || []).map(track => ({
      id: track.id,
      name: track.title,
      title: track.title,
      artist_name: track.artist,
      artist: track.artist,
      artwork: track.thumbnail,
      duration: track.duration,
      type: 'song',
      hasLyrics: true,
    }));
    return { data: { results: tracks }, tracks };
  },

  async searchAll(query) {
    return this.searchSongs(query);
  },

  async getLyrics(videoId) {
    const data = await this.request(`/api/lyrics?id=${encodeURIComponent(videoId)}`);
    return data?.lyrics || null;
  },

  async download(videoId) {
    return this.request(`/api/download/${encodeURIComponent(videoId)}`);
  },

  trendingSongs(limit = 20) {
    return this.searchSongs('Arijit Singh', 0, limit);
  },

  // Artist API methods
  async searchArtists(query, page = 0, limit = 20) {
    const data = await this.request(`/api/search/artists?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`);
    const artists = (data?.artists || []).map(artist => ({
      id: artist.id,
      name: artist.name,
      artwork: artist.thumbnail,
      subscribers: artist.subscribers || 0,
      type: 'artist',
    }));
    return { data: { results: artists }, artists };
  },

  async getArtist(artistId) {
    const data = await this.request(`/api/artist/${encodeURIComponent(artistId)}`);
    if (!data?.artist) return null;
    const artist = data.artist;
    return {
      id: artist.id,
      name: artist.name,
      artwork: artist.thumbnail,
      banner: artist.banner,
      description: artist.description,
      subscribers: artist.subscribers || 0,
      topTracks: (artist.topTracks || []).map(track => ({
        id: track.id,
        title: track.title,
        artist: track.artist,
        artwork: track.thumbnail,
        duration: track.duration,
        type: 'song',
        hasLyrics: true,
      })),
      albums: (artist.albums || []).map(album => ({
        id: album.id,
        title: album.title,
        artist: album.artist,
        artwork: album.thumbnail,
        year: album.year,
        type: 'album',
      })),
      relatedArtists: (artist.relatedArtists || []).map(ra => ({
        id: ra.id,
        name: ra.name,
        artwork: ra.thumbnail,
        type: 'artist',
      })),
    };
  },

  async getArtistTopTracks(artistId, limit = 20) {
    const data = await this.request(`/api/artist/${encodeURIComponent(artistId)}/top-tracks?limit=${limit}`);
    const tracks = (data?.tracks || []).map(track => ({
      id: track.id,
      title: track.title,
      artist: track.artist,
      artwork: track.thumbnail,
      duration: track.duration,
      type: 'song',
      hasLyrics: true,
    }));
    return { data: { results: tracks }, tracks };
  },

  async getArtistAlbums(artistId, limit = 20) {
    const data = await this.request(`/api/artist/${encodeURIComponent(artistId)}/albums?limit=${limit}`);
    const albums = (data?.albums || []).map(album => ({
      id: album.id,
      title: album.title,
      artist: album.artist,
      artwork: album.thumbnail,
      year: album.year,
      type: 'album',
    }));
    return { data: { results: albums }, albums };
  },

  async getRelatedArtists(artistId, limit = 10) {
    const data = await this.request(`/api/artist/${encodeURIComponent(artistId)}/related?limit=${limit}`);
    const artists = (data?.artists || []).map(artist => ({
      id: artist.id,
      name: artist.name,
      artwork: artist.thumbnail,
      type: 'artist',
    }));
    return { data: { results: artists }, artists };
  },

  // Playlist API methods
  async searchPlaylists(query, page = 0, limit = 20) {
    const data = await this.request(`/api/search/playlists?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`);
    const playlists = (data?.playlists || []).map(pl => ({
      id: pl.id,
      title: pl.title,
      description: pl.description,
      image: pl.image,
      songCount: pl.songCount,
      type: 'playlist',
    }));
    return { data: { results: playlists }, playlists };
  },

  async getPlaylist(playlistId) {
    const data = await this.request(`/api/playlist/${encodeURIComponent(playlistId)}`);
    if (!data?.playlist) return null;
    const pl = data.playlist;
    return {
      id: pl.id,
      name: pl.name,
      description: pl.description,
      image: pl.image,
      songCount: pl.songCount,
      songs: (pl.songs || []).map(track => ({
        id: track.id,
        title: track.title,
        artist: track.artist,
        artwork: track.thumbnail,
        duration: track.duration,
        type: 'song',
        hasLyrics: true,
      })),
    };
  },

  // Album API methods
  async searchAlbums(query, page = 0, limit = 20) {
    const data = await this.request(`/api/search/albums?q=${encodeURIComponent(query)}&page=${page}&limit=${limit}`);
    const albums = (data?.albums || []).map(album => ({
      id: album.id,
      title: album.title,
      artist: album.artist,
      artwork: album.thumbnail,
      year: album.year,
      type: 'album',
    }));
    return { data: { results: albums }, albums };
  },

  async getAlbum(albumId) {
    const data = await this.request(`/api/album/${encodeURIComponent(albumId)}`);
    if (!data?.album) return null;
    const album = data.album;
    return {
      id: album.id,
      name: album.name,
      artist: album.artist,
      image: album.image,
      year: album.year,
      songCount: album.songCount,
      songs: (album.songs || []).map(track => ({
        id: track.id,
        title: track.title,
        artist: track.artist,
        artwork: track.thumbnail,
        duration: track.duration,
        type: 'song',
        hasLyrics: true,
      })),
    };
  },
};

window.api = api;
