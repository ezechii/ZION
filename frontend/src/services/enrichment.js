const mediaCache = new Map();
const lyricsCache = new Map();
const catalogCache = new Map();
const audiusCache = new Map();

export const LIVE_FLAC_STATIONS = [
  {
    id: 901,
    titre: 'FIP Jazz',
    artiste: 'Radio France · Sans pub',
    album: 'Hi-Fi AAC · Direct',
    annee: 2026,
    url_pochette: null,
    duree_secondes: 0,
    couleur_dominante: '#2D4D6E',
    bpm: 86,
    tonalite_camelot: '8A',
    source_type: 'radio_flac',
    stream_url: 'https://icecast.radiofrance.fr/fipjazz-hifi.aac',
    is_live: true,
    genre_nom: 'Jazz',
    note_moyenne: 9.5,
    coup_de_coeur: true,
    moods: ['Nuit', 'Paix', 'Méditatif'],
  },
  {
    id: 902,
    titre: 'Radio Paradise · Mellow',
    artiste: 'Sélection calme et acoustique',
    album: 'FLAC Lossless · 16-bit',
    annee: 2026,
    url_pochette: null,
    duree_secondes: 0,
    couleur_dominante: '#3D5A45',
    bpm: 82,
    tonalite_camelot: '5A',
    source_type: 'radio_flac',
    stream_url: 'https://stream.radioparadise.com/mellow-flac',
    is_live: true,
    genre_nom: 'Soul / Ambient',
    note_moyenne: 9.5,
    coup_de_coeur: true,
    moods: ['Paix', 'Solaire', 'Méditatif'],
  },
  {
    id: 903,
    titre: 'Radio Paradise · World/Etc',
    artiste: 'Grooves et musiques du monde',
    album: 'FLAC Lossless · 16-bit',
    annee: 2026,
    url_pochette: null,
    duree_secondes: 0,
    couleur_dominante: '#8F5B3C',
    bpm: 94,
    tonalite_camelot: '9A',
    source_type: 'radio_flac',
    stream_url: 'https://stream.radioparadise.com/world-flac',
    is_live: true,
    genre_nom: 'World / Roots',
    note_moyenne: 9.0,
    coup_de_coeur: false,
    moods: ['Élévation', 'Solaire'],
  },
];

const DEEZER_GENRE_CONFIG = {
  all: { chartId: 0, query: 'jazz soul hip hop groove', label: 'Tendances mondiales' },
  jazz: { chartId: 129, query: 'jazz miles davis sade herbie hancock', label: 'Jazz' },
  'roots-reggae': { chartId: 144, query: 'roots reggae bob marley chronixx Damian Marley', label: 'Roots Reggae' },
  'soul-neo-soul': { chartId: 165, query: 'neo soul marvin gaye erykah badu cleo sol', label: 'Soul / Neo-Soul' },
  'samba-bossa': { chartId: 75, query: 'bossa nova samba tom jobim jorge ben elis regina', label: 'Samba / Bossa' },
  'hip-hop-rap': { chartId: 116, query: 'rap hip hop laylow kendrick lamar nujabes', label: 'Hip-Hop / Rap' },
  'cinema-score': { chartId: 173, query: 'film score hans zimmer ludovico einaudi', label: 'Cinema Score' },
  ambient: { chartId: null, query: 'ambient nils frahm brian eno olafur arnalds', label: 'Ambient' },
  electro: { chartId: 106, query: 'electronic kaytranada daft punk bonobo', label: 'Électro' },
};

const PALETTE_FALLBACKS = ['#2D4D6E', '#8F5B3C', '#3D5A45', '#5C4738', '#4A6B6E', '#7D6A32', '#4C334D'];

