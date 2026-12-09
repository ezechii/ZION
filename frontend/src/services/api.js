import { FALLBACK_GENRES, FALLBACK_MOODS, FALLBACK_TRACKS } from '../data/fallbackTracks';

const LOCAL_RATINGS_KEY = 'zion_local_ratings_v1';
const LOCAL_SANCTUARY_TRACKS_KEY = 'zion_local_sanctuary_tracks_v2';
const LOCAL_YT_CACHE_KEY = 'zion_yt_resolutions_v5';
const LOCAL_YT_API_KEY = 'zion_youtube_api_key_v2';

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

export function getStoredYouTubeApiKey() {
  try {
    return (localStorage.getItem(LOCAL_YT_API_KEY) || '').trim();
  } catch {
    return '';
  }
}

export function setStoredYouTubeApiKey(key) {
  try {
    const clean = (key || '').trim();
    if (clean) {
      localStorage.setItem(LOCAL_YT_API_KEY, clean);
    } else {
      localStorage.removeItem(LOCAL_YT_API_KEY);
    }
  } catch {
    // Ignore storage errors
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
 * Résout l'identifiant vidéo YouTube intégrable d'un morceau (cache local -> API PHP/Vite).
 * Avec `fresh: true`, ignore les caches/IDs figés et lance une 2e recherche vérifiée.
 */
export async function resolveYouTubeTrack(track, { fresh = false } = {}) {
  if (!track || track.is_live || track.is_local_file) return null;

  if (!fresh && track.youtube_video_id) {
    return {
      video_id: track.youtube_video_id,
      candidates: [track.youtube_video_id],
      resolved_via: 'track_field',
    };
  }

  const cacheKey = track.deezer_id
    ? `dz:${track.deezer_id}`
    : `${(track.artiste || '').toLowerCase().trim()}::${(track.titre || '').toLowerCase().trim()}`;
  const localCache = readJsonStorage(LOCAL_YT_CACHE_KEY, {});
  if (!fresh && localCache[cacheKey]?.video_id) {
    return localCache[cacheKey];
  }

  const params = new URLSearchParams({
    artist: track.artiste || '',
    title: track.titre || '',
  });
  if (typeof track.id === 'number' && track.id > 0) {
    params.set('track_id', String(track.id));
  }
  if (track.deezer_id) {
    params.set('deezer_id', String(track.deezer_id));
  }
  if (fresh) {
    params.set('fresh', '1');
  }

  const userApiKey = getStoredYouTubeApiKey();
  const isSecureOrLocal =
    typeof window !== 'undefined' &&
    (window.location.protocol === 'https:' || window.location.hostname === 'localhost');
  const headers = userApiKey && isSecureOrLocal ? { 'X-YouTube-Api-Key': userApiKey } : {};

  try {
    const res = await fetchJson(`/api/resolve/youtube?${params.toString()}`, { headers });
    if (res.data?.video_id) {
      localCache[cacheKey] = res.data;
      writeJsonStorage(LOCAL_YT_CACHE_KEY, localCache);
      return res.data;
    }
  } catch {
    // Repli direct si une clé YouTube Data API v3 personnelle est renseignée côté navigateur
    if (userApiKey) {
      try {
        const q = encodeURIComponent(`${track.artiste} ${track.titre} official audio`);
        const ytRes = await fetch(
          `https://www.googleapis.com/youtube/v3/search?part=snippet&type=video&videoEmbeddable=true&maxResults=4&q=${q}&key=${encodeURIComponent(userApiKey)}`
        );
        if (ytRes.ok) {
          const ytData = await ytRes.json();
          const candidates = (ytData?.items || []).map((i) => i?.id?.videoId).filter(Boolean);
          if (candidates.length > 0) {
            const direct = { video_id: candidates[0], candidates, resolved_via: 'client_youtube_api' };
            localCache[cacheKey] = direct;
            writeJsonStorage(LOCAL_YT_CACHE_KEY, localCache);
            return direct;
          }
        }
      } catch {
        return { video_id: null, candidates: [], server_offline: true };
      }
    }
    return { video_id: null, candidates: [], server_offline: true };
  }

  return null;
}

/**
 * Enregistre une notation /10 (pas de 0.5) ou un coup de cœur :
 * - vers POST /api/tracks/upsert-external pour tout morceau découvert sur le catalogue mondial
 * - vers POST /api/ratings pour un morceau déjà présent en base MySQL
 * - avec persistance locale automatique en secours hors Docker.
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

    try {
      const res = await fetchJson('/api/tracks/upsert-external', {
        method: 'POST',
        body: JSON.stringify({
          titre: track.titre,
          artiste: track.artiste,
          album: track.album || null,
          annee: track.annee || null,
          url_pochette: track.url_pochette || null,
          duree_secondes: track.duree_secondes || 210,
          genre_nom: track.genre_nom || null,
          couleur_dominante: track.couleur_dominante || '#6A4E3B',
          bpm: track.bpm || null,
          source_url: track.deezer_url || null,
          deezer_id: track.deezer_id || null,
          youtube_video_id: track.youtube_video_id || null,
          moods: moods || [],
          score_sur_10,
          coup_de_coeur,
          journal_reflexion,
        }),
      });
      const saved = readLocalRatings();
      delete saved[effectiveId];
      if (track.deezer_id) delete saved[`dz_${track.deezer_id}`];
      writeJsonStorage(LOCAL_RATINGS_KEY, saved);
      return { savedOnline: true, data: res.data };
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

  try {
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
