import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { AlbumView } from './components/AlbumView';
import { ArtistView } from './components/ArtistView';
import { BottomNav } from './components/BottomNav';
import { HomeView } from './components/HomeView';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingView } from './components/NowPlayingView';
import { FALLBACK_GENRES, FALLBACK_MOODS, FALLBACK_TRACKS } from './data/fallbackTracks';
import { useAudioEngine } from './hooks/useAudioEngine';
import { fetchAutoMixQueue, loadInitialCatalog, searchCatalog } from './services/api';
import {
  enrichTrackMedia,
  fetchDeezerChart,
  fetchDeezerRelatedTracks,
  normalizeText,
  searchDeezerAlbums,
  searchDeezerArtists,
  searchDeezerCatalog,
} from './services/enrichment';
import { importLocalAudioFiles } from './services/localAudio';

function mergeWorldWithSanctuary(worldList, sanctuaryList) {
  if (!worldList.length || !sanctuaryList.length) return worldList;
  const byKey = new Map();
  for (const s of sanctuaryList) {
    if (s.deezer_id) {
      byKey.set(`dz:${s.deezer_id}`, s);
    }
    byKey.set(`txt:${normalizeText(s.artiste)}::${normalizeText(s.titre)}`, s);
  }

  return worldList.map((w) => {
    const match =
      (w.deezer_id && byKey.get(`dz:${w.deezer_id}`)) ||
      byKey.get(`txt:${normalizeText(w.artiste)}::${normalizeText(w.titre)}`);
    if (!match) return w;
    return {
      ...w,
      note_moyenne: match.note_moyenne ?? w.note_moyenne,
      coup_de_coeur: Boolean(match.coup_de_coeur || w.coup_de_coeur),
      moods: match.moods?.length ? match.moods : w.moods,
      journal_reflexion: match.journal_reflexion || w.journal_reflexion,
    };
  });
}