export function normalizeText(str) {
  return (str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function artistMatches(expectedArtist, candidateArtist) {
  const exp = normalizeText(expectedArtist);
  const cand = normalizeText(candidateArtist);
  if (!exp || !cand) return false;
  if (cand.includes(exp) || exp.includes(cand)) return true;

  const primaryExp = exp.split(/\s+(?:and|et|feat|ft)\s+/)[0].trim();
  return primaryExp.length >= 3 && (cand.includes(primaryExp) || primaryExp.includes(cand));
}

function scoreMatch(track, candArtist, candTitle, candAlbum) {
  if (!artistMatches(track.artiste, candArtist)) return -1;
  let score = 10;

  const expTitle = normalizeText(track.titre);
  const normTitle = normalizeText(candTitle);
  if (normTitle === expTitle) score += 10;
  else if (normTitle.includes(expTitle) || expTitle.includes(normTitle)) score += 5;

  const expAlbum = normalizeText(track.album);
  const normAlbum = normalizeText(candAlbum);
  if (expAlbum && normAlbum) {
    if (normAlbum === expAlbum) score += 8;
    else if (normAlbum.includes(expAlbum) || expAlbum.includes(normAlbum)) score += 4;
  }

  return score;
}

/**
 * Requête JSONP générique vers l'API publique Deezer (aucun blocage CORS).
 */
function fetchDeezerEndpoint(path, params = {}) {
  return new Promise((resolve) => {
    const cbName = `__zion_dz_${Date.now()}_${Math.floor(Math.random() * 1e6)}`;
    const script = document.createElement('script');
    let settled = false;

    const cleanup = () => {
      if (script.parentNode) script.parentNode.removeChild(script);
      delete window[cbName];
    };

    const timer = setTimeout(() => {
      if (!settled) {
        settled = true;
        cleanup();
        resolve(null);
      }
    }, 4500);

    window[cbName] = (payload) => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(payload);
      }
    };

    script.onerror = () => {
      if (!settled) {
        settled = true;
        clearTimeout(timer);
        cleanup();
        resolve(null);
      }
    };

    const searchParams = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        searchParams.set(k, String(v));
      }
    });
    searchParams.set('output', 'jsonp');
    searchParams.set('callback', cbName);

    const cleanPath = path.replace(/^\/+/, '');
    script.src = `https://api.deezer.com/${cleanPath}?${searchParams.toString()}`;
    document.body.appendChild(script);
  });
}

function pickFallbackColor(seedNum) {
  const idx = Math.abs(Number(seedNum) || 0) % PALETTE_FALLBACKS.length;
  return PALETTE_FALLBACKS[idx];
}

export function normalizeDeezerTrack(item, genreLabel = null) {
  if (!item || !item.id) return null;
  const dzId = Number(item.id);
  const cover =
    item.album?.cover_xl ||
    item.album?.cover_big ||
    item.album?.cover_medium ||
    item.artist?.picture_xl ||
    null;

  return {
    id: `dz_${dzId}`,
    deezer_id: dzId,
    deezer_artist_id: item.artist?.id ? Number(item.artist.id) : null,
    deezer_album_id: item.album?.id ? Number(item.album.id) : null,
    deezer_url: item.link || `https://www.deezer.com/track/${dzId}`,
    titre: item.title_short || item.title || 'Titre sans nom',
    artiste: item.artist?.name || 'Artiste inconnu',
    album: item.album?.title || null,
    annee: null,
    url_pochette: cover,
    duree_secondes: Number(item.duration) > 0 ? Number(item.duration) : 210,
    couleur_dominante: pickFallbackColor(dzId),
    bpm: item.bpm && Number(item.bpm) > 0 ? Math.round(Number(item.bpm)) : null,
    tonalite_camelot: null,
    source_type: 'deezer',
    preview_url: item.preview || null,
    genre_nom: genreLabel || null,
    note_moyenne: null,
    coup_de_coeur: false,
    moods: [],
    is_external: true,
  };
}

