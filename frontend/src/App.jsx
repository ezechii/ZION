import React, { useCallback, useEffect, useState } from 'react';
import { AnimatePresence } from 'framer-motion';
import { BottomNav } from './components/BottomNav';
import { HomeView } from './components/HomeView';
import { MiniPlayer } from './components/MiniPlayer';
import { NowPlayingView } from './components/NowPlayingView';
import { FALLBACK_GENRES, FALLBACK_MOODS, FALLBACK_TRACKS } from './data/fallbackTracks';
import { useAudioEngine } from './hooks/useAudioEngine';
import { fetchAutoMixQueue, loadInitialCatalog, searchCatalog } from './services/api';
import { enrichTrackMedia } from './services/enrichment';

export function App() {
  const [tracks, setTracks] = useState(FALLBACK_TRACKS);
  const [queue, setQueue] = useState(FALLBACK_TRACKS);
  const [genres, setGenres] = useState(FALLBACK_GENRES);
  const [moods, setMoods] = useState(FALLBACK_MOODS);
  const [apiOnline, setApiOnline] = useState(false);

  const [activeGenre, setActiveGenre] = useState(null);
  const [activeMood, setActiveMood] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');

  const [currentTrack, setCurrentTrack] = useState(FALLBACK_TRACKS[0]);
  const [volume, setVolume] = useState(74);
  const [eqPreset, setEqPreset] = useState('warm_jazz');
  const [viewMode, setViewMode] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('view') === 'player' ? 'player' : 'home';
  });
  const [isFluid, setIsFluid] = useState(true);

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

  const audioUrl = currentTrack?.stream_url || currentTrack?.preview_url || currentTrack?.source_url || null;

  const engine = useAudioEngine({
    audioUrl,
    isLive: Boolean(currentTrack?.is_live),
    volume,
    eqPreset,
    onEnded: handleEnded,
  });

  // Chargement initial API + enrichissement progressif des pochettes HD iTunes
  useEffect(() => {
    let mounted = true;
    loadInitialCatalog().then(async (res) => {
      if (!mounted) return;
      setTracks(res.tracks);
      setQueue(res.tracks);
      setGenres(res.genres);
      setMoods(res.moods);
      setApiOnline(res.online);
      if (res.tracks.length > 0) {
        setCurrentTrack(res.tracks[0]);
      }

      // Enrichit les pochettes HD & previews en arrière-plan sans bloquer l'affichage
      const enrichedList = await Promise.all(
        res.tracks.map(async (t) => {
          if (t.url_pochette && t.preview_url) return t;
          const media = await enrichTrackMedia(t);
          if (!media) return t;
          return {
            ...t,
            url_pochette: t.url_pochette || media.artworkUrl,
            preview_url: media.previewUrl || t.preview_url || null,
          };
        })
      );

      if (!mounted) return;
      setTracks(enrichedList);
      setQueue(enrichedList);
      setCurrentTrack((cur) => enrichedList.find((t) => t.id === cur?.id) || cur);
    });
    return () => {
      mounted = false;
    };
  }, []);

  // Recherche & filtres
  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(async () => {
      if (!activeGenre && !activeMood && !searchQuery.trim()) {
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
              ? { ...t, url_pochette: t.url_pochette || media.artworkUrl, preview_url: media.previewUrl || null }
              : t;
          })
        );
        if (!cancelled) setTracks(enriched);
      }
    }, 180);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [activeGenre, activeMood, searchQuery]);

  // Réinitialise la liste complète quand tous les filtres sont retirés
  const resetToAll = async () => {
    setActiveGenre(null);
    setActiveMood(null);
    setSearchQuery('');
    const res = await loadInitialCatalog();
    const enriched = await Promise.all(
      res.tracks.map(async (t) => {
        const media = await enrichTrackMedia(t);
        return media
          ? { ...t, url_pochette: t.url_pochette || media.artworkUrl, preview_url: media.previewUrl || null }
          : t;
      })
    );
    setTracks(enriched);
  };

  // Raccourcis clavier PC (Espace = Play/Pause, Échap = Retour accueil)
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        engine.togglePlay();
      } else if (e.key === 'Escape' && viewMode === 'player') {
        setViewMode('home');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [viewMode, engine]);

  const handlePlayTrack = (track, openPlayer = false) => {
    setCurrentTrack(track);
    engine.requestAutoPlay();
    if (openPlayer) setViewMode('player');
  };

  const handleStartAutoMix = async () => {
    const ordered = await fetchAutoMixQueue();
    if (ordered.length > 0) {
      const enriched = await Promise.all(
        ordered.map(async (t) => {
          const media = await enrichTrackMedia(t);
          return media
            ? { ...t, url_pochette: t.url_pochette || media.artworkUrl, preview_url: media.previewUrl || null }
            : t;
        })
      );
      setQueue(enriched);
      setCurrentTrack(enriched[0]);
      engine.requestAutoPlay();
      setViewMode('player');
    }
  };

  const handleRatingSaved = ({ trackId, score_sur_10, coup_de_coeur, moods: updatedMoods, journal_reflexion }) => {
    const patch = (item) =>
      item.id === trackId
        ? { ...item, note_moyenne: score_sur_10, coup_de_coeur, moods: updatedMoods, journal_reflexion }
        : item;
    setTracks((prev) => prev.map(patch));
    setQueue((prev) => prev.map(patch));
    setCurrentTrack((cur) => (cur ? patch(cur) : cur));
  };

  return (
    <div className="min-h-screen w-full bg-black text-white">
      <AnimatePresence mode="wait">
        {viewMode === 'home' ? (
          <HomeView
            key="home"
            tracks={tracks}
            genres={genres}
            moods={moods}
            activeGenre={activeGenre}
            activeMood={activeMood}
            searchQuery={searchQuery}
            apiOnline={apiOnline}
            onSearchChange={(val) => {
              if (!val && !activeGenre && !activeMood) {
                resetToAll();
              } else {
                setSearchQuery(val);
              }
            }}
            onSelectGenre={(slug) => {
              if (!slug && !activeMood && !searchQuery) {
                resetToAll();
              } else {
                setActiveGenre(slug);
              }
            }}
            onSelectMood={(slug) => {
              if (!slug && !activeGenre && !searchQuery) {
                resetToAll();
              } else {
                setActiveMood(slug);
              }
            }}
            onStartAutoMix={handleStartAutoMix}
            onPlayTrack={handlePlayTrack}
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
            onMinimize={() => setViewMode('home')}
            onSelectTrack={(item) => handlePlayTrack(item, true)}
            isFluid={isFluid}
            onToggleFluid={() => setIsFluid((v) => !v)}
            onRatingSaved={handleRatingSaved}
          />
        )}
      </AnimatePresence>

      {viewMode === 'home' && (
        <>
          <MiniPlayer
            track={currentTrack}
            isPlaying={engine.isPlaying}
            onTogglePlay={engine.togglePlay}
            onNext={() => handleStep(1)}
            onOpenFullscreen={() => setViewMode('player')}
          />
          <BottomNav
            viewMode={viewMode}
            onGoHome={() => {
              setViewMode('home');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            onJumpLive={() => {
              setViewMode('home');
              document.getElementById('section-live')?.scrollIntoView({ behavior: 'smooth' });
            }}
            onStartAutoMix={handleStartAutoMix}
            onOpenPlayer={() => setViewMode('player')}
          />
        </>
      )}
    </div>
  );
}