export function App() {
  const [sanctuaryTracks, setSanctuaryTracks] = useState(FALLBACK_TRACKS);
  const [rawWorldTracks, setRawWorldTracks] = useState([]);
  const [worldArtists, setWorldArtists] = useState([]);
  const [worldAlbums, setWorldAlbums] = useState([]);
  const [isWorldLoading, setIsWorldLoading] = useState(true);

  const [queue, setQueue] = useState(FALLBACK_TRACKS);
  const [genres, setGenres] = useState(FALLBACK_GENRES);
  const [moods, setMoods] = useState(FALLBACK_MOODS);

  const [activeGenre, setActiveGenre] = useState(null);
  const [activeMood, setActiveMood] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [currentTrack, setCurrentTrack] = useState(FALLBACK_TRACKS[0]);
  const [autoMixActive, setAutoMixActive] = useState(false);
  const [volume, setVolume] = useState(74);
  const [eqPreset, setEqPreset] = useState('warm_jazz');
  const [viewMode, setViewMode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('view') === 'player' ? 'player' : 'home';
  });
  const [browseReturnView, setBrowseReturnView] = useState('home');
  const [activeArtistRef, setActiveArtistRef] = useState(null);
  const [activeAlbumRef, setActiveAlbumRef] = useState(null);
  const [navStack, setNavStack] = useState([]);
  const [isFluid, setIsFluid] = useState(true);

  const worldTracks = useMemo(
    () => mergeWorldWithSanctuary(rawWorldTracks, sanctuaryTracks),
    [rawWorldTracks, sanctuaryTracks]
  );

  const handleStep = useCallback((delta) => {
    setQueue((q) => {
      if (q.length === 0) return q;
      setCurrentTrack((cur) => {
        const idx = q.findIndex((t) => t.id === cur?.id);
        const nextIdx = idx === -1 ? 0 : (idx + delta + q.length) % q.length;
        return q[nextIdx];
      });
      return q;
    });
  }, []);

  const handleEnded = useCallback(() => handleStep(1), [handleStep]);

  const engine = useAudioEngine({
    track: currentTrack,
    queue,
    volume,
    eqPreset,
    autoMixActive,
    onEnded: handleEnded,
    ytContainerId: 'zion-yt-player-frame',
  });

  // Chargement initial du Sanctuaire + enrichissement des pochettes HD
  useEffect(() => {
    let mounted = true;
    loadInitialCatalog().then(async (res) => {
      if (!mounted) return;
      setSanctuaryTracks(res.tracks);
      setQueue(res.tracks);
      setGenres(res.genres);
      setMoods(res.moods);
      if (res.tracks.length > 0) {
        setCurrentTrack(res.tracks[0]);
      }

      const enrichedList = await Promise.all(
        res.tracks.map(async (t) => {
          if (t.url_pochette && t.preview_url && t.deezer_id) return t;
          const media = await enrichTrackMedia(t);
          if (!media) return t;
          return {
            ...t,
            deezer_id: t.deezer_id || media.deezerId || null,
            deezer_artist_id: t.deezer_artist_id || media.deezerArtistId || null,
            deezer_album_id: t.deezer_album_id || media.deezerAlbumId || null,
            deezer_url: t.deezer_url || media.deezerUrl || null,
            url_pochette: t.url_pochette || media.artworkUrl,
            preview_url: media.previewUrl || t.preview_url || null,
          };
        })
      );

      if (!mounted) return;
      setSanctuaryTracks(enrichedList);
      setQueue((prev) => (prev === res.tracks ? enrichedList : prev));
      setCurrentTrack((cur) => enrichedList.find((t) => t.id === cur?.id) || cur);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Chargement en direct du catalogue mondial Deezer (recherche globale ou tendances par genre)
  useEffect(() => {
    let cancelled = false;
    setIsWorldLoading(true);

    const trimmed = searchQuery.trim();
    const delay = trimmed ? 240 : 40;

    const timer = setTimeout(async () => {
      try {
        if (trimmed) {
          const [tracks, artists, albums] = await Promise.all([
            searchDeezerCatalog(trimmed, 24),
            searchDeezerArtists(trimmed, 6),
            searchDeezerAlbums(trimmed, 8),
          ]);
          if (!cancelled) {
            setRawWorldTracks(tracks);
            setWorldArtists(artists);
            setWorldAlbums(albums);
            setIsWorldLoading(false);
          }
        } else {
          const list = await fetchDeezerChart(activeGenre, 15);
          if (!cancelled) {
            setRawWorldTracks(list);
            setWorldArtists([]);
            setWorldAlbums([]);
            setIsWorldLoading(false);
          }
        }
      } catch {
        if (!cancelled) {
          setIsWorldLoading(false);
        }
      }
    }, delay);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [searchQuery, activeGenre]);

  // Filtrage simultané des sélections du Sanctuaire
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!activeGenre && !activeMood && !searchQuery.trim()) {
        const res = await loadInitialCatalog();
        if (cancelled) return;
        const enriched = await Promise.all(
          res.tracks.map(async (t) => {
            const media = await enrichTrackMedia(t);
            return media
              ? {
                  ...t,
                  deezer_id: t.deezer_id || media.deezerId || null,
                  deezer_artist_id: t.deezer_artist_id || media.deezerArtistId || null,
                  deezer_album_id: t.deezer_album_id || media.deezerAlbumId || null,
                  url_pochette: t.url_pochette || media.artworkUrl,
                  preview_url: media.previewUrl || t.preview_url || null,
                }
              : t;
          })
        );
        if (!cancelled) setSanctuaryTracks(enriched);
        return;
      }

      const results = await searchCatalog({
        genre: activeGenre,
        mood: activeMood,
        q: searchQuery.trim() || null,
      });
      if (!cancelled) {
        const enriched = await Promise.all(
          results.map(async (t) => {
            const media = await enrichTrackMedia(t);
            return media
              ? {
                  ...t,
                  deezer_id: t.deezer_id || media.deezerId || null,
                  deezer_artist_id: t.deezer_artist_id || media.deezerArtistId || null,
                  deezer_album_id: t.deezer_album_id || media.deezerAlbumId || null,
                  url_pochette: t.url_pochette || media.artworkUrl,
                  preview_url: media.previewUrl || t.preview_url || null,
                }
              : t;
          })
        );
        if (!cancelled) setSanctuaryTracks(enriched);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeGenre, activeMood, searchQuery]);

  // Raccourcis clavier PC (Espace = Play/Pause, Échap = Retour accueil)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        engine.togglePlay();
      } else if (e.key === 'Escape' && viewMode === 'player') {
        setViewMode(browseReturnView || 'home');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, browseReturnView, engine]);

  // Extension dynamique de la file Auto-Mix V2 quand on approche de la fin
  useEffect(() => {
    if (!autoMixActive || !currentTrack || currentTrack.is_live || queue.length === 0) return undefined;
    const idx = queue.findIndex((t) => t.id === currentTrack.id);
    if (idx === -1 || idx < queue.length - 2) return undefined;

    let cancelled = false;
    fetchDeezerRelatedTracks(currentTrack, 12).then((related) => {
      if (cancelled || related.length === 0) return;
      setQueue((prev) => {
        const seen = new Set(prev.map((t) => `${normalizeText(t.artiste)}::${normalizeText(t.titre)}`));
        const extras = related.filter(
          (r) => !seen.has(`${normalizeText(r.artiste)}::${normalizeText(r.titre)}`)
        );
        return extras.length > 0 ? [...prev, ...extras] : prev;
      });
    });

    return () => {
      cancelled = true;
    };
  }, [autoMixActive, currentTrack, queue]);

  const openPlayerScreen = () => {
    if (viewMode !== 'player') {
      setBrowseReturnView(viewMode === 'artist' || viewMode === 'album' ? viewMode : 'home');
    }
    setViewMode('player');
  };

  const handleOpenArtist = (artistRef) => {
    if (!artistRef || (!artistRef.name && !artistRef.id)) return;
    setNavStack((prev) => [
      ...prev.slice(-6),
      { viewMode, activeArtistRef, activeAlbumRef },
    ]);
    setActiveArtistRef(artistRef);
    setBrowseReturnView('artist');
    setViewMode('artist');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAlbum = (albumRef) => {
    if (!albumRef || (!albumRef.title && !albumRef.id)) return;
    setNavStack((prev) => [
      ...prev.slice(-6),
      { viewMode, activeArtistRef, activeAlbumRef },
    ]);
    setActiveAlbumRef(albumRef);
    setBrowseReturnView('album');
    setViewMode('album');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleBrowseBack = () => {
    const prev = navStack[navStack.length - 1];
    if (prev) {
      setNavStack((s) => s.slice(0, -1));
      setActiveArtistRef(prev.activeArtistRef);
      setActiveAlbumRef(prev.activeAlbumRef);
      setViewMode(prev.viewMode || 'home');
    } else {
      setBrowseReturnView('home');
      setViewMode('home');
    }
  };

  const handlePlayTrack = (track, openPlayer = false, contextQueue = null) => {
    setAutoMixActive(false);
    if (Array.isArray(contextQueue) && contextQueue.length > 0) {
      setQueue(contextQueue);
    } else if (!queue.some((item) => item.id === track.id)) {
      setQueue((prev) => [track, ...prev]);
    }
    if (track.id === currentTrack?.id) {
      if (!engine.isPlaying) {
        engine.togglePlay();
      }
      if (openPlayer) openPlayerScreen();
      return;
    }
    setCurrentTrack(track);
    engine.requestAutoPlay();
    if (openPlayer) openPlayerScreen();
  };

  const handleImportLocalFiles = async (fileList) => {
    const imported = await importLocalAudioFiles(fileList);
    if (imported.length === 0) return;

    setSanctuaryTracks((prev) => [...imported, ...prev]);
    setQueue((prev) => [...imported, ...prev]);
    setAutoMixActive(false);
    setCurrentTrack(imported[0]);
    engine.requestAutoPlay();
    openPlayerScreen();
  };

  const handleStartAutoMix = async (optionalSeed = null) => {
    const hasExplicitSeed = optionalSeed && typeof optionalSeed === 'object' && typeof optionalSeed.titre === 'string';
    const seed = hasExplicitSeed
      ? optionalSeed
      : currentTrack && !currentTrack.is_live && !currentTrack.is_local_file
        ? currentTrack
        : worldTracks[0] || sanctuaryTracks[0];

    const [sanctuaryOrdered, relatedTracks] = await Promise.all([
      fetchAutoMixQueue(),
      seed ? fetchDeezerRelatedTracks(seed, 16) : Promise.resolve([]),
    ]);

    const rawPool = [
      ...(seed ? [seed] : []),
      ...relatedTracks,
      ...sanctuaryOrdered,
      ...worldTracks,
    ];

    const seen = new Set();
    const deduped = [];
    for (const item of rawPool) {
      if (!item || item.is_live) continue;
      const key = `${normalizeText(item.artiste)}::${normalizeText(item.titre)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      deduped.push(item);
      if (deduped.length >= 24) break;
    }

    if (deduped.length > 0) {
      setAutoMixActive(true);
      setQueue(deduped);
      const nextFirst = deduped[0];
      if (nextFirst.id === currentTrack?.id) {
        if (!engine.isPlaying) {
          engine.togglePlay();
        }
      } else {
        setCurrentTrack(nextFirst);
        engine.requestAutoPlay();
      }
      openPlayerScreen();
    }
  };

  const handleRatingSaved = ({
    track: ratedTrack,
    trackId,
    score_sur_10,
    coup_de_coeur,
    moods: updatedMoods,
    journal_reflexion,
  }) => {
    const patch = (item) =>
      item.id === trackId
        ? { ...item, note_moyenne: score_sur_10, coup_de_coeur, moods: updatedMoods, journal_reflexion }
        : item;

    setSanctuaryTracks((prev) => {
      const exists = prev.some((item) => item.id === trackId);
      if (exists) return prev.map(patch);
      if (!ratedTrack) return prev;
      return [
        {
          ...ratedTrack,
          is_external: false,
          note_moyenne: score_sur_10,
          coup_de_coeur,
          moods: updatedMoods,
          journal_reflexion,
        },
        ...prev,
      ];
    });
    setRawWorldTracks((prev) => prev.map(patch));
    setQueue((prev) => prev.map(patch));
    setCurrentTrack((cur) => (cur ? patch(cur) : cur));
  };

  return (
    <div className="min-h-screen w-full bg-black text-white">
      {/* Lecteur YouTube IFrame API persistant hors-écran (audio intégral sans coupure entre Home et Plein Écran) */}
      <div
        aria-hidden="true"
        className="fixed top-0 -left-[9999px] w-[200px] h-[200px] pointer-events-none overflow-hidden"
      >
        <div id="zion-yt-player-frame" />
      </div>

      <AnimatePresence mode="wait">
        {viewMode === 'home' ? (
          <HomeView
            key="home"
            sanctuaryTracks={sanctuaryTracks}
            worldTracks={worldTracks}
            worldArtists={worldArtists}
            worldAlbums={worldAlbums}
            isWorldLoading={isWorldLoading}
            genres={genres}
            moods={moods}
            activeGenre={activeGenre}
            activeMood={activeMood}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            onSelectGenre={setActiveGenre}
            onSelectMood={setActiveMood}
            onStartAutoMix={handleStartAutoMix}
            onPlayTrack={handlePlayTrack}
            onImportLocalFiles={handleImportLocalFiles}
            onOpenArtist={handleOpenArtist}
            onOpenAlbum={handleOpenAlbum}
          />
        ) : viewMode === 'artist' ? (
          <ArtistView
            key={`artist-${activeArtistRef?.id || activeArtistRef?.name || 'unknown'}`}
            artistRef={activeArtistRef}
            currentTrackId={currentTrack?.id}
            onBack={handleBrowseBack}
            onPlayTrack={handlePlayTrack}
            onStartAutoMix={handleStartAutoMix}
            onOpenAlbum={handleOpenAlbum}
          />
        ) : viewMode === 'album' ? (
          <AlbumView
            key={`album-${activeAlbumRef?.id || activeAlbumRef?.title || 'unknown'}`}
            albumRef={activeAlbumRef}
            currentTrackId={currentTrack?.id}
            onBack={handleBrowseBack}
            onPlayTrack={handlePlayTrack}
            onOpenArtist={handleOpenArtist}
          />
        ) : (
          <NowPlayingView
            key="player"
            track={currentTrack}
            queue={queue}
            isPlaying={engine.isPlaying}
            isBuffering={engine.isBuffering}
            currentTime={engine.currentTime}
            duration={engine.duration}
            levels={engine.levels}
            audioError={engine.audioError}
            playbackMode={engine.playbackMode}
            volume={volume}
            eqPreset={eqPreset}
            onChangeVolume={setVolume}
            onChangeEqPreset={setEqPreset}
            onSeekPercent={engine.seekToPercent}
            onTogglePlay={engine.togglePlay}
            onPrev={() => {
              engine.requestAutoPlay();
              handleStep(-1);
            }}
            onNext={() => {
              engine.requestAutoPlay();
              handleStep(1);
            }}
            onMinimize={() => setViewMode(browseReturnView || 'home')}
            onSelectTrack={(item) => handlePlayTrack(item, true)}
            onOpenArtist={handleOpenArtist}
            onOpenAlbum={handleOpenAlbum}
            isFluid={isFluid}
            onToggleFluid={() => setIsFluid((v) => !v)}
            onRatingSaved={handleRatingSaved}
          />
        )}
      </AnimatePresence>

      {viewMode !== 'player' && (
        <>
          <MiniPlayer
            track={currentTrack}
            isPlaying={engine.isPlaying}
            onTogglePlay={engine.togglePlay}
            onNext={() => {
              engine.requestAutoPlay();
              handleStep(1);
            }}
            onOpenFullscreen={openPlayerScreen}
          />
          <BottomNav
            viewMode={viewMode}
            onGoHome={() => {
              setNavStack([]);
              setBrowseReturnView('home');
              setViewMode('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onJumpLive={() => {
              setNavStack([]);
              setBrowseReturnView('home');
              setViewMode('home');
              setTimeout(() => {
                document.getElementById('section-live')?.scrollIntoView({ behavior: 'smooth' });
              }, 80);
            }}
            onStartAutoMix={handleStartAutoMix}
            onOpenPlayer={openPlayerScreen}
          />
        </>
      )}
    </div>
  );
}