function normalizeItunesTrack(item, genreLabel = null) {
  if (!item || !item.trackId) return null;
  const itId = Number(item.trackId);
  const cover = item.artworkUrl100
    ? item.artworkUrl100.replace('100x100bb', '1000x1000bb')
    : null;
  const year = item.releaseDate ? Number(String(item.releaseDate).slice(0, 4)) : null;

  return {
    id: `it_${itId}`,
    deezer_id: null,
    itunes_id: itId,
    itunes_url: item.trackViewUrl || null,
    titre: item.trackName || 'Titre sans nom',
    artiste: item.artistName || 'Artiste inconnu',
    album: item.collectionName || null,
    annee: Number.isFinite(year) ? year : null,
    url_pochette: cover,
    duree_secondes: item.trackTimeMillis ? Math.max(30, Math.round(item.trackTimeMillis / 1000)) : 210,
    couleur_dominante: pickFallbackColor(itId),
    bpm: null,
    tonalite_camelot: null,
    source_type: 'deezer',
    preview_url: item.previewUrl || null,
    genre_nom: genreLabel || item.primaryGenreName || null,
    note_moyenne: null,
    coup_de_coeur: false,
    moods: [],
    is_external: true,
  };
}

async function searchItunesCatalogFallback(query, limit = 24, genreLabel = null) {
  try {
    const encoded = encodeURIComponent(query);
    const res = await fetch(
      `https://itunes.apple.com/search?term=${encoded}&entity=song&country=FR&limit=${limit}`
    );
    if (!res.ok) return [];
    const data = await res.json();
    return (data?.results || []).map((it) => normalizeItunesTrack(it, genreLabel)).filter(Boolean);
  } catch {
    return [];
  }
}

function dedupeCatalogTracks(list) {
  const seen = new Set();
  const out = [];
  for (const item of list) {
    if (!item) continue;
    const key = `${normalizeText(item.artiste)}::${normalizeText(item.titre)}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(item);
  }
  return out;
}

/**
 * Recherche en direct dans tout le catalogue mondial Deezer (avec repli iTunes FR).
 */
export async function searchDeezerCatalog(query, limit = 24) {
  const clean = (query || '').trim();
  if (!clean) return [];

  const cacheKey = `search::${clean.toLowerCase()}::${limit}`;
  if (catalogCache.has(cacheKey)) {
    return catalogCache.get(cacheKey);
  }

  const payload = await fetchDeezerEndpoint('search', { q: clean, limit });
  let tracks = (payload?.data || [])
    .map((item) => normalizeDeezerTrack(item))
    .filter(Boolean);

  if (tracks.length === 0) {
    tracks = await searchItunesCatalogFallback(clean, limit);
  }

  const unique = dedupeCatalogTracks(tracks);
  if (unique.length > 0) {
    catalogCache.set(cacheKey, unique);
  }
  return unique;
}

/**
 * Charge les tendances mondiales ou une sélection vivante par genre depuis Deezer.
 */
export async function fetchDeezerChart(genreSlug = null, limit = 18) {
  const slugKey = genreSlug || 'all';
  const cfg = DEEZER_GENRE_CONFIG[slugKey] || {
    chartId: null,
    query: genreSlug ? genreSlug.replace(/-/g, ' ') : 'jazz soul groove',
    label: genreSlug || 'Sélection mondiale',
  };

  const cacheKey = `chart::${slugKey}::${limit}`;
  if (catalogCache.has(cacheKey)) {
    return catalogCache.get(cacheKey);
  }

  const genreLabel = slugKey === 'all' ? null : cfg.label;
  let tracks = [];

  if (cfg.chartId !== null) {
    const chartPayload = await fetchDeezerEndpoint(`chart/${cfg.chartId}/tracks`, { limit });
    const rawList = chartPayload?.data || chartPayload?.tracks?.data || [];
    tracks = rawList.map((item) => normalizeDeezerTrack(item, genreLabel)).filter(Boolean);
  }

  if (tracks.length < 6 && cfg.query) {
    const searchPayload = await fetchDeezerEndpoint('search', { q: cfg.query, limit });
    const extra = (searchPayload?.data || [])
      .map((item) => normalizeDeezerTrack(item, genreLabel))
      .filter(Boolean);
    tracks = [...tracks, ...extra];
  }

  if (tracks.length === 0 && cfg.query) {
    tracks = await searchItunesCatalogFallback(cfg.query, limit, genreLabel);
  }

  const unique = dedupeCatalogTracks(tracks).slice(0, limit);
  if (unique.length > 0) {
    catalogCache.set(cacheKey, unique);
  }
  return unique;
}

/**
 * Récupère des titres similaires / radio d'artiste sur Deezer pour alimenter l'Auto-Mix V2.
 */
export async function fetchDeezerRelatedTracks(track, limit = 16) {
  if (!track) return [];
  const cacheKey = `related::${track.deezer_artist_id || normalizeText(track.artiste)}::${limit}`;
  if (catalogCache.has(cacheKey)) {
    return catalogCache.get(cacheKey);
  }

  let tracks = [];

  if (track.deezer_artist_id) {
    const radioPayload = await fetchDeezerEndpoint(`artist/${track.deezer_artist_id}/radio`, { limit });
    tracks = (radioPayload?.data || [])
      .map((item) => normalizeDeezerTrack(item, track.genre_nom || null))
      .filter(Boolean);
  }

  if (tracks.length < 4 && track.artiste) {
    const fallback = await searchDeezerCatalog(track.artiste, limit);
    tracks = [...tracks, ...fallback];
  }

  const currentKey = `${normalizeText(track.artiste)}::${normalizeText(track.titre)}`;
  const unique = dedupeCatalogTracks(tracks)
    .filter((t) => `${normalizeText(t.artiste)}::${normalizeText(t.titre)}` !== currentKey)
    .slice(0, limit);

  if (unique.length > 0) {
    catalogCache.set(cacheKey, unique);
  }
  return unique;
}

async function lookupDeezer(track) {
  const query = `${track.artiste} ${track.titre}${track.album ? ` ${track.album}` : ''}`;
  const payload = await fetchDeezerEndpoint('search', { q: query, limit: 8 });
  const list = payload?.data || [];
  let best = null;
  let bestScore = -1;

  for (const item of list) {
    const s = scoreMatch(track, item?.artist?.name, item?.title, item?.album?.title);
    if (s > bestScore) {
      bestScore = s;
      best = item;
    }
  }

  if (!best) return null;
  return {
    deezerId: best.id ? Number(best.id) : null,
    deezerArtistId: best.artist?.id ? Number(best.artist.id) : null,
    deezerAlbumId: best.album?.id ? Number(best.album.id) : null,
    deezerUrl: best.link || (best.id ? `https://www.deezer.com/track/${best.id}` : null),
    artworkUrl: best.album?.cover_xl || best.album?.cover_big || null,
    previewUrl: best.preview || null,
    durationSeconds: Number(best.duration) > 0 ? Number(best.duration) : null,
  };
}

