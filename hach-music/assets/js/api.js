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
};

window.api = api;
