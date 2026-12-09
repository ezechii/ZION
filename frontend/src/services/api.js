import { FALLBACK_GENRES, FALLBACK_MOODS, FALLBACK_TRACKS } from '../data/fallbackTracks';

const LOCAL_RATINGS_KEY = 'zion_local_ratings_v1';

function readLocalRatings() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_RATINGS_KEY) || '{}');
  } catch {
    return {};
  }
}

function applyLocalRatings(tracks) {
  const saved = readLocalRatings();
  return tracks.map((t) => {
    const override = saved[t.id];
    if (!override) return t;
    return {
      ...t,
      note_moyenne: override.score_sur_10,
      coup_de_coeur: override.coup_de_coeur,
      moods: override.moods?.length ? override.moods : t.moods,
      journal_reflexion: override.journal_reflexion || t.journal_reflexion,
    };
  });
}

async function fetchJson(url, options = {}) {
  const response = await fetch(url, {
    headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options,
  });
  const payload = await response.json().catch(() => null);
  if (!response.ok || !payload || payload.status !== 'success') {
    throw new Error(payload?.message || `HTTP ${response.status}`);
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
      tracks: applyLocalRatings(FALLBACK_TRACKS),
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
    return applyLocalRatings(FALLBACK_TRACKS).filter((t) => {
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
    return applyLocalRatings(FALLBACK_TRACKS).sort((a, b) => (a.bpm || 999) - (b.bpm || 999));
  }
}

/**
 * Enregistre une notation /10 (pas de 0.5) vers POST /api/ratings
 * avec persistance locale transparente en mode aperçu hors Docker.
 */
export async function submitRating({ track_id, score_sur_10, coup_de_coeur, journal_reflexion, moods }) {
  try {
    const res = await fetchJson('/api/ratings', {
      method: 'POST',
      body: JSON.stringify({
        track_id,
        score_sur_10,
        coup_de_coeur,
        journal_reflexion,
      }),
    });
    return { savedOnline: true, data: res.data };
  } catch {
    const saved = readLocalRatings();
    saved[track_id] = { score_sur_10, coup_de_coeur, journal_reflexion, moods };
    try {
      localStorage.setItem(LOCAL_RATINGS_KEY, JSON.stringify(saved));
    } catch {
      // Ignore storage quota errors
    }
    return {
      savedOnline: false,
      data: { track_id, score_sur_10, coup_de_coeur, journal_reflexion, moods },
    };
  }
}