async function lookupItunes(track) {
  try {
    const query = encodeURIComponent(`${track.artiste} ${track.titre}`);
    const res = await fetch(`https://itunes.apple.com/search?term=${query}&entity=song&country=FR&limit=8`);
    if (!res.ok) return null;
    const data = await res.json();
    const list = data?.results || [];

    let best = null;
    let bestScore = -1;
    for (const item of list) {
      const s = scoreMatch(track, item?.artistName, item?.trackName, item?.collectionName);
      if (s > bestScore) {
        bestScore = s;
        best = item;
      }
    }

    if (!best) return null;
    return {
      artworkUrl: best.artworkUrl100 ? best.artworkUrl100.replace('100x100bb', '1000x1000bb') : null,
      previewUrl: best.previewUrl || null,
      durationSeconds: best.trackTimeMillis ? Math.round(best.trackTimeMillis / 1000) : null,
    };
  } catch {
    return null;
  }
}

/**
 * Enrichit un morceau du Sanctuaire avec sa pochette HD 1000x1000 et son identifiant Deezer.
 */
export async function enrichTrackMedia(track) {
  if (!track || track.is_live) return null;
  const key = `${track.artiste}::${track.titre}::${track.album || ''}`.toLowerCase();
  if (mediaCache.has(key)) {
    return mediaCache.get(key);
  }

  let result = await lookupDeezer(track);
  if (!result || (!result.artworkUrl && !result.previewUrl)) {
    const fallback = await lookupItunes(track);
    result = {
      deezerId: result?.deezerId || null,
      deezerArtistId: result?.deezerArtistId || null,
      deezerAlbumId: result?.deezerAlbumId || null,
      deezerUrl: result?.deezerUrl || null,
      artworkUrl: result?.artworkUrl || fallback?.artworkUrl || null,
      previewUrl: result?.previewUrl || fallback?.previewUrl || null,
      durationSeconds: result?.durationSeconds || fallback?.durationSeconds || null,
    };
  }

  const finalResult = result.artworkUrl || result.previewUrl || result.deezerId ? result : null;
  mediaCache.set(key, finalResult);
  return finalResult;
}

