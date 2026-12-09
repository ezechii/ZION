const LOCAL_PALETTES = ['#2D4D6E', '#3D5A45', '#5C4738', '#4A6B6E', '#8F5B3C', '#4C334D'];

function parseLocalFilename(fileName) {
  const extMatch = fileName.match(/\.([a-z0-9]+)$/i);
  const localFormat = extMatch ? extMatch[1].toUpperCase() : 'AUDIO';
  const baseName = fileName.replace(/\.[^.]+$/, '').replace(/_/g, ' ').trim();

  const sepIdx = baseName.indexOf(' - ');
  if (sepIdx > 0) {
    return {
      artiste: baseName.slice(0, sepIdx).trim() || 'Fichier local',
      titre: baseName.slice(sepIdx + 3).trim() || baseName,
      localFormat,
    };
  }

  return {
    artiste: 'Fichier local',
    titre: baseName || 'Piste sans nom',
    localFormat,
  };
}

function readAudioFileDuration(blobUrl) {
  return new Promise((resolve) => {
    const probe = new Audio();
    let settled = false;

    const finish = (seconds) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      probe.removeAttribute('src');
      probe.load();
      resolve(seconds);
    };

    const timer = setTimeout(() => finish(240), 2000);

    probe.preload = 'metadata';
    probe.onloadedmetadata = () => {
      const dur = Number.isFinite(probe.duration) && probe.duration > 0 ? Math.round(probe.duration) : 240;
      finish(dur);
    };
    probe.onerror = () => finish(240);
    probe.src = blobUrl;
  });
}

/**
 * Importe des fichiers audio locaux (FLAC, WAV, ALAC, M4A, MP3, OGG, AAC)
 * directement en mémoire navigateur via Object URL sans téléversement réseau.
 */
export async function importLocalAudioFiles(fileList) {
  const files = Array.from(fileList || []).filter(
    (f) =>
      f.type.startsWith('audio/') ||
      /\.(flac|wav|alac|m4a|mp3|ogg|aac)$/i.test(f.name || '')
  );

  const tracks = await Promise.all(
    files.map(async (file, idx) => {
      const blobUrl = URL.createObjectURL(file);
      const { artiste, titre, localFormat } = parseLocalFilename(file.name || 'Piste.flac');
      const duration = await readAudioFileDuration(blobUrl);

      return {
        id: `local_${Date.now()}_${idx}_${Math.floor(Math.random() * 1e5)}`,
        titre,
        artiste,
        album: `Bibliothèque locale · ${localFormat}`,
        annee: new Date(file.lastModified || Date.now()).getFullYear(),
        url_pochette: null,
        duree_secondes: duration,
        couleur_dominante: LOCAL_PALETTES[(file.name.length + idx) % LOCAL_PALETTES.length],
        bpm: null,
        tonalite_camelot: null,
        source_type: 'local',
        stream_url: blobUrl,
        is_local_file: true,
        local_format: localFormat,
        genre_nom: 'Hi-Fi Local',
        note_moyenne: 9.5,
        coup_de_coeur: true,
        moods: ['Paix'],
      };
    })
  );

  return tracks;
}
