import { FALLBACK_GENRES, FALLBACK_MOODS, FALLBACK_TRACKS } from '../data/fallbackTracks';

const LOCAL_RATINGS_KEY = 'zion_local_ratings_v1';
const LOCAL_SANCTUARY_TRACKS_KEY = 'zion_local_sanctuary_tracks_v2';

function readJsonStorage(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
  } catch {
    return fallback;
  }
}

function writeJsonStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors
  }
}

export function readLocalRatings() {
  return readJsonStorage(LOCAL_RATINGS_KEY, {});
}

export function readLocalExternalTracks() {
  return readJsonStorage(LOCAL_SANCTUARY_TRACKS_KEY, []);
}

export function saveLocalExternalTrack(track) {
  if (!track) return;
  const list = readLocalExternalTracks();
  const idx = list.findIndex(
    (item) =>
      item.id === track.id ||
      (track.deezer_id && item.deezer_id === track.deezer_id)
  );
  const cleanTrack = { ...track, is_external: false };
  if (idx >= 0) {
    list[idx] = { ...list[idx], ...cleanTrack };
  } else {
    list.unshift(cleanTrack);
  }
  writeJsonStorage(LOCAL_SANCTUARY_TRACKS_KEY, list);
}

export function applyLocalRatings(tracks) {
  const saved = readLocalRatings();
  return tracks.map((t) => {
    const override = saved[t.id] || (t.deezer_id ? saved[`dz_${t.deezer_id}`] : null);
    if (!override) return t;
    return {
      ...t,
      note_moyenne: override.score_sur_10 ?? t.note_moyenne,
      coup_de_coeur: override.coup_de_coeur ?? t.coup_de_coeur,
      moods: override.moods?.length ? override.moods : t.moods,
      journal_reflexion: override.journal_reflexion ?? t.journal_reflexion,
    };
  });
}

function getOfflineSanctuaryTracks() {
  const externalSaved = readLocalExternalTracks();
  const baseIds = new Set(externalSaved.map((t) => t.id));
  const merged = [...externalSaved, ...FALLBACK_TRACKS.filter((t) => !baseIds.has(t.id))];
  return applyLocalRatings(merged);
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
      fetchJson('/api/tracks?page=1&limit=40'),
      fetchJson('/api/genres'),
      fetchJson('/api/moods'),
    ]);
    return {
      tracks: applyLocalRatings(tracksRes.data),
      genres: genresRes.data,
      moods: moodsRes.data,
      online: true,
    };
  } catch {
    return {
      tracks: getOfflineSanctuaryTracks(),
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
    return applyLocalRatings(res.data);
  } catch {
    return getOfflineSanctuaryTracks().filter((t) => {
      if (genre) {
        const gNorm = (t.genre_nom || '').toLowerCase();
        const slugNorm = genre.replace(/-/g, ' ').toLowerCase();
        if (!gNorm.includes(slugNorm.split(' ')[0])) return false;
      }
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
    return applyLocalRatings(res.data);
  } catch {
    return getOfflineSanctuaryTracks().sort((a, b) => (a.bpm || 999) - (b.bpm || 999));
  }
}

/**
 * Enregistre une notation /10 (pas de 0.5) vers POST /api/ratings
 * et persiste tout morceau externe découvert sur le catalogue mondial dans le Sanctuaire.
 */
export async function submitRating({
  track,
  track_id,
  score_sur_10,
  coup_de_coeur,
  journal_reflexion,
  moods,
}) {
  const effectiveId = track_id ?? track?.id;

  if (track && (track.is_external || typeof effectiveId === 'string')) {
    saveLocalExternalTrack({
      ...track,
      note_moyenne: score_sur_10,
      coup_de_coeur,
      moods: moods?.length ? moods : track.moods || [],
      journal_reflexion,
    });
  }

  try {
    if (typeof effectiveId === 'number') {
      const res = await fetchJson('/api/ratings', {
        method: 'POST',
        body: JSON.stringify({
          track_id: effectiveId,
          score_sur_10,
          coup_de_coeur,
          journal_reflexion,
        }),
      });
      return { savedOnline: true, data: res.data };
    }
    throw new Error('External catalog track pending ZION-11 upsert');
  } catch {
    const saved = readLocalRatings();
    saved[effectiveId] = { score_sur_10, coup_de_coeur, journal_reflexion, moods };
    writeJsonStorage(LOCAL_RATINGS_KEY, saved);
    return {
      savedOnline: false,
      data: { track_id: effectiveId, score_sur_10, coup_de_coeur, journal_reflexion, moods },
    };
  }
}