/**
 * Recherche un flux MP3 320 kbps gratuit et officiel sur Audius v1 si le morceau y est distribué.
 */
export async function lookupAudiusStream(track) {
  if (!track || track.is_live || track.is_local_file || !track.artiste || !track.titre) {
    return null;
  }

  const key = `${normalizeText(track.artiste)}::${normalizeText(track.titre)}`;
  if (audiusCache.has(key)) {
    return audiusCache.get(key);
  }

  try {
    const query = encodeURIComponent(`${track.artiste} ${track.titre}`);
    const res = await fetch(`https://api.audius.co/v1/tracks/search?query=${query}&app_name=ZION`, {
      signal: AbortSignal.timeout(2500),
    });
    if (!res.ok) {
      audiusCache.set(key, null);
      return null;
    }

    const payload = await res.json();
    const list = payload?.data || [];
    const expTitle = normalizeText(track.titre);

    for (const item of list) {
      if (!item?.id || !item.is_streamable) continue;
      if (!artistMatches(track.artiste, item.user?.name)) continue;

      const candTitle = normalizeText(item.title);
      if (!candTitle) continue;
      const strongTitleMatch =
        candTitle === expTitle ||
        (expTitle.length >= 4 && (candTitle.includes(expTitle) || expTitle.includes(candTitle)));
      if (!strongTitleMatch) continue;

      let rejectsVariant = false;
      for (const tag of ['remix', 'cover', 'slowed', 'instrumental', 'nightcore', 'live']) {
        if (candTitle.includes(tag) && !expTitle.includes(tag)) {
          rejectsVariant = true;
          break;
        }
      }
      if (rejectsVariant) continue;

      if (
        track.duree_secondes > 0 &&
        item.duration > 0 &&
        Math.abs(Number(item.duration) - Number(track.duree_secondes)) > 25
      ) {
        continue;
      }

      const found = {
        streamUrl: `https://api.audius.co/v1/tracks/${encodeURIComponent(item.id)}/stream?app_name=ZION`,
        source: 'audius_320',
        duration: Number(item.duration) || track.duree_secondes || 210,
      };
      audiusCache.set(key, found);
      return found;
    }

    audiusCache.set(key, null);
    return null;
  } catch {
    return null;
  }
}

function parseLrc(lrcText) {
  if (!lrcText) return [];
  const lines = [];
  for (const raw of lrcText.split('\n')) {
    const match = raw.match(/^\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\]\s*(.*)$/);
    if (!match) continue;
    const mins = parseInt(match[1], 10);
    const secs = parseInt(match[2], 10);
    const ms = match[3] ? parseInt(match[3].padEnd(3, '0'), 10) : 0;
    const text = match[4].trim();
    if (text) {
      lines.push({ time: mins * 60 + secs + ms / 1000, text });
    }
  }
  return lines;
}

/**
 * Charge les paroles (synchronisées ou texte) depuis LRCLIB (API gratuite sans clé).
 */
export async function fetchLyrics(track) {
  if (!track || track.is_live) {
    return { status: 'live', synced: [], plain: null };
  }

  const key = `${track.artiste}::${track.titre}`.toLowerCase();
  if (lyricsCache.has(key)) {
    return lyricsCache.get(key);
  }

  try {
    const params = new URLSearchParams({
      artist_name: track.artiste,
      track_name: track.titre,
    });
    const res = await fetch(`https://lrclib.net/api/get?${params.toString()}`);
    if (!res.ok) {
      const empty = { status: 'not_found', synced: [], plain: null };
      lyricsCache.set(key, empty);
      return empty;
    }
    const data = await res.json();
    const result = {
      status: data.instrumental ? 'instrumental' : 'found',
      synced: parseLrc(data.syncedLyrics),
      plain: data.plainLyrics || null,
    };
    lyricsCache.set(key, result);
    return result;
  } catch {
    return { status: 'error', synced: [], plain: null };
  }
}

