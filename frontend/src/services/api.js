import { FALLBACK_GENRES, FALLBACK_MOODS, FALLBACK_TRACKS } from '../data/fallbackTracks';

async function fetchJson(url) {
  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const payload = await response.json();
  if (payload.status !== 'success') {
    throw new Error(payload.message || 'API error');
  }
  return payload;
}

export async function loadInitialCatalog() {
  try {
    const [tracksRes, genresRes, moodsRes] = await Promise.all([
      fetchJson('/api/tracks?page=1&limit=30'),
      fetchJson('/api/genres'),
      fetchJson('/api/moods'),
    ]);
    return {
      tracks: tracksRes.data,
      genres: genresRes.data,
      moods: moodsRes.data,
      online: true,
    };
  } catch {
    return {
      tracks: FALLBACK_TRACKS,
      genres: FALLBACK_GENRES,
      moods: FALLBACK_MOODS,
      online: false,
    };
  }
}

export async function searchCatalog({ genre, mood, q }) {
  const params = new URLSearchParams();
  if (genre) params.set('genre', genre);
  if (mood) params.set('mood', mood);
  if (q) params.set('q', q);

  try {
    const res = await fetchJson(`/api/tracks/search?${params.toString()}`);
    return res.data;
  } catch {
    return FALLBACK_TRACKS.filter((t) => {
      if (genre && (t.genre_nom || '').toLowerCase() !== genre.toLowerCase()) return false;
      if (mood && !(t.moods || []).some((m) => m.toLowerCase() === mood.toLowerCase())) return false;
      if (q) {
        const needle = q.toLowerCase();
        const hay = `${t.titre} ${t.artiste} ${t.album || ''}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });
  }
}

export async function fetchAutoMixQueue() {
  try {
    const res = await fetchJson('/api/tracks/automix?limit=15');
    return res.data;
  } catch {
    return [...FALLBACK_TRACKS].sort((a, b) => (a.bpm || 999) - (b.bpm || 999));
  }
}
