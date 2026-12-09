const mediaCache = new Map();
const lyricsCache = new Map();

export const LIVE_FLAC_STATIONS = [
  {
    id: 901,
    titre: 'Mother Earth Jazz',
    artiste: 'Live Audiophile Stream',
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
    artiste: 'Eclectic Hi-Fi Mix',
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
    artiste: 'Global Grooves & Roots',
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

/**
 * Récupère automatiquement la pochette HD (600x600) et un extrait audio jouable
 * via l'API publique iTunes Search (sans clé API).
 */
export async function enrichTrackMedia(track) {
  if (!track || track.is_live) return null;
  const key = `${track.artiste}::${track.titre}`.toLowerCase();
  if (mediaCache.has(key)) {
    return mediaCache.get(key);
  }

  try {
    const query = encodeURIComponent(`${track.titre} ${track.artiste}`);
    const res = await fetch(`https://itunes.apple.com/search?term=${query}&entity=song&limit=1`);
    if (!res.ok) return null;
    const data = await res.json();
    const match = data?.results?.[0];
    if (!match) {
      mediaCache.set(key, null);
      return null;
    }

    const enriched = {
      artworkUrl: match.artworkUrl100
        ? match.artworkUrl100.replace('100x100bb', '600x600bb')
        : null,
      previewUrl: match.previewUrl || null,
    };
    mediaCache.set(key, enriched);
    return enriched;
  } catch {
    return null;
  }
}

/**
 * Parse un texte LRC "[01:23.45] Paroles..." en tableau d'objets { time, text }.
 */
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
 * Charge les paroles réelles (synchronisées ou texte) depuis LRCLIB (API gratuite sans clé).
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