function normalizeDeezerArtist(item) {
  if (!item || !item.id) return null;
  return {
    id: Number(item.id),
    name: item.name || 'Artiste inconnu',
    picture: item.picture_xl || item.picture_big || item.picture_medium || null,
    nb_fan: Number(item.nb_fan) || 0,
    nb_album: Number(item.nb_album) || 0,
  };
}

function normalizeDeezerAlbumCard(item, fallbackArtistName = null, fallbackArtistId = null) {
  if (!item || !item.id) return null;
  const year = item.release_date ? Number(String(item.release_date).slice(0, 4)) : null;
  return {
    id: Number(item.id),
    title: item.title || 'Album sans titre',
    cover: item.cover_xl || item.cover_big || item.cover_medium || null,
    artist_id: item.artist?.id ? Number(item.artist.id) : fallbackArtistId,
    artist_name: item.artist?.name || fallbackArtistName || 'Artiste',
    release_date: item.release_date || null,
    annee: Number.isFinite(year) && year > 0 ? year : null,
    nb_tracks: Number(item.nb_tracks) || 0,
    record_type: item.record_type || 'album',
  };
}

/**
 * Recherche des artistes sur Deezer.
 */
export async function searchDeezerArtists(query, limit = 6) {
  const clean = (query || '').trim();
  if (!clean) return [];

  const cacheKey = `artists::${clean.toLowerCase()}::${limit}`;
  if (catalogCache.has(cacheKey)) {
    return catalogCache.get(cacheKey);
  }

  const payload = await fetchDeezerEndpoint('search/artist', { q: clean, limit });
  const list = (payload?.data || []).map(normalizeDeezerArtist).filter(Boolean);
  if (list.length > 0) {
    catalogCache.set(cacheKey, list);
  }
  return list;
}

/**
 * Recherche des albums sur Deezer.
 */
export async function searchDeezerAlbums(query, limit = 8) {
  const clean = (query || '').trim();
  if (!clean) return [];

  const cacheKey = `albums::${clean.toLowerCase()}::${limit}`;
  if (catalogCache.has(cacheKey)) {
    return catalogCache.get(cacheKey);
  }

  const payload = await fetchDeezerEndpoint('search/album', { q: clean, limit });
  const list = (payload?.data || []).map((a) => normalizeDeezerAlbumCard(a)).filter(Boolean);
  if (list.length > 0) {
    catalogCache.set(cacheKey, list);
  }
  return list;
}

/**
 * Charge la fiche complète d'un artiste (profil, titres populaires et discographie).
 */
export async function fetchDeezerArtistPage(artistRef) {
  const refObj = typeof artistRef === 'string' ? { name: artistRef } : artistRef || {};
  let artistId = refObj.id ? Number(refObj.id) : null;
  const artistName = (refObj.name || '').trim();

  if (!artistId && artistName) {
    const matches = await searchDeezerArtists(artistName, 5);
    const normExp = normalizeText(artistName);
    const exact = matches.find((a) => normalizeText(a.name) === normExp) || matches[0];
    artistId = exact?.id || null;
  }

  if (!artistId) {
    return { artist: artistName ? { id: null, name: artistName, picture: null, nb_fan: 0, nb_album: 0 } : null, topTracks: [], albums: [] };
  }

  const cacheKey = `artist_page::${artistId}`;
  if (catalogCache.has(cacheKey)) {
    return catalogCache.get(cacheKey);
  }

  const [profileRaw, topRaw, albumsRaw] = await Promise.all([
    fetchDeezerEndpoint(`artist/${artistId}`),
    fetchDeezerEndpoint(`artist/${artistId}/top`, { limit: 15 }),
    fetchDeezerEndpoint(`artist/${artistId}/albums`, { limit: 40 }),
  ]);

  const artist = normalizeDeezerArtist(profileRaw) || {
    id: artistId,
    name: artistName || 'Artiste',
    picture: refObj.picture || null,
    nb_fan: 0,
    nb_album: 0,
  };

  const topTracks = dedupeCatalogTracks(
    (topRaw?.data || []).map((item) => normalizeDeezerTrack(item)).filter(Boolean)
  );

  const albumMap = new Map();
  for (const rawAlbum of albumsRaw?.data || []) {
    const normTitle = normalizeText(rawAlbum?.title);
    if (!normTitle) continue;
    const mapped = normalizeDeezerAlbumCard(rawAlbum, artist.name, artist.id);
    if (!mapped) continue;
    const prev = albumMap.get(normTitle);
    if (!prev || (prev.record_type === 'single' && mapped.record_type !== 'single')) {
      albumMap.set(normTitle, mapped);
    }
  }

  const albums = Array.from(albumMap.values()).sort((a, b) => {
    const dateA = a.release_date || `${a.annee || 0}-00-00`;
    const dateB = b.release_date || `${b.annee || 0}-00-00`;
    return dateB.localeCompare(dateA);
  });

  const result = { artist, topTracks, albums };
  if (topTracks.length > 0 || albums.length > 0) {
    catalogCache.set(cacheKey, result);
  }
  return result;
}

