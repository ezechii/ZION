const mediaCache = new Map();
const lyricsCache = new Map();

export const LIVE_FLAC_STATIONS = [
  {
    id: 901,
    titre: 'Mother Earth Jazz',
    artiste: 'Radio audiophile en direct',
    album: 'Café Jazz Live · FLAC',
    annee: 2026,
    url_pochette: null,
    duree_secondes: 0,
    couleur_dominante: '#2D4D6E',
    bpm: 86,
    tonalite_camelot: '8A',
    source_type: 'radio_flac',
    stream_url: 'https://motherearth.streamserver24.com/listen/motherearth_jazz/motherearth.jazz',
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

function normalizeText(str) {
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

  // Vérifie le premier nom d'artiste (ex. "Bob Marley & The Wailers" -> "bob marley")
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

function fetchDeezerJsonp(query) {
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

    script.src = `https://api.deezer.com/search?q=${encodeURIComponent(query)}&limit=8&output=jsonp&callback=${cbName}`;
    document.body.appendChild(script);
  });
}

async function lookupDeezer(track) {
  const query = `${track.artiste} ${track.titre}${track.album ? ` ${track.album}` : ''}`;
  const payload = await fetchDeezerJsonp(query);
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
    artworkUrl: best.album?.cover_xl || best.album?.cover_big || null,
    previewUrl: best.preview || null,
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
      artworkUrl: best.artworkUrl100 ? best.artworkUrl100.replace('100x100bb', '600x600bb') : null,
      previewUrl: best.previewUrl || null,
    };
  } catch {
    return null;
  }
}

/**
 * Enrichit un morceau avec sa vraie pochette HD et un extrait audio :
 * interroge Deezer (catalogue FR complet, 1000x1000) puis iTunes FR en secours,
 * en vérifiant systématiquement la correspondance de l'artiste.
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
      artworkUrl: result?.artworkUrl || fallback?.artworkUrl || null,
      previewUrl: result?.previewUrl || fallback?.previewUrl || null,
    };
  }

  const finalResult = result.artworkUrl || result.previewUrl ? result : null;
  mediaCache.set(key, finalResult);
  return finalResult;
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