/**
 * Charge un album complet Deezer et toute sa liste ordonnée de morceaux.
 */
export async function fetchDeezerAlbumPage(albumRef) {
  const refObj = albumRef || {};
  let albumId = refObj.id ? Number(refObj.id) : null;
  const title = (refObj.title || '').trim();
  const artist = (refObj.artist || refObj.artist_name || '').trim();

  if (!albumId && title) {
    const queries = artist ? [`${artist} ${title}`, title] : [title];
    for (const q of queries) {
      const matches = await searchDeezerAlbums(q, 6);
      if (matches.length > 0) {
        const normTitle = normalizeText(title);
        const normArtist = normalizeText(artist);
        const exact =
          matches.find(
            (m) =>
              normalizeText(m.title) === normTitle &&
              (!normArtist || normalizeText(m.artist_name).includes(normArtist))
          ) ||
          matches.find((m) => normalizeText(m.title).includes(normTitle)) ||
          matches[0];
        if (exact?.id) {
          albumId = exact.id;
          break;
        }
      }
    }
  }

  if (!albumId) {
    return { album: null, tracks: [] };
  }

  const cacheKey = `album_page::${albumId}`;
  if (catalogCache.has(cacheKey)) {
    return catalogCache.get(cacheKey);
  }

  const albumRaw = await fetchDeezerEndpoint(`album/${albumId}`);
  if (!albumRaw || !albumRaw.id) {
    return { album: null, tracks: [] };
  }

  let rawTracks = albumRaw.tracks?.data || [];
  if (rawTracks.length < (Number(albumRaw.nb_tracks) || 0)) {
    const fullTracksPayload = await fetchDeezerEndpoint(`album/${albumId}/tracks`, { limit: 100 });
    if (Array.isArray(fullTracksPayload?.data) && fullTracksPayload.data.length > rawTracks.length) {
      rawTracks = fullTracksPayload.data;
    }
  }

  const album = normalizeDeezerAlbumCard(albumRaw);
  const genreLabel = albumRaw.genres?.data?.[0]?.name || null;

  const tracks = rawTracks
    .map((item, idx) => {
      const normalized = normalizeDeezerTrack(
        {
          ...item,
          album: item.album?.id
            ? item.album
            : {
                id: albumRaw.id,
                title: albumRaw.title,
                cover_xl: albumRaw.cover_xl,
                cover_big: albumRaw.cover_big,
                cover_medium: albumRaw.cover_medium,
              },
          artist: item.artist?.id ? item.artist : albumRaw.artist,
        },
        genreLabel
      );
      if (!normalized) return null;
      return {
        ...normalized,
        track_position: Number(item.track_position) || idx + 1,
        annee: album?.annee || normalized.annee,
        deezer_album_id: album.id,
        url_pochette: normalized.url_pochette || album.cover,
      };
    })
    .filter(Boolean);

  const result = { album, tracks };
  if (tracks.length > 0) {
    catalogCache.set(cacheKey, result);
  }
  return result;
}
